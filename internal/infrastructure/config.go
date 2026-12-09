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
	// AdminInviteCode seeds one invite code at migrate time (see cmd/migrate).
	AdminInviteCode string
}

// LoadConfig reads the environment. Defaults match docker-compose.yml for
// local development; JWT_SECRET has no default and must be set.
func LoadConfig() (*Config, error) {
	cfg := &Config{
		DatabaseURL:     envOr("DATABASE_URL", "postgres://acelerapages:acelerapages@localhost:5432/acelerapages?sslmode=disable"),
		JWTSecret:       os.Getenv("JWT_SECRET"),
		Port:            envOr("PORT", "8080"),
		AdminInviteCode: os.Getenv("ADMIN_INVITE_CODE"),
	}
	if cfg.JWTSecret == "" {
		return nil, errors.New("JWT_SECRET is required")
	}
	return cfg, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
