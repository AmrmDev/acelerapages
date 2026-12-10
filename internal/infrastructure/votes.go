package infrastructure

import (
	"context"

	"github.com/uptrace/bun"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresVotes implements application.VoteRepository with Bun.
type PostgresVotes struct {
	DB *bun.DB
}

func (r *PostgresVotes) Create(ctx context.Context, v *domain.Vote) error {
	v.ID = newUUID()
	_, err := r.DB.NewInsert().Model(&voteRow{
		ID:           v.ID,
		UserID:       v.UserID,
		SuggestionID: v.SuggestionID,
		Week:         string(v.Week),
		CreatedAt:    v.CreatedAt,
	}).Exec(ctx)
	if err != nil {
		if isUniqueViolation(err) {
			return domain.ErrAlreadyVoted
		}
		return err
	}
	return nil
}

func (r *PostgresVotes) HasVoted(ctx context.Context, userID string, week domain.Week) (bool, error) {
	return r.DB.NewSelect().Model((*voteRow)(nil)).
		Where("user_id = ? AND week = ?", userID, string(week)).
		Exists(ctx)
}

func (r *PostgresVotes) CountBySuggestion(ctx context.Context, suggestionID string) (int, error) {
	n, err := r.DB.NewSelect().Model((*voteRow)(nil)).
		Where("suggestion_id = ?", suggestionID).
		Count(ctx)
	return int(n), err
}
