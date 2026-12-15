package http

import (
	"context"
	"encoding/json"
	"errors"
	nethttp "net/http"
	"net/http/httptest"
	"net/url"
	"testing"
	"time"

	"github.com/AmrmDev/acelerapages/internal/application"
	"github.com/AmrmDev/acelerapages/internal/domain"
)

// --- Fakes (same contracts as internal/application/auth_test.go) ---

type fakeUsers struct {
	byDiscord map[string]*domain.User
}

func (f *fakeUsers) Create(_ context.Context, u *domain.User) error {
	if u.ID == "" {
		u.ID = "user-" + u.DiscordID
	}
	f.byDiscord[u.DiscordID] = u
	return nil
}

func (f *fakeUsers) Update(_ context.Context, u *domain.User) error {
	f.byDiscord[u.DiscordID] = u
	return nil
}

func (f *fakeUsers) Delete(_ context.Context, id string) error { return nil }

func (f *fakeUsers) PromoteToAdmin(_ context.Context, id string) error {
	for _, u := range f.byDiscord {
		if u.ID == id {
			u.Role = domain.RoleAdmin
			return nil
		}
	}
	return domain.ErrUserNotFound
}

func (f *fakeUsers) FindByID(_ context.Context, id string) (*domain.User, error) {
	for _, u := range f.byDiscord {
		if u.ID == id {
			return u, nil
		}
	}
	return nil, domain.ErrUserNotFound
}

func (f *fakeUsers) FindByDiscordID(_ context.Context, discordID string) (*domain.User, error) {
	if u, ok := f.byDiscord[discordID]; ok {
		return u, nil
	}
	return nil, domain.ErrUserNotFound
}

type fakeDiscord struct {
	user   *domain.DiscordUser
	guilds []string
	err    error
}

func (f *fakeDiscord) AuthorizeURL(state, codeChallenge string) string {
	return "https://discord.com/oauth2/authorize?state=" + state + "&code_challenge=" + codeChallenge + "&code_challenge_method=S256"
}

func (f *fakeDiscord) ExchangeCode(_ context.Context, code, codeVerifier string) (string, error) {
	if f.err != nil {
		return "", f.err
	}
	if code == "" {
		return "", errors.New("empty code")
	}
	return "access-token", nil
}

func (f *fakeDiscord) GetUser(_ context.Context, _ string) (*domain.DiscordUser, error) {
	return f.user, nil
}

func (f *fakeDiscord) GetGuilds(_ context.Context, _ string) ([]string, error) {
	return f.guilds, nil
}

// fakeTokens is defined in ratelimit_test.go: it accepts "token-<id>".

func newTestHandler() *Handler {
	auth := &application.AuthService{
		Users: &fakeUsers{byDiscord: map[string]*domain.User{}},
		Discord: &fakeDiscord{
			user:   &domain.DiscordUser{ID: "222", Username: "pedro", GlobalName: "Pedro Amorim", Avatar: "a_hash"},
			guilds: []string{"guild-aceleradev"},
		},
		GuildID:     "guild-aceleradev",
		StateSecret: []byte("test-secret"),
		Tokens:      fakeTokens{},
		Now:         func() time.Time { return time.Date(2026, 12, 9, 10, 0, 0, 0, time.UTC) },
	}
	return &Handler{Auth: auth}
}

func findCookie(t *testing.T, rec *httptest.ResponseRecorder, name string) *nethttp.Cookie {
	t.Helper()
	for _, c := range rec.Result().Cookies() {
		if c.Name == name {
			return c
		}
	}
	t.Fatalf("no cookie %q in response", name)
	return nil
}

// loginState runs DiscordLogin and returns the state and PKCE
// verifier it generated.
func loginState(t *testing.T, h *Handler) (string, string) {
	t.Helper()
	rec := httptest.NewRecorder()
	h.DiscordLogin(rec, httptest.NewRequest("GET", "/auth/discord/login", nil))
	if rec.Code != nethttp.StatusFound {
		t.Fatalf("login: got status %d, want 302", rec.Code)
	}
	u, err := url.Parse(rec.Header().Get("Location"))
	if err != nil {
		t.Fatalf("login: bad redirect location: %v", err)
	}
	state := u.Query().Get("state")
	if state == "" {
		t.Fatal("login: no state in redirect")
	}
	if u.Query().Get("code_challenge") == "" || u.Query().Get("code_challenge_method") != "S256" {
		t.Fatal("login: redirect missing PKCE challenge")
	}
	verifier := findCookie(t, rec, verifierCookieName).Value
	if verifier == "" {
		t.Fatal("login: no verifier cookie")
	}
	return state, verifier
}

