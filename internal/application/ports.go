package application

import (
	"context"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// Repositories are the ports the use cases depend on. Infrastructure
// provides the Postgres implementations.

type UserRepository interface {
	Create(ctx context.Context, u *domain.User) error
	Update(ctx context.Context, u *domain.User) error
	Delete(ctx context.Context, id string) error
	FindByID(ctx context.Context, id string) (*domain.User, error)
	FindByEmail(ctx context.Context, email string) (*domain.User, error)
}

type InviteRepository interface {
	FindByCode(ctx context.Context, code string) (*domain.InviteCode, error)
	// Consume marks the code as used by userID. It must fail with
	// domain.ErrInviteAlreadyUsed if the code was already consumed, even
	// under concurrent use (conditional update).
	Consume(ctx context.Context, code, userID string) error
	Create(ctx context.Context, code *domain.InviteCode) error
}

type BookRepository interface {
	FindByID(ctx context.Context, id string) (*domain.Book, error)
	FindByTitleAuthor(ctx context.Context, title, author string) (*domain.Book, error)
	Create(ctx context.Context, b *domain.Book) error
}

type SuggestionRepository interface {
	Create(ctx context.Context, s *domain.Suggestion) error
	FindByID(ctx context.Context, id string) (*domain.Suggestion, error)
	// ListByWeek returns the week's suggestions ordered by vote count desc.
	ListByWeek(ctx context.Context, week domain.Week) ([]*domain.Suggestion, error)
}

type VoteRepository interface {
	Create(ctx context.Context, v *domain.Vote) error
	HasVoted(ctx context.Context, userID string, week domain.Week) (bool, error)
	CountBySuggestion(ctx context.Context, suggestionID string) (int, error)
}

type PostRepository interface {
	Create(ctx context.Context, p *domain.Post) error
	ListFeed(ctx context.Context, postType domain.PostType, limit, offset int) ([]*domain.Post, error)
	ListByUser(ctx context.Context, userID string, postType domain.PostType, limit, offset int) ([]*domain.Post, error)
	CountBooksRead(ctx context.Context, userID string) (int, error)
}

type ActivityRepository interface {
	Record(ctx context.Context, userID string, date time.Time, activity domain.ActivityType) error
	ActiveDates(ctx context.Context, userID string) ([]time.Time, error)
}

// PasswordHasher abstracts bcrypt so the use cases stay testable.
type PasswordHasher interface {
	Hash(password string) (string, error)
	Compare(hash, password string) error
}

// TokenIssuer abstracts JWT handling.
type TokenIssuer interface {
	Issue(userID string) (string, error)
	Parse(token string) (string, error)
}
