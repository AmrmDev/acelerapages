package domain

import (
	"strings"
	"time"
)

// PostType distinguishes the two kinds of feed posts.
type PostType string

const (
	PostTypeReview  PostType = "review"
	PostTypeReading PostType = "reading"
)

// Post is a feed entry: either a review of a book or a reading update.
type Post struct {
	ID        string
	UserID    string
	BookID    string
	Type      PostType
	Text      string
	Rating    *int   // review only, 1..5
	Page      *int   // reading only
	Chapter   string // reading only
	CreatedAt time.Time

	// Denormalized for feed rendering.
	UserName   string
	BookTitle  string
	BookAuthor string

	// Interaction counts, filled in by the service layer (never stored
	// on the post row): total likes and comments, and whether the
	// viewer liked the post.
	LikeCount    int
	CommentCount int
	LikedByMe    bool
}

// Validate enforces the per-type rules:
//   - review: text and a rating from 1 to 5.
//   - reading: text and a page or a chapter.
func (p *Post) Validate() error {
	switch p.Type {
	case PostTypeReview:
		if strings.TrimSpace(p.Text) == "" {
			return ErrValidation
		}
		if p.Rating == nil || *p.Rating < 1 || *p.Rating > 5 {
			return ErrValidation
		}
	case PostTypeReading:
		if strings.TrimSpace(p.Text) == "" {
			return ErrValidation
		}
		if p.Page == nil && strings.TrimSpace(p.Chapter) == "" {
			return ErrValidation
		}
	default:
		return ErrValidation
	}
	if strings.TrimSpace(p.BookID) == "" {
		return ErrValidation
	}
	return nil
}
