package application

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// MaxSuggestionsPerWeek caps how many books one member can suggest
// per week, so nobody floods the ballot (issue #38).
const MaxSuggestionsPerWeek = 3

// BookService handles suggestions, votes and the book of the week.
type BookService struct {
	Books       BookRepository
	Suggestions SuggestionRepository
	Votes       VoteRepository
	Activities  ActivityRepository
	Now         func() time.Time
}

func (s *BookService) now() time.Time {
	if s.Now != nil {
		return s.Now()
	}
	return time.Now().UTC()
}

// SuggestBook registers a book (creating it if unknown) and suggests it for
// the current week.
func (s *BookService) SuggestBook(ctx context.Context, userID, title, author, reason string) (*domain.Suggestion, error) {
	title, author, reason = strings.TrimSpace(title), strings.TrimSpace(author), strings.TrimSpace(reason)
	if title == "" || author == "" || reason == "" {
		return nil, domain.ErrValidation
	}
	week := domain.WeekOf(s.now())
	count, err := s.Suggestions.CountByUserWeek(ctx, userID, week)
	if err != nil {
		return nil, err
	}
	if count >= MaxSuggestionsPerWeek {
		return nil, domain.ErrSuggestionLimit
	}
	book, err := findOrCreateBook(ctx, s.Books, title, author, s.now())
	if err != nil {
		return nil, err
	}
	suggestion := &domain.Suggestion{
		BookID:      book.ID,
		Book:        book,
		SuggestedBy: userID,
		Week:        week,
		Reason:      reason,
		CreatedAt:   s.now(),
	}
	if err := suggestion.Validate(); err != nil {
		return nil, err
	}
	if err := s.Suggestions.Create(ctx, suggestion); err != nil {
		return nil, err
	}
	return suggestion, nil
}

// findOrCreateBook returns the book with this title and author, creating it
// if unknown. When a concurrent request creates the same book between the
// lookup and the insert, the unique constraint rejects ours and the book the
// other request created is reused (issue #37).
func findOrCreateBook(ctx context.Context, books BookRepository, title, author string, now time.Time) (*domain.Book, error) {
	book, err := books.FindByTitleAuthor(ctx, title, author)
	if err == nil {
		return book, nil
	}
	if !errors.Is(err, domain.ErrBookNotFound) {
		return nil, err
	}
	book = &domain.Book{Title: title, Author: author, CreatedAt: now}
	if err := book.Validate(); err != nil {
		return nil, err
	}
	err = books.Create(ctx, book)
	if errors.Is(err, domain.ErrBookExists) {
		return books.FindByTitleAuthor(ctx, title, author)
	}
	if err != nil {
		return nil, err
	}
	return book, nil
}

// ListSuggestions returns the suggestions for a week, most voted first.
// An empty week returns the current week.
func (s *BookService) ListSuggestions(ctx context.Context, week domain.Week) ([]*domain.Suggestion, error) {
	if week == "" {
		week = domain.CurrentWeek()
	}
	return s.Suggestions.ListByWeek(ctx, week)
}

// Vote records one vote for a suggestion. One vote per user per week:
// the check runs in code and the database unique constraint backs it up.
func (s *BookService) Vote(ctx context.Context, userID, suggestionID string) (*domain.Vote, error) {
	suggestion, err := s.Suggestions.FindByID(ctx, suggestionID)
	if err != nil {
		return nil, err
	}
	week := domain.CurrentWeek()
	// A past-week suggestion can never win the book of the week, so
	// voting on it would burn the user's single weekly vote for
	// nothing. Reject before the HasVoted check so the vote is not
	// consumed.
	if suggestion.Week != week {
		return nil, domain.ErrSuggestionNotCurrentWeek
	}
	if voted, err := s.Votes.HasVoted(ctx, userID, week); err != nil {
		return nil, err
	} else if voted {
		return nil, domain.ErrAlreadyVoted
	}
	vote := &domain.Vote{
		UserID:       userID,
		SuggestionID: suggestion.ID,
		Week:         week,
		CreatedAt:    s.now(),
	}
	if err := s.Votes.Create(ctx, vote); err != nil {
		return nil, err
	}
	// Voting counts as reading activity for the day.
	_ = s.Activities.Record(ctx, userID, s.now(), domain.ActivityVote)
	return vote, nil
}

// BookOfTheWeekResult is the outcome of the weekly vote.
type BookOfTheWeekResult struct {
	Suggestion *domain.Suggestion
	Votes      int
	Week       domain.Week
}

// BookOfTheWeek returns the most voted suggestion of the current week.
// When nobody voted yet, Suggestion is nil (empty state).
func (s *BookService) BookOfTheWeek(ctx context.Context) (*BookOfTheWeekResult, error) {
	week := domain.CurrentWeek()
	suggestions, err := s.Suggestions.ListByWeek(ctx, week)
	if err != nil {
		return nil, err
	}
	result := &BookOfTheWeekResult{Week: week}
	if len(suggestions) == 0 || suggestions[0].VoteCount == 0 {
		return result, nil
	}
	result.Suggestion = suggestions[0]
	result.Votes = suggestions[0].VoteCount
	return result, nil
}
