package infrastructure

import (
	"errors"
	"os"
	"strconv"
	"strings"
)

// Config holds the runtime configuration, read from environment variables.
// Secrets are never hardcoded: JWT_SECRET and DATABASE_URL are required,
// and there is no default database password anywhere in the repo
// (issue #44) — local setup generates one per developer (make setup).
type Config struct {
	DatabaseURL string
	JWTSecret   string
	Port        string
	// CookieSecure sets the Secure flag on the session and OAuth-state
	// cookies (issue #30). True by default; set COOKIE_SECURE=false only
	// for plain-HTTP local development.
	CookieSecure bool
}

// DatabaseURL returns DATABASE_URL. There is no fallback: a default
// database URL would embed a known password (issue #44). Commands that
// only talk to the database (cmd/migrate) read it directly and fail
// when it is missing.
func DatabaseURL() string {
	return os.Getenv("DATABASE_URL")
}

// LoadConfig reads the environment. JWT_SECRET and DATABASE_URL have no
// defaults and must be set.
func LoadConfig() (*Config, error) {
	secure := true
	if v := os.Getenv("COOKIE_SECURE"); v != "" {
		var err error
		secure, err = strconv.ParseBool(v)
		if err != nil {
			return nil, errors.New("COOKIE_SECURE must be true or false")
		}
	}
	cfg := &Config{
		DatabaseURL:  DatabaseURL(),
		JWTSecret:    os.Getenv("JWT_SECRET"),
		Port:         envOr("PORT", "8080"),
		CookieSecure: secure,
	}
	if cfg.JWTSecret == "" {
		return nil, errors.New("JWT_SECRET is required")
	}
	if cfg.DatabaseURL == "" {
		return nil, errors.New("DATABASE_URL is required")
	}
	return cfg, nil
}

// DiscordConfig holds the Discord OAuth2 settings. All four are required
// by the API server; LoadDiscordConfig fails fast with a clear error when
// any is missing. The migrate command does not need them.
type DiscordConfig struct {
	ClientID     string
	ClientSecret string
	RedirectURI  string
	GuildID      string
	// AdminDiscordIDs lists the Discord user ids that are admins of the
	// community (issue #3). Optional: when empty, nobody is promoted and
	// everyone logs in as member. Listed ids are promoted to admin on
	// login; removing an id from the list does not demote anyone.
	AdminDiscordIDs []string
}

// LoadDiscordConfig reads the Discord settings from the environment.
func LoadDiscordConfig() (*DiscordConfig, error) {
	cfg := &DiscordConfig{
		ClientID:        os.Getenv("DISCORD_CLIENT_ID"),
		ClientSecret:    os.Getenv("DISCORD_CLIENT_SECRET"),
		RedirectURI:     os.Getenv("DISCORD_REDIRECT_URI"),
		GuildID:         os.Getenv("DISCORD_GUILD_ID"),
		AdminDiscordIDs: parseIDList(os.Getenv("ADMIN_DISCORD_IDS")),
	}
	switch {
	case cfg.ClientID == "":
		return nil, errors.New("DISCORD_CLIENT_ID is required")
	case cfg.ClientSecret == "":
		return nil, errors.New("DISCORD_CLIENT_SECRET is required")
	case cfg.RedirectURI == "":
		return nil, errors.New("DISCORD_REDIRECT_URI is required")
	case cfg.GuildID == "":
		return nil, errors.New("DISCORD_GUILD_ID is required")
	}
	return cfg, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// parseIDList splits a comma-separated env value into ids, trimming
// spaces and dropping empties. "" returns nil.
func parseIDList(s string) []string {
	var ids []string
	for _, part := range strings.Split(s, ",") {
		if id := strings.TrimSpace(part); id != "" {
			ids = append(ids, id)
		}
	}
	return ids
}
