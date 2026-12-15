package domain

import "errors"

// Sentinel errors shared by the application and transport layers.
var (
	ErrValidation         = errors.New("validation failed")
	ErrUnauthorized       = errors.New("unauthorized")
	ErrUserNotFound       = errors.New("user not found")
	ErrBookNotFound       = errors.New("book not found")
	ErrBookExists         = errors.New("book already exists")
	ErrSuggestionNotFound = errors.New("suggestion not found")
	ErrAlreadyVoted       = errors.New("user already voted this week")
	// ErrSuggestionNotCurrentWeek is returned when a vote targets a
	// suggestion from a past week: only current-week suggestions can
	// win the book of the week, so the vote would be wasted.
	ErrSuggestionNotCurrentWeek = errors.New("suggestion is not from the current week")
	ErrPostNotFound             = errors.New("post not found")
	ErrCommentNotFound          = errors.New("comment not found")
	// ErrForbidden is returned when the user may not do the action:
	// deleting a comment that is neither theirs nor, for an admin,
	// anyone's.
	ErrForbidden = errors.New("forbidden")
	// ErrNotGuildMember is returned when the Discord user is not a
	// member of the AceleraDev guild.
	ErrNotGuildMember = errors.New("not a member of the AceleraDev Discord server")
	// ErrDiscordAuth covers failures talking to Discord during login
	// (bad code, expired token, Discord API errors).
	ErrDiscordAuth = errors.New("discord authentication failed")
	// ErrSuggestionLimit is returned when a user already suggested
	// the weekly maximum of books (issue #38).
	ErrSuggestionLimit = errors.New("weekly suggestion limit reached")
	// ErrPostLimit is returned when a user already posted the daily
	// maximum of feed posts (issue #38).
	ErrPostLimit = errors.New("daily post limit reached")
)
