package application

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// In-memory fakes for the BookService vote flow.

type fakeSuggestions struct {
	byID map[string]*domain.Suggestion
	seq  int
}

func (f *fakeSuggestions) Create(_ context.Context, s *domain.Suggestion) error {
	if s.ID == "" {
		f.seq++
		s.ID = fmt.Sprintf("fake-suggestion-%d", f.seq)
	}
	f.byID[s.ID] = s
	return nil
}

func (f *fakeSuggestions) FindByID(_ context.Context, id string) (*domain.Suggestion, error) {
	s, ok := f.byID[id]
	if !ok {
		return nil, domain.ErrSuggestionNotFound
	}
	return s, nil
}

func (f *fakeSuggestions) ListByWeek(_ context.Context, _ domain.Week) ([]*domain.Suggestion, error) {
	return nil, nil
}

func (f *fakeSuggestions) CountByUserWeek(_ context.Context, userID string, week domain.Week) (int, error) {
	n := 0
	for _, s := range f.byID {
		if s.SuggestedBy == userID && s.Week == week {
			n++
		}
	}
	return n, nil
}

type fakeVotes struct {
	votes []domain.Vote
}

func (f *fakeVotes) Create(_ context.Context, v *domain.Vote) error {
	if domain.HasVoted(f.votes, v.UserID, v.Week) {
		return domain.ErrAlreadyVoted
	}
	f.votes = append(f.votes, *v)
	return nil
}

func (f *fakeVotes) HasVoted(_ context.Context, userID string, week domain.Week) (bool, error) {
	return domain.HasVoted(f.votes, userID, week), nil
}

func (f *fakeVotes) CountBySuggestion(_ context.Context, _ string) (int, error) {
	return 0, nil
}

type fakeActivities struct{}

func (fakeActivities) Record(_ context.Context, _ string, _ time.Time, _ domain.ActivityType) error {
	return nil
}

func (fakeActivities) ActiveDates(_ context.Context, _ string) ([]time.Time, error) {
	return nil, nil
}

func TestVoteOnePerWeek(t *testing.T) {
	ctx := context.Background()
	svc := &BookService{
		Suggestions: &fakeSuggestions{byID: map[string]*domain.Suggestion{
			"s1": {ID: "s1", BookID: "b1", Week: domain.CurrentWeek()},
		}},
		Votes:      &fakeVotes{},
		Activities: fakeActivities{},
		Now:        func() time.Time { return time.Now().UTC() },
	}

	if _, err := svc.Vote(ctx, "u1", "s1"); err != nil {
		t.Fatalf("first vote should succeed, got %v", err)
	}
	if _, err := svc.Vote(ctx, "u1", "s1"); !errors.Is(err, domain.ErrAlreadyVoted) {
		t.Fatalf("second vote same week should fail with ErrAlreadyVoted, got %v", err)
	}
	// Another user can still vote.
	if _, err := svc.Vote(ctx, "u2", "s1"); err != nil {
		t.Fatalf("other user vote should succeed, got %v", err)
	}
	// Unknown suggestion fails.
	if _, err := svc.Vote(ctx, "u1", "nope"); !errors.Is(err, domain.ErrSuggestionNotFound) {
		t.Fatalf("unknown suggestion should fail with ErrSuggestionNotFound, got %v", err)
	}
}

func TestVoteRejectsPastWeekSuggestion(t *testing.T) {
	ctx := context.Background()
	lastWeek := domain.WeekOf(time.Now().AddDate(0, 0, -7))
	svc := &BookService{
		Suggestions: &fakeSuggestions{byID: map[string]*domain.Suggestion{
			"old": {ID: "old", BookID: "b1", Week: lastWeek},
			"s1":  {ID: "s1", BookID: "b1", Week: domain.CurrentWeek()},
		}},
		Votes:      &fakeVotes{},
		Activities: fakeActivities{},
		Now:        func() time.Time { return time.Now().UTC() },
	}

	// Voting on a past-week suggestion fails and must not consume the
	// week's vote.
	if _, err := svc.Vote(ctx, "u1", "old"); !errors.Is(err, domain.ErrSuggestionNotCurrentWeek) {
		t.Fatalf("vote on past-week suggestion should fail with ErrSuggestionNotCurrentWeek, got %v", err)
	}
	// The same user can still vote on a current-week suggestion.
	if _, err := svc.Vote(ctx, "u1", "s1"); err != nil {
		t.Fatalf("vote on current-week suggestion should succeed after rejected past-week vote, got %v", err)
	}
}

