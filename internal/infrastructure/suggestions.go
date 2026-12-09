package infrastructure

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresSuggestions implements application.SuggestionRepository.
type PostgresSuggestions struct {
	Pool *pgxpool.Pool
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

func scanSuggestion(row pgx.Row) (*domain.Suggestion, error) {
	var s domain.Suggestion
	var book domain.Book
	var week string
	err := row.Scan(
		&s.ID, &s.BookID, &s.SuggestedBy, &week, &s.Reason, &s.VoteCount, &s.CreatedAt,
		&book.ID, &book.Title, &book.Author, &book.CoverURL, &book.Synopsis, &book.PDFURL, &book.Source, &book.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrSuggestionNotFound
		}
		return nil, err
	}
	s.Week = domain.Week(week)
	s.Book = &book
	return &s, nil
}

const suggestionSelect = `
	SELECT s.id, s.book_id, s.suggested_by, s.week, s.reason,
		COALESCE(v.cnt, 0) AS vote_count, s.created_at,
		b.id, b.title, b.author, b.cover_url, b.synopsis, b.pdf_url, b.source, b.created_at
	FROM suggestions s
	JOIN books b ON b.id = s.book_id
	LEFT JOIN (SELECT suggestion_id, COUNT(*) AS cnt FROM votes GROUP BY suggestion_id) v
		ON v.suggestion_id = s.id`

func (r *PostgresSuggestions) Create(ctx context.Context, s *domain.Suggestion) error {
	s.ID = newUUID()
	_, err := r.Pool.Exec(ctx, `
		INSERT INTO suggestions (id, book_id, suggested_by, week, reason, created_at)
		VALUES ($1, $2, $3, $4, $5, $6)`,
		s.ID, s.BookID, s.SuggestedBy, string(s.Week), s.Reason, s.CreatedAt)
	if err != nil {
		if isUniqueViolation(err) {
			return domain.ErrValidation // same book already suggested this week
		}
		return err
	}
	return nil
}

func (r *PostgresSuggestions) FindByID(ctx context.Context, id string) (*domain.Suggestion, error) {
	return scanSuggestion(r.Pool.QueryRow(ctx, suggestionSelect+` WHERE s.id=$1`, id))
}

func (r *PostgresSuggestions) ListByWeek(ctx context.Context, week domain.Week) ([]*domain.Suggestion, error) {
	rows, err := r.Pool.Query(ctx, suggestionSelect+`
		WHERE s.week=$1 ORDER BY vote_count DESC, s.created_at ASC`, string(week))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []*domain.Suggestion{}
	for rows.Next() {
		s, err := scanSuggestion(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, s)
	}
	return out, rows.Err()
}
