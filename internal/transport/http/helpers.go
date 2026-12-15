package http

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// writeJSON renders a JSON response.
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, err error) {
	status := http.StatusInternalServerError
	msg := "internal error"
	switch {
	case errors.Is(err, domain.ErrValidation):
		status, msg = http.StatusBadRequest, "validation failed"
	case errors.Is(err, domain.ErrUnauthorized):
		status, msg = http.StatusUnauthorized, "unauthorized"
	case errors.Is(err, domain.ErrForbidden):
		status, msg = http.StatusForbidden, "forbidden"
	case errors.Is(err, domain.ErrNotGuildMember):
		status, msg = http.StatusForbidden, "not a member of the AceleraDev Discord server"
	case errors.Is(err, domain.ErrDiscordAuth):
		status, msg = http.StatusBadGateway, "discord authentication failed"
	case errors.Is(err, domain.ErrSuggestionLimit):
		status, msg = http.StatusTooManyRequests, "limite de 3 sugestões por semana atingido"
	case errors.Is(err, domain.ErrPostLimit):
		status, msg = http.StatusTooManyRequests, "limite de 5 posts por dia atingido"
	case errors.Is(err, domain.ErrAlreadyVoted):
		status, msg = http.StatusConflict, "already voted this week"
	case errors.Is(err, domain.ErrSuggestionNotCurrentWeek):
		status, msg = http.StatusBadRequest, "suggestion is not from the current week"
	case errors.Is(err, domain.ErrUserNotFound):
		status, msg = http.StatusNotFound, "user not found"
	case errors.Is(err, domain.ErrBookNotFound):
		status, msg = http.StatusNotFound, "book not found"
	case errors.Is(err, domain.ErrSuggestionNotFound):
		status, msg = http.StatusNotFound, "suggestion not found"
	case errors.Is(err, domain.ErrPostNotFound):
		status, msg = http.StatusNotFound, "post not found"
	case errors.Is(err, domain.ErrCommentNotFound):
		status, msg = http.StatusNotFound, "comment not found"
	}
	writeJSON(w, status, map[string]string{"error": msg})
}

// decodeJSON reads a JSON request body into v.
func decodeJSON(r *http.Request, v any) error {
	defer r.Body.Close()
	return json.NewDecoder(r.Body).Decode(v)
}

// maxOffset caps how deep a client can page. The feed is small; an
// offset in the millions only makes Postgres scan and discard rows
// (issue #39).
const maxOffset = 10000

// pagination reads limit/offset query params with safe defaults.
func pagination(r *http.Request) (limit, offset int) {
	limit, offset = 20, 0
	if v := r.URL.Query().Get("limit"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 && n <= 100 {
			limit = n
		}
	}
	if v := r.URL.Query().Get("offset"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n >= 0 {
			offset = min(n, maxOffset)
		}
	}
	return limit, offset
}