func TestDiscordLoginSetsStateCookie(t *testing.T) {
	h := newTestHandler()
	rec := httptest.NewRecorder()
	h.DiscordLogin(rec, httptest.NewRequest("GET", "/auth/discord/login", nil))
	if rec.Code != nethttp.StatusFound {
		t.Fatalf("got status %d, want 302", rec.Code)
	}
	u, _ := url.Parse(rec.Header().Get("Location"))
	state := u.Query().Get("state")
	c := findCookie(t, rec, stateCookieName)
	if c.Value != state {
		t.Fatalf("state cookie %q does not match redirect state %q", c.Value, state)
	}
	if !c.HttpOnly {
		t.Fatal("state cookie must be HttpOnly")
	}
	if c.SameSite != nethttp.SameSiteLaxMode {
		t.Fatalf("state cookie SameSite = %v, want Lax", c.SameSite)
	}
	if c.MaxAge != int(stateCookieTTL/time.Second) {
		t.Fatalf("state cookie MaxAge = %d, want %d", c.MaxAge, int(stateCookieTTL/time.Second))
	}
}

func TestDiscordCallbackRequiresStateCookie(t *testing.T) {
	h := newTestHandler()
	state, _ := loginState(t, h)

	// No state cookie at all: the login was not started by this browser.
	rec := httptest.NewRecorder()
	h.DiscordCallback(rec, httptest.NewRequest("GET", "/auth/discord/callback?code=code&state="+state, nil))
	if rec.Code != nethttp.StatusUnauthorized {
		t.Fatalf("no cookie: got status %d, want 401", rec.Code)
	}

	// A state cookie from another browser.
	req := httptest.NewRequest("GET", "/auth/discord/callback?code=code&state="+state, nil)
	req.AddCookie(&nethttp.Cookie{Name: stateCookieName, Value: "state-from-another-browser"})
	rec = httptest.NewRecorder()
	h.DiscordCallback(rec, req)
	if rec.Code != nethttp.StatusUnauthorized {
		t.Fatalf("mismatched cookie: got status %d, want 401", rec.Code)
	}
}

func TestDiscordCallbackSetsSessionCookie(t *testing.T) {
	h := newTestHandler()
	state, verifier := loginState(t, h)

	req := httptest.NewRequest("GET", "/auth/discord/callback?code=code&state="+state, nil)
	req.AddCookie(&nethttp.Cookie{Name: stateCookieName, Value: state})
	req.AddCookie(&nethttp.Cookie{Name: verifierCookieName, Value: verifier})
	rec := httptest.NewRecorder()
	h.DiscordCallback(rec, req)
	if rec.Code != nethttp.StatusOK {
		t.Fatalf("got status %d, want 200", rec.Code)
	}

	// The session lives in an HttpOnly cookie, never in the JSON body.
	session := findCookie(t, rec, sessionCookieName)
	if session.Value != "token-user-222" {
		t.Fatalf("session cookie = %q, want %q", session.Value, "token-user-222")
	}
	if !session.HttpOnly {
		t.Fatal("session cookie must be HttpOnly")
	}
	if session.SameSite != nethttp.SameSiteLaxMode {
		t.Fatalf("session cookie SameSite = %v, want Lax", session.SameSite)
	}
	if session.MaxAge != int(sessionCookieTTL/time.Second) {
		t.Fatalf("session cookie MaxAge = %d, want %d", session.MaxAge, int(sessionCookieTTL/time.Second))
	}

	// The state cookie is single-use: cleared by the callback.
	cleared := findCookie(t, rec, stateCookieName)
	if cleared.MaxAge >= 0 {
		t.Fatalf("state cookie MaxAge = %d, want a clearing cookie", cleared.MaxAge)
	}
	clearedVerifier := findCookie(t, rec, verifierCookieName)
	if clearedVerifier.MaxAge >= 0 {
		t.Fatalf("verifier cookie MaxAge = %d, want a clearing cookie", clearedVerifier.MaxAge)
	}

	var body map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("bad json body: %v", err)
	}
	if _, ok := body["token"]; ok {
		t.Fatal("callback must not return the token in the JSON body")
	}
	user, ok := body["user"].(map[string]any)
	if !ok {
		t.Fatalf("body has no user object: %v", body)
	}
	if user["discord_username"] != "pedro" {
		t.Fatalf("unexpected user in body: %v", user)
	}
}

