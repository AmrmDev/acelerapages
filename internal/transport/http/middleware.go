package http

import (
	"context"
	"net/http"
	"strings"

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
