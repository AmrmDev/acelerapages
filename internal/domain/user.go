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

// User is a member of the AceleraDev book club. Identity comes from
// Discord: there is no email/password login. DiscordID is the stable
// Discord user id (snowflake); Name is seeded from the Discord display
// name and PhotoURL from the Discord avatar, both overridable via PATCH /me.
type User struct {
	ID                     string
	Name                   string
	DiscordID              string
	DiscordUsername        string
	AvatarHash             string
	Bio                    string
	PhotoURL               string
	CurrentlyReadingBookID *string
	Role                   Role
	CreatedAt              time.Time
	UpdatedAt              time.Time
}

// Validate checks the user profile fields.
func (u *User) Validate() error {
	if strings.TrimSpace(u.Name) == "" {
		return ErrValidation
	}
	if strings.TrimSpace(u.DiscordID) == "" {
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
