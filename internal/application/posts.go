package application

import (
	"context"
	"strings"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// MaxPostsPerDay caps how many feed posts one member can create
// per local day, so nobody floods the feed (issue #38).
const MaxPostsPerDay = 5

// PostService creates posts and serves the feed. Creating a post also
// records a reading activity for the day, which feeds the streak.
// Comments and likes on posts live in post_interactions.go; the Users,
// Comments and Likes ports exist for them.
type PostService struct {
	Posts      PostRepository
	Books      BookRepository
	Activities ActivityRepository
	Users      UserRepository
	Comments   CommentRepository
	Likes      PostLikeRepository
	Now        func() time.Time
}

func (s *PostService) now() time.Time {
	if s.Now != nil {
		return s.Now()
	}
	return time.Now().UTC()
}

// CreatePostInput carries the client payload. Either BookID or Title+Author
// must be provided; a missing book is created on the fly.
type CreatePostInput struct {
	BookID  string
	Title   string
	Author  string
	Type    domain.PostType
	Text    string
	Rating  *int
	Page    *int
	Chapter string
}

// CreatePost validates, resolves the book, stores the post and records the
// day's reading activity.
func (s *PostService) CreatePost(ctx context.Context, userID string, in CreatePostInput) (*domain.Post, error) {
	dayStart := domain.LocalDay(s.now())
	count, err := s.Posts.CountByUserBetween(ctx, userID, dayStart, dayStart.AddDate(0, 0, 1))
	if err != nil {
		return nil, err
	}
	if count >= MaxPostsPerDay {
		return nil, domain.ErrPostLimit
	}
	book, err := s.resolveBook(ctx, in)
	if err != nil {
		return nil, err
	}
	post := &domain.Post{
		UserID:    userID,
		BookID:    book.ID,
		Type:      in.Type,
		Text:      strings.TrimSpace(in.Text),
		Rating:    in.Rating,
		Page:      in.Page,
		Chapter:   strings.TrimSpace(in.Chapter),
		CreatedAt: s.now(),
	}
	if err := post.Validate(); err != nil {
		return nil, err
	}
	if err := s.Posts.Create(ctx, post); err != nil {
		return nil, err
	}
	activity := domain.ActivityPost
	if in.Type == domain.PostTypeReading {
		activity = domain.ActivityReadingUpdate
	}
	// A failed activity record must not fail the post itself.
	_ = s.Activities.Record(ctx, userID, s.now(), activity)
	return post, nil
}

func (s *PostService) resolveBook(ctx context.Context, in CreatePostInput) (*domain.Book, error) {
	if strings.TrimSpace(in.BookID) != "" {
		book, err := s.Books.FindByID(ctx, in.BookID)
		if err != nil {
			return nil, err
		}
		return book, nil
	}
	title, author := strings.TrimSpace(in.Title), strings.TrimSpace(in.Author)
	if title == "" || author == "" {
		return nil, domain.ErrValidation
	}
	return findOrCreateBook(ctx, s.Books, title, author, s.now())
}

// ListFeed returns the community feed, newest first.
func (s *PostService) ListFeed(ctx context.Context, postType domain.PostType, limit, offset int) ([]*domain.Post, error) {
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}
	return s.Posts.ListFeed(ctx, postType, limit, offset)
}
