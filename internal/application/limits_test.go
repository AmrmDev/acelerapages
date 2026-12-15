package application

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// fakeLimitBooks always finds the same book, so suggestion and post
// creation never depend on book creation in the limit tests.
type fakeLimitBooks struct{}

func (fakeLimitBooks) FindByID(_ context.Context, id string) (*domain.Book, error) {
	return &domain.Book{ID: id, Title: "Dom Casmurro", Author: "Machado de Assis"}, nil
}

func (fakeLimitBooks) FindByTitleAuthor(_ context.Context, title, author string) (*domain.Book, error) {
	return &domain.Book{ID: "b1", Title: title, Author: author}, nil
}

func (fakeLimitBooks) Create(_ context.Context, _ *domain.Book) error { return nil }

func TestSuggestBookWeeklyLimit(t *testing.T) {
	ctx := context.Background()
	now := time.Date(2026, 12, 14, 12, 0, 0, 0, domain.SaoPaulo)
	svc := &BookService{
		Books:       fakeLimitBooks{},
		Suggestions: &fakeSuggestions{byID: map[string]*domain.Suggestion{}},
		Now:         func() time.Time { return now },
	}

	for i := 0; i < MaxSuggestionsPerWeek; i++ {
		title := fmt.Sprintf("Livro %d", i)
		if _, err := svc.SuggestBook(ctx, "u1", title, "Autor", "motivo"); err != nil {
			t.Fatalf("suggestion %d within the limit should succeed, got %v", i+1, err)
		}
	}
	if _, err := svc.SuggestBook(ctx, "u1", "Livro extra", "Autor", "motivo"); !errors.Is(err, domain.ErrSuggestionLimit) {
		t.Fatalf("suggestion over the limit should fail with ErrSuggestionLimit, got %v", err)
	}
	// Another user is unaffected.
	if _, err := svc.SuggestBook(ctx, "u2", "Livro do outro", "Autor", "motivo"); err != nil {
		t.Fatalf("other user suggestion should succeed, got %v", err)
	}
	// Next week the same user can suggest again.
	now = now.AddDate(0, 0, 7)
	if _, err := svc.SuggestBook(ctx, "u1", "Livro da semana que vem", "Autor", "motivo"); err != nil {
		t.Fatalf("suggestion in a new week should succeed, got %v", err)
	}
}

func TestCreatePostDailyLimit(t *testing.T) {
	ctx := context.Background()
	now := time.Date(2026, 12, 14, 12, 0, 0, 0, domain.SaoPaulo)
	rating := 5
	svc := &PostService{
		Posts: &fakeInteractionPosts{
			posts:    map[string]*domain.Post{},
			likes:    map[string]map[string]bool{},
			comments: map[string]int{},
		},
		Books:      fakeLimitBooks{},
		Activities: fakeActivities{},
		Now:        func() time.Time { return now },
	}
	in := CreatePostInput{BookID: "b1", Type: domain.PostTypeReview, Text: "muito bom", Rating: &rating}

	for i := 0; i < MaxPostsPerDay; i++ {
		p, err := svc.CreatePost(ctx, "u1", in)
		if err != nil {
			t.Fatalf("post %d within the limit should succeed, got %v", i+1, err)
		}
		// The fake does not assign ids; give each post one so the
		// count sees every stored post.
		p.ID = fmt.Sprintf("p%d", i)
		delete(svc.Posts.(*fakeInteractionPosts).posts, "")
		svc.Posts.(*fakeInteractionPosts).posts[p.ID] = p
	}
	if _, err := svc.CreatePost(ctx, "u1", in); !errors.Is(err, domain.ErrPostLimit) {
		t.Fatalf("post over the limit should fail with ErrPostLimit, got %v", err)
	}
	// Another user is unaffected.
	if _, err := svc.CreatePost(ctx, "u2", in); err != nil {
		t.Fatalf("other user post should succeed, got %v", err)
	}
	// Next local day the same user can post again.
	now = now.AddDate(0, 0, 1)
	if _, err := svc.CreatePost(ctx, "u1", in); err != nil {
		t.Fatalf("post on a new day should succeed, got %v", err)
	}
}
