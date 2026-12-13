package http

import (
	"context"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/AmrmDev/acelerapages/internal/application"
	"github.com/AmrmDev/acelerapages/internal/domain"
)

// contextKey is the type for values stored in the request context.
type contextKey string

const userIDKey contextKey = "userID"

// userIDFromContext returns the authenticated user id, if any.
func userIDFromContext(ctx context.Context) (string, bool) {
	id, ok := ctx.Value(userIDKey).(string)
	return id, ok
}

// AuthMiddleware validates the session and stores the user id in the
// request context. The token comes from the HttpOnly session cookie
// (issue #30); Authorization: Bearer is still accepted for scripts and
// curl. Missing or invalid tokens get 401.
func AuthMiddleware(tokens application.TokenIssuer) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token := sessionToken(r)
			if token == "" {
				if auth := r.Header.Get("Authorization"); strings.HasPrefix(auth, "Bearer ") {
					token = strings.TrimPrefix(auth, "Bearer ")
				}
			}
			if token == "" {
				writeError(w, domain.ErrUnauthorized)
				return
			}
			userID, err := tokens.Parse(token)
			if err != nil {
				writeError(w, domain.ErrUnauthorized)
				return
			}
			ctx := context.WithValue(r.Context(), userIDKey, userID)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// requireAuth runs h only for authenticated requests.
func requireAuth(tokens application.TokenIssuer, h http.HandlerFunc) http.Handler {
	return AuthMiddleware(tokens)(h)
}

// SecurityHeaders sets the security headers every API response carries
// (issue #32). The API only serves JSON (plus the Discord login redirect),
// never HTML, so the CSP is the strictest one that fits: nothing may load
// from an API response, and no page may frame it. That is defense in depth
// for the day a JSON field is ever rendered as HTML by a browser sniffing
// the content type — which X-Content-Type-Options also forbids.
// Referrer-Policy: no-referrer keeps the API URL (the OAuth callback path
// included) out of any Referer header a browser might send onward.
// HSTS is not set here: TLS terminates at Railway/Vercel, which already
// send Strict-Transport-Security.
func SecurityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		next.ServeHTTP(w, r)
	})
}

// statusWriter captures the status code of the response. status stays 0
// until the handler writes: a handler that only calls Write answers 200,
// and one that writes nothing at all still gets a 200 from net/http, so
// RequestLog treats 0 as 200 when it logs.
type statusWriter struct {
	http.ResponseWriter
	status int
}

// WriteHeader records the first status only. Later calls are ignored,
// just like net/http does with the real writer.
func (w *statusWriter) WriteHeader(status int) {
	if w.status != 0 {
		return
	}
	w.status = status
	w.ResponseWriter.WriteHeader(status)
}

// Write records an implicit 200 when the handler never called
// WriteHeader, then writes the body.
func (w *statusWriter) Write(b []byte) (int, error) {
	if w.status == 0 {
		w.WriteHeader(http.StatusOK)
	}
	return w.ResponseWriter.Write(b)
}

// Unwrap returns the wrapped writer so http.ResponseController and other
// helpers that look through wrappers keep working.
func (w *statusWriter) Unwrap() http.ResponseWriter {
	return w.ResponseWriter
}

// RequestLog logs one JSON line per request with method, path, status and
// duration in milliseconds. It must wrap the handler from the outside
// (around RateLimit) so requests rejected before reaching a route — a 429,
// for example — are logged too.
//
// Only the path is logged, never the query string: the Discord callback
// carries ?code=...&state=... and headers and bodies are never logged
// either, so no token or secret can end up in the logs.
//
// The user id comes from a valid Bearer token (the same parse RateLimit
// already does with userFromToken). It cannot come from the request
// context here: AuthMiddleware stores it in a derived context that only
// exists inside the mux, below this middleware.
func RequestLog(logger *slog.Logger, tokens application.TokenIssuer) func(http.Handler) http.Handler {
	if logger == nil {
		logger = slog.Default()
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			sw := &statusWriter{ResponseWriter: w}
			next.ServeHTTP(sw, r)

			status := sw.status
			if status == 0 {
				status = http.StatusOK
			}
			args := []any{
				"method", r.Method,
				"path", r.URL.Path,
				"status", status,
				"duration_ms", time.Since(start).Milliseconds(),
			}
			if id := userFromToken(r, tokens); id != "" {
				args = append(args, "user_id", id)
			}
			logger.Info("request", args...)
		})
	}
}
