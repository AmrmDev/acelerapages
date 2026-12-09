package domain

import (
	"strings"
	"time"
)

// Suggestion is a member's proposal of a book for a given week.
type Suggestion struct {
	ID          string
	BookID      string
	Book        *Book
	SuggestedBy string
	Week        Week
	Reason      string
	VoteCount   int
	CreatedAt   time.Time
}

// Validate checks the suggestion fields.
func (s *Suggestion) Validate() error {
	if strings.TrimSpace(s.BookID) == "" {
		return ErrValidation
	}
	if strings.TrimSpace(s.Reason) == "" {
		return ErrValidation
	}
	return nil
}
