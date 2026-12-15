package application

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// --- Fakes ---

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
	user      *domain.DiscordUser
	guilds    []string
	err       error // returned by ExchangeCode
	challenge string
	verifier  string
}

func (f *fakeDiscord) AuthorizeURL(state, codeChallenge string) string {
	f.challenge = codeChallenge
	return "https://discord.com/oauth2/authorize?state=" + state + "&code_challenge=" + codeChallenge + "&code_challenge_method=S256"
}

func (f *fakeDiscord) ExchangeCode(_ context.Context, code, codeVerifier string) (string, error) {
	f.verifier = codeVerifier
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

type fakeTokens struct{}

func (fakeTokens) Issue(userID string) (string, error) { return "token-" + userID, nil }
func (fakeTokens) Parse(token string) (string, error)  { return "", nil }

func newTestAuth(users *fakeUsers, discord *fakeDiscord) *AuthService {
	return &AuthService{
		Users:       users,
		Discord:     discord,
		GuildID:     "guild-aceleradev",
		StateSecret: []byte("test-secret"),
		Tokens:      fakeTokens{},
		Now:         func() time.Time { return time.Date(2026, 12, 9, 10, 0, 0, 0, time.UTC) },
	}
}

// A valid state is needed to reach the Discord calls. Generate one through
// the service itself, the same way LoginURL does.
func validState(t *testing.T, s *AuthService) string {
	t.Helper()
	_, state, _, err := s.LoginURL()
	if err != nil {
		t.Fatalf("LoginURL: %v", err)
	}
	return state
}

// --- Tests ---

func TestHandleCallbackNonMemberRejected(t *testing.T) {
	discord := &fakeDiscord{
		user:   &domain.DiscordUser{ID: "111", Username: "outsider", GlobalName: "Outsider"},
		guilds: []string{"some-other-guild"},
	}
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, discord)
	state := validState(t, svc)
	_, _, err := svc.HandleCallback(context.Background(), "code", state, state, "test-verifier")
	if !errors.Is(err, domain.ErrNotGuildMember) {
		t.Fatalf("expected ErrNotGuildMember, got %v", err)
	}
}

func TestHandleCallbackMemberCreatesUser(t *testing.T) {
	users := &fakeUsers{byDiscord: map[string]*domain.User{}}
	discord := &fakeDiscord{
		user:   &domain.DiscordUser{ID: "222", Username: "pedro", GlobalName: "Pedro Amorim", Avatar: "a_hash"},
		guilds: []string{"guild-aceleradev", "other-guild"},
	}
	svc := newTestAuth(users, discord)
	state := validState(t, svc)
	user, token, err := svc.HandleCallback(context.Background(), "code", state, state, "test-verifier")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if user.DiscordID != "222" || user.Name != "Pedro Amorim" || user.DiscordUsername != "pedro" {
		t.Fatalf("unexpected seeded profile: %+v", user)
	}
	if user.PhotoURL != "https://cdn.discordapp.com/avatars/222/a_hash.png" {
		t.Fatalf("unexpected photo url: %q", user.PhotoURL)
	}
	if user.Role != domain.RoleMember {
		t.Fatalf("expected member role, got %q", user.Role)
	}
	if token != "token-"+user.ID {
		t.Fatalf("unexpected token: %q", token)
	}
}

func TestHandleCallbackMemberWithoutAvatarUsesDefault(t *testing.T) {
	users := &fakeUsers{byDiscord: map[string]*domain.User{}}
	discord := &fakeDiscord{
		user:   &domain.DiscordUser{ID: "123456789", Username: "ana"},
		guilds: []string{"guild-aceleradev"},
	}
	svc := newTestAuth(users, discord)
	state := validState(t, svc)
	user, _, err := svc.HandleCallback(context.Background(), "code", state, state, "test-verifier")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	// No global name: display name falls back to the username.
	if user.Name != "ana" {
		t.Fatalf("expected username fallback, got %q", user.Name)
	}
	if user.PhotoURL != "https://cdn.discordapp.com/embed/avatars/5.png" {
		t.Fatalf("unexpected default avatar url: %q", user.PhotoURL)
	}
}

