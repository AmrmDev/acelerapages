package infrastructure

import "testing"

func TestDatabaseURLDoesNotRequireAPISecrets(t *testing.T) {
	t.Setenv("DATABASE_URL", "")
	t.Setenv("JWT_SECRET", "")

	if got := DatabaseURL(); got != defaultDatabaseURL {
		t.Fatalf("DatabaseURL() = %q, want local default %q", got, defaultDatabaseURL)
	}
}

func TestDatabaseURLUsesEnvironment(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgres://example.invalid/db")

	if got := DatabaseURL(); got != "postgres://example.invalid/db" {
		t.Fatalf("DatabaseURL() = %q, want environment value", got)
	}
}

func TestLoadConfigStillRequiresJWTSecret(t *testing.T) {
	t.Setenv("JWT_SECRET", "")

	if _, err := LoadConfig(); err == nil {
		t.Fatal("LoadConfig() error = nil, want JWT_SECRET required")
	}
}
