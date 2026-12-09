package application

import (
	"context"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// StreakService computes streaks from reading activity.
type StreakService struct {
	Activities ActivityRepository
	Now        func() time.Time
}

func (s *StreakService) now() time.Time {
	if s.Now != nil {
		return s.Now()
	}
	return time.Now().UTC()
}

// GetStreak returns the current and longest streak for a user.
func (s *StreakService) GetStreak(ctx context.Context, userID string) (*domain.Streak, error) {
	days, err := s.Activities.ActiveDates(ctx, userID)
	if err != nil {
		return nil, err
	}
	return &domain.Streak{
		Current: domain.CurrentStreak(days, s.now()),
		Longest: domain.LongestStreak(days),
	}, nil
}
