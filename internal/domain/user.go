package domain

import (
	"strings"
	"time"
)

// Role of a user in the community.
type Role string

const (
	RoleMember Role = "member"
	RoleAdmin  Role = "admin"
)

// User is a member of the AceleraDev book club.
type User struct {
	ID                     string
	Name                   string
	Email                  string
	PasswordHash           string
	Bio                    string
	PhotoURL               string
	CurrentlyReadingBookID *string
	Role                   Role
	CreatedAt              time.Time
	UpdatedAt              time.Time
}

// Validate checks the user profile fields. Password rules live in the
// application layer because the domain only ever sees the hash.
func (u *User) Validate() error {
	if strings.TrimSpace(u.Name) == "" {
		return ErrValidation
	}
	if !strings.Contains(u.Email, "@") || strings.TrimSpace(u.Email) == "" {
		return ErrValidation
	}
	return nil
}

// ValidatePassword enforces the registration password rule.
func ValidatePassword(password string) error {
	if len(password) < 8 {
		return ErrValidation
	}
	return nil
}

// Profile is the public view of a user, with reading stats.
type Profile struct {
	User          *User
	CurrentStreak int
	LongestStreak int
	BooksRead     int
	Reviews       []*Post
}
