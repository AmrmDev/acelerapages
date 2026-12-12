package http

import (
	"net/http"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// Comments and likes on posts (#55). All routes require auth (see
// server.go); the service layer checks the post exists and, for
// deletes, that the caller is the comment's author or an admin.

// GetPost returns one post with its like/comment counts.
func (h *Handler) GetPost(w http.ResponseWriter, r *http.Request) {
	viewerID, _ := userIDFromContext(r.Context())
	post, err := h.Posts.GetPost(r.Context(), r.PathValue("id"), viewerID)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, postResponse(post))
}

func (h *Handler) ListPostComments(w http.ResponseWriter, r *http.Request) {
	comments, err := h.Posts.ListComments(r.Context(), r.PathValue("id"))
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"comments": commentList(comments)})
}

type addCommentRequest struct {
	Body string `json:"body"`
}

func (h *Handler) AddPostComment(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	var req addCommentRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, domain.ErrValidation)
		return
	}
	c, err := h.Posts.AddComment(r.Context(), userID, r.PathValue("id"), req.Body)
	if err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, commentResponse(c))
}

func (h *Handler) DeletePostComment(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	if err := h.Posts.DeleteComment(r.Context(), userID, r.PathValue("id"), r.PathValue("commentId")); err != nil {
		writeError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) LikePost(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	if err := h.Posts.LikePost(r.Context(), userID, r.PathValue("id")); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"liked": true})
}

func (h *Handler) UnlikePost(w http.ResponseWriter, r *http.Request) {
	userID, _ := userIDFromContext(r.Context())
	if err := h.Posts.UnlikePost(r.Context(), userID, r.PathValue("id")); err != nil {
		writeError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"liked": false})
}

func commentResponse(c *domain.PostComment) map[string]any {
	return map[string]any{
		"id":          c.ID,
		"post_id":     c.PostID,
		"author_id":   c.AuthorID,
		"author_name": c.AuthorName,
		"body":        c.Body,
		"created_at":  c.CreatedAt,
	}
}

func commentList(comments []*domain.PostComment) []map[string]any {
	out := make([]map[string]any, 0, len(comments))
	for _, c := range comments {
		out = append(out, commentResponse(c))
	}
	return out
}
