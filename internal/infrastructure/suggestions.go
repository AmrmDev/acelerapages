package infrastructure

import (
	"context"
	"database/sql"
	"errors"

	"github.com/uptrace/bun"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresSuggestions implements application.SuggestionRepository with Bun.
type PostgresSuggestions struct {
	DB *bun.DB
}

// suggestionVotes joins each suggestion with its vote count in a single
// query, so ListByWeek stays one round trip.
const suggestionVotes = `LEFT JOIN (
	SELECT suggestion_id, COUNT(*) AS cnt FROM votes GROUP BY suggestion_id
) AS v ON v.suggestion_id = suggestion.id`

const suggestionColumns = `suggestion.*, COALESCE(v.cnt, 0) AS vote_count`

func (r *PostgresSuggestions) Create(ctx context.Context, s *domain.Suggestion) error {
	s.ID = newUUID()
	_, err := r.DB.NewInsert().Model(&suggestionRow{
		ID:          s.ID,
		BookID:      s.BookID,
		SuggestedBy: s.SuggestedBy,
		Week:        string(s.Week),
		Reason:      s.Reason,
		CreatedAt:   s.CreatedAt,
	}).Exec(ctx)
	if err != nil {
		if isUniqueViolation(err) {
			return domain.ErrValidation // same book already suggested this week
		}
		return err
	}
	return nil
}

func (r *PostgresSuggestions) FindByID(ctx context.Context, id string) (*domain.Suggestion, error) {
	row := new(suggestionRow)
	err := r.DB.NewSelect().Model(row).
		ColumnExpr(suggestionColumns).
		Relation("Book").
		Join(suggestionVotes).
		Where("suggestion.id = ?", id).
		Scan(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrSuggestionNotFound
	}
	if err != nil {
		return nil, err
	}
	return row.toDomain(), nil
}

func (r *PostgresSuggestions) CountByUserWeek(ctx context.Context, userID string, week domain.Week) (int, error) {
	n, err := r.DB.NewSelect().Model((*suggestionRow)(nil)).
		Where("suggested_by = ? AND week = ?", userID, string(week)).
		Count(ctx)
	return int(n), err
}

func (r *PostgresSuggestions) ListByWeek(ctx context.Context, week domain.Week) ([]*domain.Suggestion, error) {
	rows := []suggestionRow{}
	err := r.DB.NewSelect().Model(&rows).
		ColumnExpr(suggestionColumns).
		Relation("Book").
		Join(suggestionVotes).
		Where("suggestion.week = ?", string(week)).
		OrderExpr("vote_count DESC, suggestion.created_at ASC").
		Scan(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]*domain.Suggestion, 0, len(rows))
	for i := range rows {
		out = append(out, rows[i].toDomain())
	}
	return out, nil
}
