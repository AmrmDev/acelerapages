package application

import (
	"context"
	"errors"
	"testing"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

func TestUpdateProfileSocialHandles(t *testing.T) {
	ctx := context.Background()
	users := &fakeUsers{byDiscord: map[string]*domain.User{}}
	u := &domain.User{Name: "Ana", DiscordID: "1", Linkedin: "ana"}
	if err := users.Create(ctx, u); err != nil {
		t.Fatalf("Create: %v", err)
	}
	s := &ProfileService{Users: users}
	github, empty, invalid := "ana-lima", "", "a b"

	got, err := s.UpdateProfile(ctx, u.ID, UpdateProfileInput{Github: &github})
	if err != nil || got.Github != github || got.Linkedin != "ana" {
		t.Fatalf("deve mudar só o github: %+v, %v", got, err)
	}
	got, err = s.UpdateProfile(ctx, u.ID, UpdateProfileInput{Linkedin: &empty})
	if err != nil || got.Linkedin != "" {
		t.Fatalf("string vazia deve apagar: %+v, %v", got, err)
	}
	if _, err := s.UpdateProfile(ctx, u.ID, UpdateProfileInput{Instagram: &invalid}); !errors.Is(err, domain.ErrValidation) {
		t.Fatalf("esperava ErrValidation, veio %v", err)
	}
}

// brokenUsers fails every lookup by ID with a database error.
type brokenUsers struct {
	*fakeUsers
	err error
}

func (f *brokenUsers) FindByID(_ context.Context, _ string) (*domain.User, error) {
	return nil, f.err
}

func TestProfileReturnsLookupError(t *testing.T) {
	ctx := context.Background()
	dbErr := errors.New("connection refused")
	s := &ProfileService{Users: &brokenUsers{err: dbErr}}

	if _, err := s.GetProfile(ctx, "u1"); !errors.Is(err, dbErr) {
		t.Fatalf("GetProfile: err = %v, want the lookup error", err)
	}
	if _, err := s.UpdateProfile(ctx, "u1", UpdateProfileInput{}); !errors.Is(err, dbErr) {
		t.Fatalf("UpdateProfile: err = %v, want the lookup error", err)
	}
}