func TestHandleCallbackExistingUserFoundByDiscordID(t *testing.T) {
	existing := &domain.User{
		ID: "user-333", Name: "Old Name", DiscordID: "333",
		DiscordUsername: "oldname", PhotoURL: "https://example.com/custom.png",
		Role: domain.RoleMember,
	}
	users := &fakeUsers{byDiscord: map[string]*domain.User{"333": existing}}
	discord := &fakeDiscord{
		user:   &domain.DiscordUser{ID: "333", Username: "newname", GlobalName: "New Name", Avatar: "newhash"},
		guilds: []string{"guild-aceleradev"},
	}
	svc := newTestAuth(users, discord)
	state := validState(t, svc)
	user, _, err := svc.HandleCallback(context.Background(), "code", state, state, "test-verifier")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if user.ID != "user-333" {
		t.Fatalf("expected the existing user, got id %q", user.ID)
	}
	if user.Name != "New Name" || user.DiscordUsername != "newname" || user.AvatarHash != "newhash" {
		t.Fatalf("expected discord profile to sync, got %+v", user)
	}
	// A custom photo set via PATCH /me must survive login.
	if user.PhotoURL != "https://example.com/custom.png" {
		t.Fatalf("custom photo was overwritten: %q", user.PhotoURL)
	}
}

func TestHandleCallbackDiscordPhotoFollowsDiscord(t *testing.T) {
	cases := []struct{ name, saved, avatar, want string }{
		{"changed avatar", "https://cdn.discordapp.com/avatars/555/oldhash.png", "newhash", "https://cdn.discordapp.com/avatars/555/newhash.png"},
		{"default to custom avatar", "https://cdn.discordapp.com/embed/avatars/3.png", "newhash", "https://cdn.discordapp.com/avatars/555/newhash.png"},
		{"removed avatar", "https://cdn.discordapp.com/avatars/555/oldhash.png", "", "https://cdn.discordapp.com/embed/avatars/" + defaultAvatarIndex("555") + ".png"},
		{"custom photo kept", "https://example.com/me.png", "newhash", "https://example.com/me.png"},
		{"another user's discord photo is custom", "https://cdn.discordapp.com/avatars/999/hash.png", "newhash", "https://cdn.discordapp.com/avatars/999/hash.png"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			existing := &domain.User{ID: "user-555", Name: "Amorim", DiscordID: "555", PhotoURL: c.saved, Role: domain.RoleMember}
			users := &fakeUsers{byDiscord: map[string]*domain.User{"555": existing}}
			discord := &fakeDiscord{
				user:   &domain.DiscordUser{ID: "555", Username: "amorim", Avatar: c.avatar},
				guilds: []string{"guild-aceleradev"},
			}
			svc := newTestAuth(users, discord)
			state := validState(t, svc)
			user, _, err := svc.HandleCallback(context.Background(), "code", state, state, "test-verifier")
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if user.PhotoURL != c.want {
				t.Fatalf("photo: got %q, want %q", user.PhotoURL, c.want)
			}
		})
	}
}

func defaultAvatarIndex(id string) string {
	u := &domain.DiscordUser{ID: id}
	url := u.AvatarURL()
	return strings.TrimSuffix(strings.TrimPrefix(url, "https://cdn.discordapp.com/embed/avatars/"), ".png")
}

func TestHandleCallbackBadStateRejected(t *testing.T) {
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, &fakeDiscord{
		user:   &domain.DiscordUser{ID: "444", Username: "x"},
		guilds: []string{"guild-aceleradev"},
	})
	_, _, err := svc.HandleCallback(context.Background(), "code", "tampered-state", "tampered-state", "test-verifier")
	if !errors.Is(err, domain.ErrUnauthorized) {
		t.Fatalf("expected ErrUnauthorized, got %v", err)
	}
}

func TestHandleCallbackDiscordFailure(t *testing.T) {
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, &fakeDiscord{
		err: errors.New("discord down"),
	})
	state := validState(t, svc)
	_, _, err := svc.HandleCallback(context.Background(), "code", state, state, "test-verifier")
	if !errors.Is(err, domain.ErrDiscordAuth) {
		t.Fatalf("expected ErrDiscordAuth, got %v", err)
	}
}

func TestHandleCallbackAdminListCreatesAdmin(t *testing.T) {
	users := &fakeUsers{byDiscord: map[string]*domain.User{}}
	discord := &fakeDiscord{
		user:   &domain.DiscordUser{ID: "555", Username: "admin", GlobalName: "Admin"},
		guilds: []string{"guild-aceleradev"},
	}
	svc := newTestAuth(users, discord)
	svc.AdminDiscordIDs = []string{"555", "666"}
	state := validState(t, svc)
	user, _, err := svc.HandleCallback(context.Background(), "code", state, state, "test-verifier")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if user.Role != domain.RoleAdmin {
		t.Fatalf("expected admin role for listed id, got %q", user.Role)
	}
}

