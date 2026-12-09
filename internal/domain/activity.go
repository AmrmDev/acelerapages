package domain

import "time"

// ActivityType records what kind of reading activity a day counts for.
// Any of these makes the day count towards the streak.
type ActivityType string

const (
	ActivityPost          ActivityType = "post"           // published a review
	ActivityReadingUpdate ActivityType = "reading_update" // posted a reading update
	ActivityVote          ActivityType = "vote"           // voted for a book
)

// ReadingActivity marks one day as active for one user.
type ReadingActivity struct {
	UserID       string
	Date         time.Time // calendar day (UTC, truncated to midnight)
	ActivityType ActivityType
}
