package domain

import "errors"

// Sentinel errors shared by the application and transport layers.
var (
	ErrValidation         = errors.New("validation failed")
	ErrUnauthorized       = errors.New("unauthorized")
	ErrUserNotFound       = errors.New("user not found")
	ErrEmailTaken         = errors.New("email already registered")
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrInvalidInvite      = errors.New("invalid invite code")
	ErrInviteAlreadyUsed  = errors.New("invite code already used")
	ErrInviteExpired      = errors.New("invite code expired")
	ErrBookNotFound       = errors.New("book not found")
	ErrSuggestionNotFound = errors.New("suggestion not found")
	ErrAlreadyVoted       = errors.New("user already voted this week")
	ErrPostNotFound       = errors.New("post not found")
)