func TestLogoutClearsSessionCookie(t *testing.T) {
	h := newTestHandler()
	rec := httptest.NewRecorder()
	h.Logout(rec, httptest.NewRequest("POST", "/auth/logout", nil))
	if rec.Code != nethttp.StatusNoContent {
		t.Fatalf("got status %d, want 204", rec.Code)
	}
	c := findCookie(t, rec, sessionCookieName)
	if c.MaxAge >= 0 {
		t.Fatalf("logout cookie MaxAge = %d, want a clearing cookie", c.MaxAge)
	}
}

func TestAuthMiddlewareSessionCookie(t *testing.T) {
	next := nethttp.HandlerFunc(func(w nethttp.ResponseWriter, r *nethttp.Request) {
		w.WriteHeader(nethttp.StatusOK)
	})
	mw := AuthMiddleware(fakeTokens{})(next)

	// Cookie-authenticated request reaches the handler.
	req := httptest.NewRequest("GET", "/me", nil)
	req.AddCookie(&nethttp.Cookie{Name: sessionCookieName, Value: "token-user-222"})
	rec := httptest.NewRecorder()
	mw.ServeHTTP(rec, req)
	if rec.Code != nethttp.StatusOK {
		t.Fatalf("cookie auth: got status %d, want 200", rec.Code)
	}

	// No cookie and no header: 401.
	rec = httptest.NewRecorder()
	mw.ServeHTTP(rec, httptest.NewRequest("GET", "/me", nil))
	if rec.Code != nethttp.StatusUnauthorized {
		t.Fatalf("no credentials: got status %d, want 401", rec.Code)
	}

	// A bad cookie is not silently accepted.
	req = httptest.NewRequest("GET", "/me", nil)
	req.AddCookie(&nethttp.Cookie{Name: sessionCookieName, Value: "not-a-token"})
	rec = httptest.NewRecorder()
	mw.ServeHTTP(rec, req)
	if rec.Code != nethttp.StatusUnauthorized {
		t.Fatalf("bad cookie: got status %d, want 401", rec.Code)
	}

	// Bearer still works for scripts and curl.
	req = httptest.NewRequest("GET", "/me", nil)
	req.Header.Set("Authorization", "Bearer token-user-222")
	rec = httptest.NewRecorder()
	mw.ServeHTTP(rec, req)
	if rec.Code != nethttp.StatusOK {
		t.Fatalf("bearer auth: got status %d, want 200", rec.Code)
	}
}

func TestPublicUserHidesDiscordID(t *testing.T) {
	u := &domain.User{
		ID: "user-222", DiscordID: "222", DiscordUsername: "pedro",
		Name: "Pedro Amorim", Role: domain.RoleMember,
	}
	rendered := publicUser(u)
	if _, ok := rendered["discord_id"]; ok {
		t.Fatal("public profile must not expose discord_id")
	}
	if rendered["discord_username"] != "pedro" {
		t.Fatalf("discord_username missing: %v", rendered)
	}
}

func TestSessionEndpoint(t *testing.T) {
	srv := NewServer(newTestHandler(), fakeTokens{}, nil)

	// No session cookie: 401.
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest("GET", "/auth/session", nil))
	if rec.Code != nethttp.StatusUnauthorized {
		t.Fatalf("no session: got status %d, want 401", rec.Code)
	}

	// Session cookie: 200 with the user id.
	req := httptest.NewRequest("GET", "/auth/session", nil)
	req.AddCookie(&nethttp.Cookie{Name: sessionCookieName, Value: "token-user-222"})
	rec = httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	if rec.Code != nethttp.StatusOK {
		t.Fatalf("cookie session: got status %d, want 200", rec.Code)
	}
	var body map[string]any
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("bad json body: %v", err)
	}
	if body["user_id"] != "user-222" {
		t.Fatalf("user_id = %v, want user-222", body["user_id"])
	}

	// Bearer still works for scripts and curl.
	req = httptest.NewRequest("GET", "/auth/session", nil)
	req.Header.Set("Authorization", "Bearer token-user-222")
	rec = httptest.NewRecorder()
	srv.ServeHTTP(rec, req)
	if rec.Code != nethttp.StatusOK {
		t.Fatalf("bearer session: got status %d, want 200", rec.Code)
	}
}
