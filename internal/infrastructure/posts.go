package infrastructure

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresPosts implements application.PostRepository.
type PostgresPosts struct {
	Pool *pgxpool.Pool
}

func scanPost(row interface {
	Scan(dest ...any) error
}) (*domain.Post, error) {
	var p domain.Post
	var rating, page *int
	var postType string
	err := row.Scan(
		&p.ID, &p.UserID, &p.BookID, &postType, &p.Text, &rating, &page, &p.Chapter, &p.CreatedAt,
		&p.UserName, &p.BookTitle, &p.BookAuthor,
	)
	if err != nil {
		return nil, err
	}
	p.Type = domain.PostType(postType)
	p.Rating = rating
	p.Page = page
	return &p, nil
}

const postSelect = `
	SELECT p.id, p.user_id, p.book_id, p.type, p.text, p.rating, p.page, p.chapter, p.created_at,
		u.name, b.title, b.author
	FROM posts p
	JOIN users u ON u.id = p.user_id
	JOIN books b ON b.id = p.book_id`

func (r *PostgresPosts) Create(ctx context.Context, p *domain.Post) error {
	p.ID = newUUID()
	_, err := r.Pool.Exec(ctx, `
		INSERT INTO posts (id, user_id, book_id, type, text, rating, page, chapter, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		p.ID, p.UserID, p.BookID, string(p.Type), p.Text, p.Rating, p.Page, p.Chapter, p.CreatedAt)
	return err
}

func (r *PostgresPosts) ListFeed(ctx context.Context, postType domain.PostType, limit, offset int) ([]*domain.Post, error) {
	var rows pgx.Rows
	var err error
	if postType == "" {
		rows, err = r.Pool.Query(ctx, postSelect+`
			ORDER BY p.created_at DESC LIMIT $1 OFFSET $2`, limit, offset)
	} else {
		rows, err = r.Pool.Query(ctx, postSelect+`
			WHERE p.type=$1 ORDER BY p.created_at DESC LIMIT $2 OFFSET $3`,
			string(postType), limit, offset)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return collectPosts(rows)
}

func collectPosts(rows pgx.Rows) ([]*domain.Post, error) {
	out := []*domain.Post{}
	for rows.Next() {
		p, err := scanPost(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func (r *PostgresPosts) ListByUser(ctx context.Context, userID string, postType domain.PostType, limit, offset int) ([]*domain.Post, error) {
	rows, err := r.Pool.Query(ctx, postSelect+`
		WHERE p.user_id=$1 AND p.type=$2
		ORDER BY p.created_at DESC LIMIT $3 OFFSET $4`,
		userID, string(postType), limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return collectPosts(rows)
}

func (r *PostgresPosts) CountBooksRead(ctx context.Context, userID string) (int, error) {
	var n int
	err := r.Pool.QueryRow(ctx, `
		SELECT COUNT(DISTINCT book_id) FROM posts
		WHERE user_id=$1 AND type='review'`, userID).Scan(&n)
	return n, err
}
