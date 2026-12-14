package domain

import (
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

// Role of a user in the community.
type Role string

const (
	RoleMember Role = "member"
	RoleAdmin  Role = "admin"
)

var (
	instagramHandle = regexp.MustCompile(`^[A-Za-z0-9._]{1,30}$`)
	linkedinHandle  = regexp.MustCompile(`^[\p{L}\p{N}_%-]{1,100}$`)
	githubHandle    = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9-]{0,38}$`)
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
	Instagram              string
	Linkedin               string
	Github                 string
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
	if utf8.RuneCountInString(u.Bio) > 500 {
		return ErrValidation
	}
	if !validHTTPSURL(u.PhotoURL) {
		return ErrValidation
	}
	if !validHandle(instagramHandle, u.Instagram) ||
		!validHandle(linkedinHandle, u.Linkedin) ||
		!validHandle(githubHandle, u.Github) {
		return ErrValidation
	}
	return nil
}

func validHandle(pattern *regexp.Regexp, handle string) bool {
	return handle == "" || pattern.MatchString(handle)
}

// Profile is the public view of a user, with reading stats.
type Profile struct {
	User          *User
	CurrentStreak int
	LongestStreak int
	BooksRead     int
	Reviews       []*Post
}
