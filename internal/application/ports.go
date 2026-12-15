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
	// Update writes the profile fields only. It never writes Role:
	// promotion goes through PromoteToAdmin so a profile update can
	// never change privileges by accident (issue #36).
	Update(ctx context.Context, u *domain.User) error
	// PromoteToAdmin sets the user's role to admin. It is the only
	// write path for Role after Create.
	PromoteToAdmin(ctx context.Context, id string) error
	Delete(ctx context.Context, id string) error
	FindByID(ctx context.Context, id string) (*domain.User, error)
	FindByDiscordID(ctx context.Context, discordID string) (*domain.User, error)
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
	// CountByUserWeek counts how many books the user suggested in a
	// week, for the per-user suggestion limit (issue #38).
	CountByUserWeek(ctx context.Context, userID string, week domain.Week) (int, error)
}

type VoteRepository interface {
	Create(ctx context.Context, v *domain.Vote) error
	HasVoted(ctx context.Context, userID string, week domain.Week) (bool, error)
	CountBySuggestion(ctx context.Context, suggestionID string) (int, error)
}

type PostRepository interface {
	Create(ctx context.Context, p *domain.Post) error
	FindByID(ctx context.Context, id string) (*domain.Post, error)
	ListFeed(ctx context.Context, postType domain.PostType, limit, offset int) ([]*domain.Post, error)
	ListByUser(ctx context.Context, userID string, postType domain.PostType, limit, offset int) ([]*domain.Post, error)
	CountBooksRead(ctx context.Context, userID string) (int, error)
	// CountByUserBetween counts the user's posts created in
	// [from, to), for the per-user daily post limit (issue #38).
	CountByUserBetween(ctx context.Context, userID string, from, to time.Time) (int, error)
	// LikeCounts returns the total likes per post id.
	LikeCounts(ctx context.Context, postIDs []string) (map[string]int, error)
	// CommentCounts returns the total comments per post id.
	CommentCounts(ctx context.Context, postIDs []string) (map[string]int, error)
	// LikedBy returns, for each post id, whether userID liked it.
	LikedBy(ctx context.Context, userID string, postIDs []string) (map[string]bool, error)
}

// CommentRepository stores the flat (one-level) replies to a post.
type CommentRepository interface {
	Create(ctx context.Context, c *domain.PostComment) error
	// ListByPost returns the post's comments oldest first.
	ListByPost(ctx context.Context, postID string) ([]*domain.PostComment, error)
	FindByID(ctx context.Context, id string) (*domain.PostComment, error)
	Delete(ctx context.Context, id string) error
}

// PostLikeRepository stores one like per (post, user) pair.
type PostLikeRepository interface {
	// Like records a like. Liking twice is a no-op, not an error.
	Like(ctx context.Context, postID, userID string) error
	// Unlike removes a like. Unliking without a like is a no-op.
	Unlike(ctx context.Context, postID, userID string) error
}

type ActivityRepository interface {
	Record(ctx context.Context, userID string, date time.Time, activity domain.ActivityType) error
	ActiveDates(ctx context.Context, userID string) ([]time.Time, error)
}

// DiscordClient abstracts the Discord OAuth2 API so the login flow stays
// testable with a fake. AuthorizeURL builds the URL the browser is
// redirected to; ExchangeCode swaps the authorization code for an access
// token; GetUser returns the Discord profile; GetGuilds returns the ids
// of the guilds the user belongs to.
type DiscordClient interface {
	AuthorizeURL(state, codeChallenge string) string
	ExchangeCode(ctx context.Context, code, codeVerifier string) (string, error)
	GetUser(ctx context.Context, accessToken string) (*domain.DiscordUser, error)
	GetGuilds(ctx context.Context, accessToken string) ([]string, error)
}

// TokenIssuer abstracts JWT handling.
type TokenIssuer interface {
	Issue(userID string) (string, error)
	Parse(token string) (string, error)
}
