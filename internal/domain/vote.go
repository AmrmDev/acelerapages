package domain

import "time"

// Vote is a member's vote for a suggested book in a given week.
// Rule: one vote per user per week, enforced in the database
// (UNIQUE(user_id, week)) and in code.
type Vote struct {
	ID           string
	UserID       string
	SuggestionID string
	Week         Week
	CreatedAt    time.Time
}

// HasVoted reports whether the user already voted in the given week.
func HasVoted(votes []Vote, userID string, week Week) bool {
	for _, v := range votes {
		if v.UserID == userID && v.Week == week {
			return true
		}
	}
	return false
}
