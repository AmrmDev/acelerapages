package infrastructure

import (
	"strings"
	"testing"
)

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

func TestLoadConfigRejectsShortJWTSecret(t *testing.T) {
	t.Setenv("JWT_SECRET", "too-short")
	t.Setenv("OAUTH_STATE_SECRET", strings.Repeat("o", 32))

	if _, err := LoadConfig(); err == nil {
		t.Fatal("LoadConfig() error = nil, want JWT_SECRET with < 32 bytes rejected")
	}
}

func TestLoadConfigRejectsPlaceholderJWTSecret(t *testing.T) {
	t.Setenv("JWT_SECRET", "dev-only-change-me")
	t.Setenv("OAUTH_STATE_SECRET", strings.Repeat("o", 32))

	if _, err := LoadConfig(); err == nil {
		t.Fatal("LoadConfig() error = nil, want the example JWT_SECRET placeholder rejected")
	}
}

func TestLoadConfigRequiresOAuthStateSecret(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("j", 32))
	t.Setenv("OAUTH_STATE_SECRET", "")

	if _, err := LoadConfig(); err == nil {
		t.Fatal("LoadConfig() error = nil, want OAUTH_STATE_SECRET required")
	}
}

func TestLoadConfigRejectsShortOAuthStateSecret(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("j", 32))
	t.Setenv("OAUTH_STATE_SECRET", "too-short")

	if _, err := LoadConfig(); err == nil {
		t.Fatal("LoadConfig() error = nil, want OAUTH_STATE_SECRET with < 32 bytes rejected")
	}
}

func TestLoadConfigAcceptsLongSecrets(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("j", 32))
	t.Setenv("OAUTH_STATE_SECRET", strings.Repeat("o", 32))

	cfg, err := LoadConfig()
	if err != nil {
		t.Fatalf("LoadConfig() error = %v", err)
	}
	if cfg.JWTSecret != strings.Repeat("j", 32) {
		t.Fatalf("JWTSecret = %q, want 32 j's", cfg.JWTSecret)
	}
	if cfg.OAuthStateSecret != strings.Repeat("o", 32) {
		t.Fatalf("OAuthStateSecret = %q, want 32 o's", cfg.OAuthStateSecret)
	}
}

func TestParseIDList(t *testing.T) {
	cases := []struct {
		in   string
		want []string
	}{
		{"", nil},
		{"111", []string{"111"}},
		{"111,222,333", []string{"111", "222", "333"}},
		{"111, 222 ,, 333 ", []string{"111", "222", "333"}},
		{",,,", nil},
	}
	for _, tc := range cases {
		got := parseIDList(tc.in)
		if len(got) != len(tc.want) {
			t.Fatalf("parseIDList(%q) = %v, want %v", tc.in, got, tc.want)
		}
		for i := range got {
			if got[i] != tc.want[i] {
				t.Fatalf("parseIDList(%q) = %v, want %v", tc.in, got, tc.want)
			}
		}
	}
}

func TestLoadDiscordConfigReadsAdminIDs(t *testing.T) {
	t.Setenv("DISCORD_CLIENT_ID", "id")
	t.Setenv("DISCORD_CLIENT_SECRET", "secret")
	t.Setenv("DISCORD_REDIRECT_URI", "http://localhost:5173/auth/callback")
	t.Setenv("DISCORD_GUILD_ID", "guild")
	t.Setenv("ADMIN_DISCORD_IDS", "111, 222,,333 ")

	cfg, err := LoadDiscordConfig()
	if err != nil {
		t.Fatalf("LoadDiscordConfig() error = %v", err)
	}
	if len(cfg.AdminDiscordIDs) != 3 ||
		cfg.AdminDiscordIDs[0] != "111" ||
		cfg.AdminDiscordIDs[1] != "222" ||
		cfg.AdminDiscordIDs[2] != "333" {
		t.Fatalf("AdminDiscordIDs = %v, want [111 222 333]", cfg.AdminDiscordIDs)
	}
}

func TestLoadDiscordConfigAdminIDsOptional(t *testing.T) {
	t.Setenv("DISCORD_CLIENT_ID", "id")
	t.Setenv("DISCORD_CLIENT_SECRET", "secret")
	t.Setenv("DISCORD_REDIRECT_URI", "http://localhost:5173/auth/callback")
	t.Setenv("DISCORD_GUILD_ID", "guild")
	t.Setenv("ADMIN_DISCORD_IDS", "")

	cfg, err := LoadDiscordConfig()
	if err != nil {
		t.Fatalf("LoadDiscordConfig() error = %v", err)
	}
	if len(cfg.AdminDiscordIDs) != 0 {
		t.Fatalf("AdminDiscordIDs = %v, want empty", cfg.AdminDiscordIDs)
	}
}
