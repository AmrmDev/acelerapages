package http

import (
	"log/slog"
	"net/http"

	"github.com/AmrmDev/acelerapages/internal/application"
	"github.com/AmrmDev/acelerapages/internal/domain"
)

// Handler wires the application services to HTTP.
type Handler struct {
	Auth     *application.AuthService
	Profiles *application.ProfileService
	Posts    *application.PostService
	Books    *application.BookService
	Streaks  *application.StreakService
	// Logger receives the audit events (issue #43). Nil falls back to
	// slog.Default.
	Logger *slog.Logger
	// CookieSecure sets the Secure flag on the session and OAuth-state
	// cookies. It must be true whenever the API is served over HTTPS
	// (production); it is false only for plain-HTTP local development.
	CookieSecure bool
}

// --- Auth (Discord OAuth2) ---

// DiscordLogin redirects the browser to Discord's authorization page.
// It also sets a short-lived HttpOnly cookie with the OAuth state, so
// the callback can verify the login was started by this browser
// (issue #49).
func (h *Handler) DiscordLogin(w http.ResponseWriter, r *http.Request) {
	url, state, verifier, err := h.Auth.LoginURL()
	if err != nil {
		writeError(w, err)
		return
	}
	setStateCookie(w, state, h.CookieSecure)
	setVerifierCookie(w, verifier, h.CookieSecure)
	http.Redirect(w, r, url, http.StatusFound)
}

// DiscordCallback completes the Discord login: Discord redirects here
// with ?code=...&state=... after the user authorizes the app. On
// success the session JWT is issued as an HttpOnly cookie (issue #30),
// never in the JSON body, and the state cookie is cleared.
func (h *Handler) DiscordCallback(w http.ResponseWriter, r *http.Request) {
	user, token, err := h.Auth.HandleCallback(r.Context(), r.URL.Query().Get("code"), r.URL.Query().Get("state"), stateCookie(r), verifierCookie(r))
	clearStateCookie(w, h.CookieSecure)
	clearVerifierCookie(w, h.CookieSecure)
	if err != nil {
		h.auditLoginFailure(r, err)
		writeError(w, err)
		return
	}
	h.audit("login_success", "user_id", user.ID, "ip", clientIP(r), "outcome", "success")
	setSessionCookie(w, token, h.CookieSecure)
	writeJSON(w, http.StatusOK, map[string]any{
		"user": publicUser(user),
	})
}

// Logout clears the session cookie. The JWT itself is stateless, so
// there is nothing to revoke server-side; the browser just forgets it.
// Public on purpose: clearing a cookie needs no session.
func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	clearSessionCookie(w, h.CookieSecure)
	w.WriteHeader(http.StatusNoContent)
}

// Session answers whether the request carries a valid session
// (issue #30): the front cannot read the HttpOnly cookie, so on load it
// asks here instead of guessing. 200 with the user id, or 401 from the
// middleware when there is no session.
func (h *Handler) Session(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	writeJSON(w, http.StatusOK, map[string]any{"user_id": userID})
}

// --- Profile ---

func publicUser(u *domain.User) map[string]any {
	// The Discord id is deliberately NOT included (issue #47): it is an
	// internal identifier, and the front only needs the username and
	// avatar for profile links.
	return map[string]any{
		"id":                        u.ID,
		"name":                      u.Name,
		"discord_username":          u.DiscordUsername,
		"bio":                       u.Bio,
		"photo_url":                 u.PhotoURL,
		"instagram":                 u.Instagram,
		"linkedin":                  u.Linkedin,
		"github":                    u.Github,
		"currently_reading_book_id": u.CurrentlyReadingBookID,
		"role":                      string(u.Role),
		"created_at":                u.CreatedAt,
	}
}

func (h *Handler) GetMe(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	profile, err := h.Profiles.GetProfile(r.Context(), userID)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, profileResponse(profile))
}

func (h *Handler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	var req struct {
		Bio                    *string `json:"bio"`
		PhotoURL               *string `json:"photo_url"`
		Instagram              *string `json:"instagram"`
		Linkedin               *string `json:"linkedin"`
		Github                 *string `json:"github"`
		CurrentlyReadingBookID *string `json:"currently_reading_book_id"`
	}
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, domain.ErrValidation)
		return
	}
	user, err := h.Profiles.UpdateProfile(r.Context(), userID, application.UpdateProfileInput{
		Bio:                    req.Bio,
		PhotoURL:               req.PhotoURL,
		Instagram:              req.Instagram,
		Linkedin:               req.Linkedin,
		Github:                 req.Github,
		CurrentlyReadingBookID: req.CurrentlyReadingBookID,
	})
	if err != nil {
		writeError(w, err)
		return
	}
	h.audit("profile_updated", "user_id", userID, "ip", clientIP(r), "outcome", "success")
	writeJSON(w, http.StatusOK, publicUser(user))
}

func (h *Handler) GetUser(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	profile, err := h.Profiles.GetProfile(r.Context(), id)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, profileResponse(profile))
}

func profileResponse(p *domain.Profile) map[string]any {
	return map[string]any{
		"user":           publicUser(p.User),
		"current_streak": p.CurrentStreak,
		"longest_streak": p.LongestStreak,
		"books_read":     p.BooksRead,
		"reviews":        postList(p.Reviews),
	}
}

// --- Posts / feed ---

