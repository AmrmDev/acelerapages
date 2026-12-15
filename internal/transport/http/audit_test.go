package http

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

func TestAuditEventsAreStructuredAndSecretFree(t *testing.T) {
	var buf bytes.Buffer
	h := &Handler{Logger: slog.New(slog.NewJSONHandler(&buf, nil))}

	req := httptest.NewRequest("GET", "/auth/discord/callback?code=secret-code&state=secret-state", nil)
	req.RemoteAddr = "203.0.113.10:1234"
	h.auditLoginFailure(req, domain.ErrNotGuildMember)
	h.audit("login_success", "user_id", "u1", "ip", clientIP(req), "outcome", "success")
	h.audit("vote_cast", "user_id", "u1", "suggestion_id", "s1", "week", "2026-W51", "ip", clientIP(req), "outcome", "success")
	h.audit("profile_updated", "user_id", "u1", "ip", clientIP(req), "outcome", "success")

	out := buf.String()
	for _, secret := range []string{"secret-code", "secret-state", "token", "cookie"} {
		if strings.Contains(out, secret) {
			t.Fatalf("audit log leaked %q: %s", secret, out)
		}
	}
	lines := strings.Split(strings.TrimSpace(out), "\n")
	if len(lines) != 4 {
		t.Fatalf("audit lines = %d, want 4: %s", len(lines), out)
	}
	wantEvents := []string{"login_failed", "login_success", "vote_cast", "profile_updated"}
	for i, line := range lines {
		var entry map[string]any
		if err := json.Unmarshal([]byte(line), &entry); err != nil {
			t.Fatalf("audit line %d is not JSON: %v", i, err)
		}
		if entry["msg"] != "audit" || entry["event"] != wantEvents[i] {
			t.Fatalf("audit line %d = %v, want event %q", i, entry, wantEvents[i])
		}
		if entry["ip"] != "203.0.113.10" {
			t.Fatalf("audit line %d ip = %v, want 203.0.113.10", i, entry["ip"])
		}
	}
	var first map[string]any
	_ = json.Unmarshal([]byte(lines[0]), &first)
	if first["outcome"] != "not_guild_member" {
		t.Fatalf("login_failed outcome = %v, want not_guild_member", first["outcome"])
	}
}

func TestLoginFailureReason(t *testing.T) {
	cases := map[error]string{
		domain.ErrNotGuildMember: "not_guild_member",
		domain.ErrUnauthorized:   "unauthorized",
		domain.ErrDiscordAuth:    "discord_error",
		domain.ErrValidation:     "validation",
	}
	for err, want := range cases {
		if got := loginFailureReason(err); got != want {
			t.Fatalf("loginFailureReason(%v) = %q, want %q", err, got, want)
		}
	}
	if got := loginFailureReason(http.ErrAbortHandler); got != "internal" {
		t.Fatalf("loginFailureReason(unknown) = %q, want internal", got)
	}
}
