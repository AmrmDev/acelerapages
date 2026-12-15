package application

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"log/slog"
	"strconv"
	"strings"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// AuthService handles Discord OAuth2 login. There is no email/password
// login and no invite code: anyone who is a member of the AceleraDev
// Discord guild can sign in, and nobody else can.
//
// Admins are decided by the ADMIN_DISCORD_IDS list (issue #3): Discord
// user ids on it are promoted to admin on login. The list never demotes:
// removing an id leaves the role as it is.
//
// Flow: LoginURL redirects the browser to Discord; Discord redirects back
// to /auth/discord/callback with a code; HandleCallback exchanges the
// code, checks guild membership, finds or creates the user by Discord id
// and issues the app JWT.
type AuthService struct {
	Users       UserRepository
	Discord     DiscordClient
	GuildID     string
	StateSecret []byte // HMAC key for the OAuth state parameter. A dedicated secret (OAUTH_STATE_SECRET), never the JWT secret (issue #33).
	Tokens      TokenIssuer
	Now         func() time.Time // injectable clock; defaults to time.Now
	// AdminDiscordIDs are the Discord user ids promoted to admin on login.
	AdminDiscordIDs []string
	// Logger receives the admin promotion audit event (issue #43).
	// Nil falls back to slog.Default.
	Logger *slog.Logger
}

func (s *AuthService) auditAdminPromoted(user *domain.User, created bool) {
	logger := s.Logger
	if logger == nil {
		logger = slog.Default()
	}
	logger.Info("audit", "event", "admin_promoted", "user_id", user.ID, "discord_id", user.DiscordID, "created", created, "outcome", "success")
}

func (s *AuthService) now() time.Time {
	if s.Now != nil {
		return s.Now()
	}
	return time.Now().UTC()
}

// LoginURL returns the Discord authorization URL with a signed state
// parameter (CSRF protection, valid for 10 minutes), the state itself
// and the PKCE code verifier (issue #42), so the caller can bind both
// to the browser that started the login with short-lived cookies
// (issue #49). Only the S256 challenge of the verifier travels in the
// URL; the verifier itself never leaves the browser cookie until the
// code exchange.
func (s *AuthService) LoginURL() (string, string, string, error) {
	state, err := s.newState()
	if err != nil {
		return "", "", "", err
	}
	verifier, err := newCodeVerifier()
	if err != nil {
		return "", "", "", err
	}
	return s.Discord.AuthorizeURL(state, codeChallenge(verifier)), state, verifier, nil
}

// newCodeVerifier returns a PKCE code verifier: 32 random bytes,
// base64url without padding (43 chars), as RFC 7636 recommends.
func newCodeVerifier() (string, error) {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(raw), nil
}

// codeChallenge derives the S256 PKCE challenge of a verifier:
// base64url(SHA-256(verifier)) without padding.
func codeChallenge(verifier string) string {
	sum := sha256.Sum256([]byte(verifier))
	return base64.RawURLEncoding.EncodeToString(sum[:])
}

