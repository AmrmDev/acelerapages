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

// fakeProfileBooks knows exactly one book.
type fakeProfileBooks struct{ knownID string }

func (f *fakeProfileBooks) FindByID(_ context.Context, id string) (*domain.Book, error) {
	if id == f.knownID {
		return &domain.Book{ID: id, Title: "Duna", Author: "Frank Herbert"}, nil
	}
	return nil, domain.ErrBookNotFound
}

func (f *fakeProfileBooks) FindByTitleAuthor(_ context.Context, _, _ string) (*domain.Book, error) {
	return nil, domain.ErrBookNotFound
}

func (f *fakeProfileBooks) Create(_ context.Context, _ *domain.Book) error { return nil }

func TestUpdateProfileCurrentlyReadingValidation(t *testing.T) {
	ctx := context.Background()
	users := &fakeUsers{byDiscord: map[string]*domain.User{}}
	u := &domain.User{Name: "Ana", DiscordID: "1"}
	if err := users.Create(ctx, u); err != nil {
		t.Fatalf("Create: %v", err)
	}
	known := "11111111-2222-4333-8444-555555555555"
	s := &ProfileService{Users: users, Books: &fakeProfileBooks{knownID: known}}

	malformed := "nao-e-uuid"
	if _, err := s.UpdateProfile(ctx, u.ID, UpdateProfileInput{CurrentlyReadingBookID: &malformed}); !errors.Is(err, domain.ErrValidation) {
		t.Fatalf("id malformado: esperava ErrValidation, veio %v", err)
	}
	missing := "99999999-8888-4777-8666-555555555555"
	if _, err := s.UpdateProfile(ctx, u.ID, UpdateProfileInput{CurrentlyReadingBookID: &missing}); !errors.Is(err, domain.ErrValidation) {
		t.Fatalf("livro inexistente: esperava ErrValidation, veio %v", err)
	}
	got, err := s.UpdateProfile(ctx, u.ID, UpdateProfileInput{CurrentlyReadingBookID: &known})
	if err != nil || got.CurrentlyReadingBookID == nil || *got.CurrentlyReadingBookID != known {
		t.Fatalf("livro existente devia passar: %+v, %v", got, err)
	}
}
