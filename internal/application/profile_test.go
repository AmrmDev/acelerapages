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
