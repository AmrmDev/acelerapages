package domain

import (
	"testing"
	"time"
)

func TestInviteCodeUsable(t *testing.T) {
	now := time.Date(2026, 12, 9, 12, 0, 0, 0, time.UTC)
	usedBy := "u1"
	past := now.Add(-time.Hour)
	future := now.Add(time.Hour)

	cases := []struct {
		name string
		code *InviteCode
		want error
	}{
		{"nil code", nil, ErrInvalidInvite},
		{"fresh code", &InviteCode{Code: "ABC"}, nil},
		{"used code", &InviteCode{Code: "ABC", UsedBy: &usedBy}, ErrInviteAlreadyUsed},
		{"expired code", &InviteCode{Code: "ABC", ExpiresAt: &past}, ErrInviteExpired},
		{"not yet expired", &InviteCode{Code: "ABC", ExpiresAt: &future}, nil},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if err := tc.code.Usable(now); err != tc.want {
				t.Fatalf("Usable = %v, want %v", err, tc.want)
			}
		})
	}
}
