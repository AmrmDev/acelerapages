package infrastructure

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresBooks implements application.BookRepository.
type PostgresBooks struct {
	Pool *pgxpool.Pool
}

func scanBook(row pgx.Row) (*domain.Book, error) {
	var b domain.Book
	err := row.Scan(&b.ID, &b.Title, &b.Author, &b.CoverURL, &b.Synopsis, &b.PDFURL, &b.Source, &b.CreatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrBookNotFound
		}
		return nil, err
	}
	return &b, nil
}

const bookColumns = `id, title, author, cover_url, synopsis, pdf_url, source, created_at`

func (r *PostgresBooks) FindByID(ctx context.Context, id string) (*domain.Book, error) {
	return scanBook(r.Pool.QueryRow(ctx,
		`SELECT `+bookColumns+` FROM books WHERE id=$1`, id))
}

func (r *PostgresBooks) FindByTitleAuthor(ctx context.Context, title, author string) (*domain.Book, error) {
	return scanBook(r.Pool.QueryRow(ctx,
		`SELECT `+bookColumns+` FROM books WHERE title=$1 AND author=$2`, title, author))
}

func (r *PostgresBooks) Create(ctx context.Context, b *domain.Book) error {
	b.ID = newUUID()
	_, err := r.Pool.Exec(ctx, `
		INSERT INTO books (`+bookColumns+`)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		b.ID, b.Title, b.Author, b.CoverURL, b.Synopsis, b.PDFURL, b.Source, b.CreatedAt)
	return err
}