// HandleCallback completes the login: it validates the state, exchanges
// the code for a Discord access token, loads the Discord profile and the
// user's guilds, and refuses anyone who is not in the AceleraDev guild.
// Members are found by Discord id or created on first login, with the
// profile seeded from Discord.
//
// expectedState is the state the browser stored in a cookie when the
// login started (issue #49): the state in the query must match it, so a
// login cannot be completed by a browser that never started one. An
// empty expectedState rejects the callback outright.
func (s *AuthService) HandleCallback(ctx context.Context, code, state, expectedState, codeVerifier string) (*domain.User, string, error) {
	if strings.TrimSpace(code) == "" {
		return nil, "", domain.ErrValidation
	}
	if strings.TrimSpace(codeVerifier) == "" {
		return nil, "", domain.ErrUnauthorized
	}
	if expectedState == "" || !hmac.Equal([]byte(state), []byte(expectedState)) {
		return nil, "", domain.ErrUnauthorized
	}
	if err := s.validateState(state); err != nil {
		return nil, "", domain.ErrUnauthorized
	}
	accessToken, err := s.Discord.ExchangeCode(ctx, code, codeVerifier)
	if err != nil {
		return nil, "", domain.ErrDiscordAuth
	}
	discordUser, err := s.Discord.GetUser(ctx, accessToken)
	if err != nil {
		return nil, "", domain.ErrDiscordAuth
	}
	guilds, err := s.Discord.GetGuilds(ctx, accessToken)
	if err != nil {
		return nil, "", domain.ErrDiscordAuth
	}
	if !isGuildMember(guilds, s.GuildID) {
		return nil, "", domain.ErrNotGuildMember
	}
	user, err := s.Users.FindByDiscordID(ctx, discordUser.ID)
	if err != nil {
		if !errors.Is(err, domain.ErrUserNotFound) {
			return nil, "", err
		}
		role := domain.RoleMember
		if s.isAdmin(discordUser.ID) {
			role = domain.RoleAdmin
		}
		user = &domain.User{
			Name:            discordUser.DisplayName(),
			DiscordID:       discordUser.ID,
			DiscordUsername: discordUser.Username,
			AvatarHash:      discordUser.Avatar,
			PhotoURL:        discordUser.AvatarURL(),
			Role:            role,
			CreatedAt:       s.now(),
			UpdatedAt:       s.now(),
		}
		if err := user.Validate(); err != nil {
			return nil, "", err
		}
		if err := s.Users.Create(ctx, user); err != nil {
			return nil, "", err
		}
		if user.Role == domain.RoleAdmin {
			s.auditAdminPromoted(user, true)
		}
	} else {
		// Sync the Discord profile on every login. The photo follows
		// Discord unless the user set a custom one: a PATCH /me photo
		// override is kept. Before, a Discord photo saved on the first
		// login was never refreshed, so changing it on Discord left a
		// dead link behind.
		user.Name = discordUser.DisplayName()
		user.DiscordUsername = discordUser.Username
		user.AvatarHash = discordUser.Avatar
		if user.PhotoURL == "" || isDiscordAvatar(user.PhotoURL, user.DiscordID) {
			user.PhotoURL = discordUser.AvatarURL()
		}
		user.UpdatedAt = s.now()
		if err := user.Validate(); err != nil {
			return nil, "", err
		}
		if err := s.Users.Update(ctx, user); err != nil {
			return nil, "", err
		}
		// Promote configured admins on login, through the explicit
		// PromoteToAdmin path: Update never writes Role (issue #36).
		// Never demotes: removing an id from ADMIN_DISCORD_IDS leaves
		// the role as it is.
		if s.isAdmin(user.DiscordID) && user.Role != domain.RoleAdmin {
			if err := s.Users.PromoteToAdmin(ctx, user.ID); err != nil {
				return nil, "", err
			}
			user.Role = domain.RoleAdmin
			s.auditAdminPromoted(user, false)
		}
	}
	token, err := s.Tokens.Issue(user.ID)
	if err != nil {
		return nil, "", err
	}
	return user, token, nil
}

// isAdmin reports whether discordID is in the configured admin list.
func (s *AuthService) isAdmin(discordID string) bool {
	for _, id := range s.AdminDiscordIDs {
		if id == discordID {
			return true
		}
	}
	return false
}

// isGuildMember reports whether guildID is in the user's guild list.
func isGuildMember(guilds []string, guildID string) bool {
	for _, g := range guilds {
		if g == guildID {
			return true
		}
	}
	return false
}

// --- OAuth state (CSRF protection) ---
//
// The state is "base64(timestamp | random 16 bytes) . base64(HMAC)", so
// the server can verify it without storing anything. It expires after
// 10 minutes. The HMAC alone does not bind the login to a browser —
// anyone who can guess or steal a valid state could finish the login —
// so the login handler also stores the state in a short-lived HttpOnly
// cookie and the callback requires the query state to match it
// (issue #49). PKCE (#42) binds the code itself to the same
// browser through the verifier cookie.

const stateTTL = 10 * time.Minute

func (s *AuthService) newState() (string, error) {
	nonce := make([]byte, 16)
	if _, err := rand.Read(nonce); err != nil {
		return "", err
	}
	payload := strconv.FormatInt(s.now().Unix(), 10) + "." + base64.RawURLEncoding.EncodeToString(nonce)
	mac := hmac.New(sha256.New, s.StateSecret)
	mac.Write([]byte(payload))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	return payload + "." + sig, nil
}

func (s *AuthService) validateState(state string) error {
	parts := strings.Split(state, ".")
	if len(parts) != 3 {
		return domain.ErrUnauthorized
	}
	payload := parts[0] + "." + parts[1]
	mac := hmac.New(sha256.New, s.StateSecret)
	mac.Write([]byte(payload))
	want := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(parts[2]), []byte(want)) {
		return domain.ErrUnauthorized
	}
	issuedAt, err := strconv.ParseInt(parts[0], 10, 64)
	if err != nil {
		return domain.ErrUnauthorized
	}
	if s.now().Unix()-issuedAt > int64(stateTTL/time.Second) {
		return domain.ErrUnauthorized
	}
	return nil
}

// isDiscordAvatar reports whether url is a photo Discord serves for this
// user (their own avatar or one of the default ones), as opposed to a
// custom photo set via PATCH /me.
func isDiscordAvatar(url, discordID string) bool {
	return strings.HasPrefix(url, "https://cdn.discordapp.com/avatars/"+discordID+"/") ||
		strings.HasPrefix(url, "https://cdn.discordapp.com/embed/avatars/")
}
