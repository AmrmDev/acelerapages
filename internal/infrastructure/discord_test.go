package infrastructure

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func newTestDiscordServer(t *testing.T) (*DiscordAPI, *httptest.Server) {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("/oauth2/token", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			t.Errorf("expected POST to token endpoint, got %s", r.Method)
		}
		if err := r.ParseForm(); err != nil {
			t.Fatal(err)
		}
		if r.Form.Get("grant_type") != "authorization_code" || r.Form.Get("code") != "auth-code" || r.Form.Get("code_verifier") != "test-verifier" {
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte(`{"error": "invalid_grant"}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"access_token": "tok-123", "token_type": "Bearer"}`))
	})
	mux.HandleFunc("/users/@me", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer tok-123" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"id": "555", "username": "pedro", "global_name": "Pedro Amorim", "avatar": "a_hash"}`))
	})
	mux.HandleFunc("/users/@me/guilds", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer tok-123" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`[{"id": "guild-aceleradev"}, {"id": "guild-other"}]`))
	})
	srv := httptest.NewServer(mux)
	api := NewDiscordAPI("client-id", "client-secret", "http://localhost:8080/auth/discord/callback")
	api.BaseURL = srv.URL
	return api, srv
}

func TestDiscordAPIExchangeCode(t *testing.T) {
	api, srv := newTestDiscordServer(t)
	defer srv.Close()
	token, err := api.ExchangeCode(context.Background(), "auth-code", "test-verifier")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if token != "tok-123" {
		t.Fatalf("expected tok-123, got %q", token)
	}
	if _, err := api.ExchangeCode(context.Background(), "bad-code", "test-verifier"); err == nil {
		t.Fatal("expected error for bad code")
	}
}

func TestDiscordAPIGetUser(t *testing.T) {
	api, srv := newTestDiscordServer(t)
	defer srv.Close()
	u, err := api.GetUser(context.Background(), "tok-123")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if u.ID != "555" || u.Username != "pedro" || u.GlobalName != "Pedro Amorim" || u.Avatar != "a_hash" {
		t.Fatalf("unexpected user: %+v", u)
	}
	if _, err := api.GetUser(context.Background(), "wrong-token"); err == nil {
		t.Fatal("expected error for wrong token")
	}
}

func TestDiscordAPIGetGuilds(t *testing.T) {
	api, srv := newTestDiscordServer(t)
	defer srv.Close()
	guilds, err := api.GetGuilds(context.Background(), "tok-123")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(guilds) != 2 || guilds[0] != "guild-aceleradev" || guilds[1] != "guild-other" {
		t.Fatalf("unexpected guilds: %v", guilds)
	}
}

func TestDiscordAPIAuthorizeURL(t *testing.T) {
	api := NewDiscordAPI("client-id", "client-secret", "http://localhost:8080/auth/discord/callback")
	u := api.AuthorizeURL("state-123", "challenge-123")
	if !strings.HasPrefix(u, "https://discord.com/oauth2/authorize?") {
		t.Fatalf("unexpected authorize url: %q", u)
	}
	for _, want := range []string{
		"client_id=client-id",
		"response_type=code",
		"scope=identify+guilds",
		"state=state-123",
		"code_challenge=challenge-123",
		"code_challenge_method=S256",
	} {
		if !strings.Contains(u, want) {
			t.Fatalf("authorize url %q missing %q", u, want)
		}
	}
	if !strings.Contains(u, "redirect_uri=http%3A%2F%2Flocalhost%3A8080%2Fauth%2Fdiscord%2Fcallback") {
		t.Fatalf("authorize url missing encoded redirect_uri: %q", u)
	}
}
