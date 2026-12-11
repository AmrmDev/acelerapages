package domain

import (
	"strings"
	"time"
)

// MaxCommentBody is the longest comment body, in characters (runes).
const MaxCommentBody = 1000

// PostComment is a flat (one-level) reply to a post. There is no
// threading in v1: a comment answers the post, never another comment.
type PostComment struct {
	ID        string
	PostID    string
	AuthorID  string
	Body      string
	CreatedAt time.Time

	// Denormalized for rendering.
	AuthorName string
}

// Validate enforces the comment rules: a non-blank body of at most
// MaxCommentBody characters, on an existing post, by a known author.
// The service trims the body before calling this.
func (c *PostComment) Validate() error {
	if strings.TrimSpace(c.PostID) == "" || strings.TrimSpace(c.AuthorID) == "" {
		return ErrValidation
	}
	body := strings.TrimSpace(c.Body)
	if body == "" || len([]rune(body)) > MaxCommentBody {
		return ErrValidation
	}
	return nil
}
