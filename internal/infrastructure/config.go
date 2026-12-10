package infrastructure

import (
	"errors"
	"os"
)

// Config holds the runtime configuration, read from environment variables.
// Secrets are never hardcoded: JWT_SECRET is required.
type Config struct {
	DatabaseURL string
	JWTSecret   string
	Port        string
}

// defaultDatabaseURL matches docker-compose.yml for local development only.
const defaultDatabaseURL = "postgres://acelerapages:acelerapages@localhost:5432/acelerapages?sslmode=disable"

// DatabaseURL returns DATABASE_URL, falling back to the local
// docker-compose.yml default. Commands that only talk to the database
// (cmd/migrate) use this so they do not require API secrets such as
// JWT_SECRET or the Discord settings.
func DatabaseURL() string {
	return envOr("DATABASE_URL", defaultDatabaseURL)
}

// LoadConfig reads the environment. Defaults match docker-compose.yml for
// local development; JWT_SECRET has no default and must be set.
func LoadConfig() (*Config, error) {
	cfg := &Config{
		DatabaseURL: DatabaseURL(),
		JWTSecret:   os.Getenv("JWT_SECRET"),
		Port:        envOr("PORT", "8080"),
	}
	if cfg.JWTSecret == "" {
		return nil, errors.New("JWT_SECRET is required")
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
}

// LoadDiscordConfig reads the Discord settings from the environment.
func LoadDiscordConfig() (*DiscordConfig, error) {
	cfg := &DiscordConfig{
		ClientID:     os.Getenv("DISCORD_CLIENT_ID"),
		ClientSecret: os.Getenv("DISCORD_CLIENT_SECRET"),
		RedirectURI:  os.Getenv("DISCORD_REDIRECT_URI"),
		GuildID:      os.Getenv("DISCORD_GUILD_ID"),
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
