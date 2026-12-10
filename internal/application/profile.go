package application

import (
	"context"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// ProfileService reads and updates user profiles.
type ProfileService struct {
	Users      UserRepository
	Posts      PostRepository
	Activities ActivityRepository
	Now        func() time.Time
}

func (s *ProfileService) now() time.Time {
	if s.Now != nil {
		return s.Now()
	}
	return time.Now().UTC()
}

// GetProfile returns the public profile with streak and reading stats.
func (s *ProfileService) GetProfile(ctx context.Context, userID string) (*domain.Profile, error) {
	user, err := s.Users.FindByID(ctx, userID)
	if err != nil {
		return nil, domain.ErrUserNotFound
	}
	days, err := s.Activities.ActiveDates(ctx, userID)
	if err != nil {
		return nil, err
	}
	booksRead, err := s.Posts.CountBooksRead(ctx, userID)
	if err != nil {
		return nil, err
	}
	reviews, err := s.Posts.ListByUser(ctx, userID, domain.PostTypeReview, 10, 0)
	if err != nil {
		return nil, err
	}
	return &domain.Profile{
		User:          user,
		CurrentStreak: domain.CurrentStreak(days, s.now()),
		LongestStreak: domain.LongestStreak(days),
		BooksRead:     booksRead,
		Reviews:       reviews,
	}, nil
}

// UpdateProfileInput carries the editable profile fields. Pointer fields
// mean "change only if non-nil".
type UpdateProfileInput struct {
	Bio                    *string
	PhotoURL               *string
	Instagram              *string
	Linkedin               *string
	Github                 *string
	CurrentlyReadingBookID *string
}

// UpdateProfile applies the requested profile changes.
func (s *ProfileService) UpdateProfile(ctx context.Context, userID string, in UpdateProfileInput) (*domain.User, error) {
	user, err := s.Users.FindByID(ctx, userID)
	if err != nil {
		return nil, domain.ErrUserNotFound
	}
	if in.Bio != nil {
		user.Bio = *in.Bio
	}
	if in.PhotoURL != nil {
		user.PhotoURL = *in.PhotoURL
	}
	if in.Instagram != nil {
		user.Instagram = *in.Instagram
	}
	if in.Linkedin != nil {
		user.Linkedin = *in.Linkedin
	}
	if in.Github != nil {
		user.Github = *in.Github
	}
	if in.CurrentlyReadingBookID != nil {
		user.CurrentlyReadingBookID = in.CurrentlyReadingBookID
	}
	user.UpdatedAt = s.now()
	if err := user.Validate(); err != nil {
		return nil, err
	}
	if err := s.Users.Update(ctx, user); err != nil {
		return nil, err
	}
	return user, nil
}
