package http

import (
	"errors"
	"log/slog"
	"net/http"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// Audit events (issue #43) are structured log lines for the actions
// worth investigating later: logins, votes and profile changes. They
// carry ids, the client IP and the outcome, and never tokens, codes,
// cookies or profile field values. Admin promotion is audited in the
// application layer, where it happens.
func (h *Handler) audit(event string, args ...any) {
	logger := h.Logger
	if logger == nil {
		logger = slog.Default()
	}
	logger.Info("audit", append([]any{"event", event}, args...)...)
}

// loginFailureReason maps a callback error to a stable audit outcome,
// without leaking error details into the log line.
func loginFailureReason(err error) string {
	switch {
	case errors.Is(err, domain.ErrNotGuildMember):
		return "not_guild_member"
	case errors.Is(err, domain.ErrUnauthorized):
		return "unauthorized"
	case errors.Is(err, domain.ErrDiscordAuth):
		return "discord_error"
	case errors.Is(err, domain.ErrValidation):
		return "validation"
	default:
		return "internal"
	}
}

func (h *Handler) auditLoginFailure(r *http.Request, err error) {
	h.audit("login_failed", "ip", clientIP(r), "outcome", loginFailureReason(err))
}
