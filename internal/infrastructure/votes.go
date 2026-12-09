package infrastructure

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresVotes implements application.VoteRepository.
type PostgresVotes struct {
	Pool *pgxpool.Pool
}

func (r *PostgresVotes) Create(ctx context.Context, v *domain.Vote) error {
	v.ID = newUUID()
	_, err := r.Pool.Exec(ctx, `
		INSERT INTO votes (id, user_id, suggestion_id, week, created_at)
		VALUES ($1, $2, $3, $4, $5)`,
		v.ID, v.UserID, v.SuggestionID, string(v.Week), v.CreatedAt)
	if err != nil {
		if isUniqueViolation(err) {
			return domain.ErrAlreadyVoted
		}
		return err
	}
	return nil
}

func (r *PostgresVotes) HasVoted(ctx context.Context, userID string, week domain.Week) (bool, error) {
	var exists bool
	err := r.Pool.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM votes WHERE user_id=$1 AND week=$2)`,
		userID, string(week)).Scan(&exists)
	return exists, err
}

func (r *PostgresVotes) CountBySuggestion(ctx context.Context, suggestionID string) (int, error) {
	var n int
	err := r.Pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM votes WHERE suggestion_id=$1`, suggestionID).Scan(&n)
	return n, err
}
