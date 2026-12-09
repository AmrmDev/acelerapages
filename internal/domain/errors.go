package domain

import "errors"

// Sentinel errors shared by the application and transport layers.
var (
	ErrValidation         = errors.New("validation failed")
	ErrUnauthorized       = errors.New("unauthorized")
	ErrUserNotFound       = errors.New("user not found")
	ErrBookNotFound       = errors.New("book not found")
	ErrSuggestionNotFound = errors.New("suggestion not found")
	ErrAlreadyVoted       = errors.New("user already voted this week")
	// ErrSuggestionNotCurrentWeek is returned when a vote targets a
	// suggestion from a past week: only current-week suggestions can
	// win the book of the week, so the vote would be wasted.
	ErrSuggestionNotCurrentWeek = errors.New("suggestion is not from the current week")
	ErrPostNotFound             = errors.New("post not found")
	// ErrNotGuildMember is returned when the Discord user is not a
	// member of the AceleraDev guild.
	ErrNotGuildMember = errors.New("not a member of the AceleraDev Discord server")
	// ErrDiscordAuth covers failures talking to Discord during login
	// (bad code, expired token, Discord API errors).
	ErrDiscordAuth = errors.New("discord authentication failed")
)
