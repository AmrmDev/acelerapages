package application

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// In-memory fakes for the BookService vote flow.

type fakeSuggestions struct {
	byID map[string]*domain.Suggestion
}

func (f *fakeSuggestions) Create(_ context.Context, s *domain.Suggestion) error {
	f.byID[s.ID] = s
	return nil
}

func (f *fakeSuggestions) FindByID(_ context.Context, id string) (*domain.Suggestion, error) {
	s, ok := f.byID[id]
	if !ok {
		return nil, errors.New("not found")
	}
	return s, nil
}

func (f *fakeSuggestions) ListByWeek(_ context.Context, _ domain.Week) ([]*domain.Suggestion, error) {
	return nil, nil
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
