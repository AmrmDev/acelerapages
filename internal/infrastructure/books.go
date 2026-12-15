package infrastructure

import (
	"context"
	"database/sql"
	"errors"

	"github.com/uptrace/bun"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresBooks implements application.BookRepository with Bun.
type PostgresBooks struct {
	DB *bun.DB
}

func (r *PostgresBooks) FindByID(ctx context.Context, id string) (*domain.Book, error) {
	return r.find(ctx, "id = ?", id)
}

func (r *PostgresBooks) FindByTitleAuthor(ctx context.Context, title, author string) (*domain.Book, error) {
	return r.find(ctx, "lower(title) = lower(?) AND lower(author) = lower(?)", title, author)
}

func (r *PostgresBooks) Create(ctx context.Context, b *domain.Book) error {
	b.ID = newUUID()
	_, err := r.DB.NewInsert().Model(bookRowFromDomain(b)).Exec(ctx)
	if isUniqueViolation(err) {
		return domain.ErrBookExists
	}
	return err
}

func (r *PostgresBooks) find(ctx context.Context, where string, args ...any) (*domain.Book, error) {
	row := new(bookRow)
	err := r.DB.NewSelect().Model(row).Where(where, args...).Scan(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrBookNotFound
	}
	if err != nil {
		return nil, err
	}
	return row.toDomain(), nil
}