func TestHandleCallbackAdminListPromotesExistingMember(t *testing.T) {
	existing := &domain.User{
		ID: "user-777", Name: "Member", DiscordID: "777",
		DiscordUsername: "member", Role: domain.RoleMember,
	}
	users := &fakeUsers{byDiscord: map[string]*domain.User{"777": existing}}
	discord := &fakeDiscord{
		user:   &domain.DiscordUser{ID: "777", Username: "member", GlobalName: "Member"},
		guilds: []string{"guild-aceleradev"},
	}
	svc := newTestAuth(users, discord)
	svc.AdminDiscordIDs = []string{"777"}
	state := validState(t, svc)
	user, _, err := svc.HandleCallback(context.Background(), "code", state, state, "test-verifier")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if user.Role != domain.RoleAdmin {
		t.Fatalf("expected listed member to be promoted, got %q", user.Role)
	}
}

func TestHandleCallbackAdminListDoesNotDemote(t *testing.T) {
	existing := &domain.User{
		ID: "user-888", Name: "Admin", DiscordID: "888",
		DiscordUsername: "admin", Role: domain.RoleAdmin,
	}
	users := &fakeUsers{byDiscord: map[string]*domain.User{"888": existing}}
	discord := &fakeDiscord{
		user:   &domain.DiscordUser{ID: "888", Username: "admin", GlobalName: "Admin"},
		guilds: []string{"guild-aceleradev"},
	}
	svc := newTestAuth(users, discord)
	svc.AdminDiscordIDs = []string{"999"} // 888 was removed from the list
	state := validState(t, svc)
	user, _, err := svc.HandleCallback(context.Background(), "code", state, state, "test-verifier")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if user.Role != domain.RoleAdmin {
		t.Fatalf("expected admin to stay admin after removal from the list, got %q", user.Role)
	}
}

func TestIsGuildMember(t *testing.T) {
	if !isGuildMember([]string{"a", "guild-aceleradev", "b"}, "guild-aceleradev") {
		t.Fatal("expected member")
	}
	if isGuildMember([]string{"a", "b"}, "guild-aceleradev") {
		t.Fatal("expected non-member")
	}
	if isGuildMember(nil, "guild-aceleradev") {
		t.Fatal("expected non-member for empty list")
	}
}

// --- Issue #49: the state must be bound to the browser that started
// the login (the cookie set by DiscordLogin). ---

func TestHandleCallbackStateCookieMismatchRejected(t *testing.T) {
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, &fakeDiscord{
		user:   &domain.DiscordUser{ID: "444", Username: "x"},
		guilds: []string{"guild-aceleradev"},
	})
	// A well-formed state, but the browser never stored it.
	_, _, err := svc.HandleCallback(context.Background(), "code", validState(t, svc), "state-from-another-browser", "test-verifier")
	if !errors.Is(err, domain.ErrUnauthorized) {
		t.Fatalf("expected ErrUnauthorized, got %v", err)
	}
}

func TestHandleCallbackMissingStateCookieRejected(t *testing.T) {
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, &fakeDiscord{
		user:   &domain.DiscordUser{ID: "444", Username: "x"},
		guilds: []string{"guild-aceleradev"},
	})
	_, _, err := svc.HandleCallback(context.Background(), "code", validState(t, svc), "", "test-verifier")
	if !errors.Is(err, domain.ErrUnauthorized) {
		t.Fatalf("expected ErrUnauthorized, got %v", err)
	}
}

func TestLoginURLReturnsState(t *testing.T) {
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, &fakeDiscord{})
	url, state, verifier, err := svc.LoginURL()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !strings.Contains(url, "state="+state) {
		t.Fatalf("url %q does not carry the returned state", url)
	}
	if err := svc.validateState(state); err != nil {
		t.Fatalf("returned state does not validate: %v", err)
	}
	if len(verifier) != 43 {
		t.Fatalf("verifier length = %d, want 43", len(verifier))
	}
	if !strings.Contains(url, "code_challenge="+codeChallenge(verifier)) {
		t.Fatalf("url %q does not carry the verifier challenge", url)
	}
}

// RFC 7636 appendix B test vector.
func TestCodeChallengeRFC7636Vector(t *testing.T) {
	verifier := "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
	want := "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
	if got := codeChallenge(verifier); got != want {
		t.Fatalf("codeChallenge = %q, want %q", got, want)
	}
}

func TestHandleCallbackMissingVerifierRejected(t *testing.T) {
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, &fakeDiscord{
		user:   &domain.DiscordUser{ID: "444", Username: "x"},
		guilds: []string{"guild-aceleradev"},
	})
	state := validState(t, svc)
	_, _, err := svc.HandleCallback(context.Background(), "code", state, state, "")
	if !errors.Is(err, domain.ErrUnauthorized) {
		t.Fatalf("expected ErrUnauthorized, got %v", err)
	}
}