// racingBooks simulates a concurrent request that creates the same book
// between our lookup and our insert: the first lookup misses, Create hits
// the unique constraint, and the next lookup finds the other request's book.
type racingBooks struct {
	winner  *domain.Book
	created bool
}

func (f *racingBooks) FindByID(_ context.Context, _ string) (*domain.Book, error) {
	return nil, domain.ErrBookNotFound
}

func (f *racingBooks) FindByTitleAuthor(_ context.Context, _, _ string) (*domain.Book, error) {
	if f.created {
		return f.winner, nil
	}
	return nil, domain.ErrBookNotFound
}

func (f *racingBooks) Create(_ context.Context, _ *domain.Book) error {
	f.created = true
	return domain.ErrBookExists
}

func TestSuggestBookReusesBookCreatedConcurrently(t *testing.T) {
	books := &racingBooks{winner: &domain.Book{ID: "b1", Title: "Dom Casmurro", Author: "Machado de Assis"}}
	svc := &BookService{
		Books:       books,
		Suggestions: &fakeSuggestions{byID: map[string]*domain.Suggestion{}},
		Now:         func() time.Time { return time.Now().UTC() },
	}

	s, err := svc.SuggestBook(context.Background(), "u1", "Dom Casmurro", "Machado de Assis", "clássico")
	if err != nil {
		t.Fatalf("suggestion should reuse the book created concurrently, got %v", err)
	}
	if s.BookID != "b1" {
		t.Fatalf("suggestion book = %q, want b1", s.BookID)
	}
}

// brokenBooks fails every lookup with a database error and records whether
// Create was called.
type brokenBooks struct {
	err     error
	created bool
}

func (f *brokenBooks) FindByID(_ context.Context, _ string) (*domain.Book, error) {
	return nil, f.err
}

func (f *brokenBooks) FindByTitleAuthor(_ context.Context, _, _ string) (*domain.Book, error) {
	return nil, f.err
}

func (f *brokenBooks) Create(_ context.Context, _ *domain.Book) error {
	f.created = true
	return nil
}

func TestFindOrCreateBookReturnsLookupError(t *testing.T) {
	dbErr := errors.New("connection refused")
	books := &brokenBooks{err: dbErr}

	_, err := findOrCreateBook(context.Background(), books, "Dom Casmurro", "Machado de Assis", time.Now().UTC())
	if !errors.Is(err, dbErr) {
		t.Fatalf("err = %v, want the lookup error", err)
	}
	if books.created {
		t.Fatal("Create should not run when the lookup fails")
	}
}

func TestResolveBookReusesBookCreatedConcurrently(t *testing.T) {
	books := &racingBooks{winner: &domain.Book{ID: "b1", Title: "Dom Casmurro", Author: "Machado de Assis"}}
	svc := &PostService{Books: books, Now: func() time.Time { return time.Now().UTC() }}

	book, err := svc.resolveBook(context.Background(), CreatePostInput{Title: "Dom Casmurro", Author: "Machado de Assis"})
	if err != nil {
		t.Fatalf("post should reuse the book created concurrently, got %v", err)
	}
	if book.ID != "b1" {
		t.Fatalf("post book = %q, want b1", book.ID)
	}
}

// brokenSuggestions fails every lookup with a database error.
type brokenSuggestions struct {
	*fakeSuggestions
	err error
}

func (f *brokenSuggestions) FindByID(_ context.Context, _ string) (*domain.Suggestion, error) {
	return nil, f.err
}

func TestVoteReturnsLookupError(t *testing.T) {
	dbErr := errors.New("connection refused")
	svc := &BookService{Suggestions: &brokenSuggestions{err: dbErr}}

	if _, err := svc.Vote(context.Background(), "u1", "s1"); !errors.Is(err, dbErr) {
		t.Fatalf("err = %v, want the lookup error", err)
	}
}

func TestResolveBookByIDReturnsLookupError(t *testing.T) {
	dbErr := errors.New("connection refused")
	svc := &PostService{Books: &brokenBooks{err: dbErr}}

	if _, err := svc.resolveBook(context.Background(), CreatePostInput{BookID: "b1"}); !errors.Is(err, dbErr) {
		t.Fatalf("err = %v, want the lookup error", err)
	}
}
