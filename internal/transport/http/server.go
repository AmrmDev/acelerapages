package http

import (
	"encoding/json"
	"log/slog"
	"net/http"

	"github.com/AmrmDev/acelerapages/internal/application"
)

// NewServer wires all routes. Public routes: health, auth, book of the
// week. Everything else requires a session (HttpOnly cookie, or a Bearer
// token for scripts and curl). Every request goes through RateLimit (body
// size cap and per-person request budget), and RequestLog wraps it from the
// outside so every request — including rate-limited ones — gets one JSON
// log line. SecurityHeaders is outermost so every response, including
// errors from inner middleware, carries the security headers (issue #32).
func NewServer(h *Handler, tokens application.TokenIssuer, logger *slog.Logger) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ok", "service": "acelerapages"})
	})

	mux.HandleFunc("GET /auth/discord/login", h.DiscordLogin)
	mux.HandleFunc("GET /auth/discord/callback", h.DiscordCallback)
	mux.HandleFunc("POST /auth/logout", h.Logout)
	mux.HandleFunc("GET /book-of-the-week", h.BookOfTheWeek)

	// Authenticated routes.
	mux.Handle("GET /auth/session", requireAuth(tokens, h.Session))
	mux.Handle("GET /me", requireAuth(tokens, h.GetMe))
	mux.Handle("PATCH /me", requireAuth(tokens, h.UpdateMe))
	mux.Handle("GET /users/{id}", requireAuth(tokens, h.GetUser))
	mux.Handle("POST /posts", requireAuth(tokens, h.CreatePost))
	mux.Handle("GET /feed", requireAuth(tokens, h.ListFeed))
	mux.Handle("GET /posts/{id}", requireAuth(tokens, h.GetPost))
	mux.Handle("GET /posts/{id}/comments", requireAuth(tokens, h.ListPostComments))
	mux.Handle("POST /posts/{id}/comments", requireAuth(tokens, h.AddPostComment))
	mux.Handle("DELETE /posts/{id}/comments/{commentId}", requireAuth(tokens, h.DeletePostComment))
	mux.Handle("POST /posts/{id}/like", requireAuth(tokens, h.LikePost))
	mux.Handle("DELETE /posts/{id}/like", requireAuth(tokens, h.UnlikePost))
	mux.Handle("POST /suggestions", requireAuth(tokens, h.SuggestBook))
	mux.Handle("GET /suggestions", requireAuth(tokens, h.ListSuggestions))
	mux.Handle("POST /votes", requireAuth(tokens, h.Vote))
	mux.Handle("GET /streak/me", requireAuth(tokens, h.GetMyStreak))

	return SecurityHeaders(RequestLog(logger, tokens)(RateLimit(DefaultLimits, tokens, nil)(mux)))
}
