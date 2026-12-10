package application

import (
	"context"
	"errors"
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
	err    error // returned by ExchangeCode
}

func (f *fakeDiscord) AuthorizeURL(state string) string {
	return "https://discord.com/oauth2/authorize?state=" + state
}

func (f *fakeDiscord) ExchangeCode(_ context.Context, code string) (string, error) {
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
	url, err := s.LoginURL()
	if err != nil {
		t.Fatalf("LoginURL: %v", err)
	}
	// AuthorizeURL returns ...?state=<state>.
	for i := len(url) - 1; i >= 0; i-- {
		if url[i] == '=' {
			return url[i+1:]
		}
	}
	t.Fatal("no state in login url")
	return ""
}

// --- Tests ---

func TestHandleCallbackNonMemberRejected(t *testing.T) {
	discord := &fakeDiscord{
		user:   &domain.DiscordUser{ID: "111", Username: "outsider", GlobalName: "Outsider"},
		guilds: []string{"some-other-guild"},
	}
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, discord)
	_, _, err := svc.HandleCallback(context.Background(), "code", validState(t, svc))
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
	user, token, err := svc.HandleCallback(context.Background(), "code", validState(t, svc))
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
	user, _, err := svc.HandleCallback(context.Background(), "code", validState(t, svc))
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
	user, _, err := svc.HandleCallback(context.Background(), "code", validState(t, svc))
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

func TestHandleCallbackBadStateRejected(t *testing.T) {
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, &fakeDiscord{
		user:   &domain.DiscordUser{ID: "444", Username: "x"},
		guilds: []string{"guild-aceleradev"},
	})
	_, _, err := svc.HandleCallback(context.Background(), "code", "tampered-state")
	if !errors.Is(err, domain.ErrUnauthorized) {
		t.Fatalf("expected ErrUnauthorized, got %v", err)
	}
}

func TestHandleCallbackDiscordFailure(t *testing.T) {
	svc := newTestAuth(&fakeUsers{byDiscord: map[string]*domain.User{}}, &fakeDiscord{
		err: errors.New("discord down"),
	})
	_, _, err := svc.HandleCallback(context.Background(), "code", validState(t, svc))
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
	user, _, err := svc.HandleCallback(context.Background(), "code", validState(t, svc))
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
	user, _, err := svc.HandleCallback(context.Background(), "code", validState(t, svc))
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
	user, _, err := svc.HandleCallback(context.Background(), "code", validState(t, svc))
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