type createPostRequest struct {
	BookID  string          `json:"book_id"`
	Title   string          `json:"title"`
	Author  string          `json:"author"`
	Type    domain.PostType `json:"type"`
	Text    string          `json:"text"`
	Rating  *int            `json:"rating"`
	Page    *int            `json:"page"`
	Chapter string          `json:"chapter"`
}

func (h *Handler) CreatePost(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	var req createPostRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, domain.ErrValidation)
		return
	}
	post, err := h.Posts.CreatePost(r.Context(), userID, application.CreatePostInput{
		BookID: req.BookID, Title: req.Title, Author: req.Author,
		Type: req.Type, Text: req.Text, Rating: req.Rating, Page: req.Page, Chapter: req.Chapter,
	})
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, postResponse(post))
}

func (h *Handler) ListFeed(w http.ResponseWriter, r *http.Request) {
	var postType domain.PostType
	switch r.URL.Query().Get("type") {
	case "review":
		postType = domain.PostTypeReview
	case "reading":
		postType = domain.PostTypeReading
	case "", "all":
		postType = ""
	default:
		writeError(w, domain.ErrValidation)
		return
	}
	limit, offset := pagination(r)
	// The viewer id fills liked_by_me on each post.
	userID, _ := userIDFromContext(r.Context())
	posts, err := h.Posts.ListFeedForViewer(r.Context(), userID, postType, limit, offset)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"posts": postList(posts)})
}

func postResponse(p *domain.Post) map[string]any {
	return map[string]any{
		"id":            p.ID,
		"user_id":       p.UserID,
		"user_name":     p.UserName,
		"book_id":       p.BookID,
		"book_title":    p.BookTitle,
		"book_author":   p.BookAuthor,
		"type":          string(p.Type),
		"text":          p.Text,
		"rating":        p.Rating,
		"page":          p.Page,
		"chapter":       p.Chapter,
		"created_at":    p.CreatedAt,
		"like_count":    p.LikeCount,
		"comment_count": p.CommentCount,
		"liked_by_me":   p.LikedByMe,
	}
}

func postList(posts []*domain.Post) []map[string]any {
	out := make([]map[string]any, 0, len(posts))
	for _, p := range posts {
		out = append(out, postResponse(p))
	}
	return out
}

// --- Suggestions / votes / book of the week ---

type suggestRequest struct {
	Title  string `json:"title"`
	Author string `json:"author"`
	Reason string `json:"reason"`
}

func (h *Handler) SuggestBook(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	var req suggestRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, domain.ErrValidation)
		return
	}
	s, err := h.Books.SuggestBook(r.Context(), userID, req.Title, req.Author, req.Reason)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, suggestionResponse(s))
}

func (h *Handler) ListSuggestions(w http.ResponseWriter, r *http.Request) {
	week := domain.Week(r.URL.Query().Get("week"))
	suggestions, err := h.Books.ListSuggestions(r.Context(), week)
	if err != nil {
		writeError(w, err)
		return
	}
	out := make([]map[string]any, 0, len(suggestions))
	for _, s := range suggestions {
		out = append(out, suggestionResponse(s))
	}
	writeJSON(w, http.StatusOK, map[string]any{"suggestions": out})
}

func suggestionResponse(s *domain.Suggestion) map[string]any {
	var book map[string]any
	if s.Book != nil {
		book = bookResponse(s.Book)
	}
	return map[string]any{
		"id":           s.ID,
		"book_id":      s.BookID,
		"book":         book,
		"suggested_by": s.SuggestedBy,
		"week":         string(s.Week),
		"reason":       s.Reason,
		"vote_count":   s.VoteCount,
		"created_at":   s.CreatedAt,
	}
}

func bookResponse(b *domain.Book) map[string]any {
	return map[string]any{
		"id":         b.ID,
		"title":      b.Title,
		"author":     b.Author,
		"cover_url":  b.CoverURL,
		"synopsis":   b.Synopsis,
		"pdf_url":    b.PDFURL,
		"source":     b.Source,
		"created_at": b.CreatedAt,
	}
}

type voteRequest struct {
	SuggestionID string `json:"suggestion_id"`
}

func (h *Handler) Vote(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	var req voteRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, domain.ErrValidation)
		return
	}
	vote, err := h.Books.Vote(r.Context(), userID, req.SuggestionID)
	if err != nil {
		writeError(w, err)
		return
	}
	h.audit("vote_cast", "user_id", userID, "suggestion_id", vote.SuggestionID, "week", string(vote.Week), "ip", clientIP(r), "outcome", "success")
	writeJSON(w, http.StatusCreated, map[string]any{
		"id":            vote.ID,
		"user_id":       vote.UserID,
		"suggestion_id": vote.SuggestionID,
		"week":          string(vote.Week),
		"created_at":    vote.CreatedAt,
	})
}

func (h *Handler) BookOfTheWeek(w http.ResponseWriter, r *http.Request) {
	result, err := h.Books.BookOfTheWeek(r.Context())
	if err != nil {
		writeError(w, err)
		return
	}
	resp := map[string]any{"week": string(result.Week), "votes": result.Votes}
	if result.Suggestion != nil {
		resp["suggestion"] = suggestionResponse(result.Suggestion)
	} else {
		resp["suggestion"] = nil
	}
	writeJSON(w, http.StatusOK, resp)
}

// --- Streak ---

func (h *Handler) GetMyStreak(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	streak, err := h.Streaks.GetStreak(r.Context(), userID)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"current": streak.Current,
		"longest": streak.Longest,
	})
}
