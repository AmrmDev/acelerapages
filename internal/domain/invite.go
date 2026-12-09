package domain

import "time"

// InviteCode gates registration: only people from AceleraDev who hold a
// valid, unused code can create an account.
type InviteCode struct {
	Code      string
	CreatedBy *string
	UsedBy    *string
	UsedAt    *time.Time
	ExpiresAt *time.Time
	CreatedAt time.Time
}

// Usable reports whether the code can be used right now.
func (c *InviteCode) Usable(now time.Time) error {
	if c == nil {
		return ErrInvalidInvite
	}
	if c.UsedBy != nil {
		return ErrInviteAlreadyUsed
	}
	if c.ExpiresAt != nil && now.After(*c.ExpiresAt) {
		return ErrInviteExpired
	}
	return nil
}
