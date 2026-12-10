package infrastructure

import (
	"context"

	"github.com/uptrace/bun"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresPosts implements application.PostRepository with Bun.
type PostgresPosts struct {
	DB *bun.DB
}

func (r *PostgresPosts) Create(ctx context.Context, p *domain.Post) error {
	p.ID = newUUID()
	_, err := r.DB.NewInsert().Model(postRowFromDomain(p)).Exec(ctx)
	return err
}

func (r *PostgresPosts) ListFeed(ctx context.Context, postType domain.PostType, limit, offset int) ([]*domain.Post, error) {
	return r.list(ctx, "", postType, limit, offset)
}

func (r *PostgresPosts) ListByUser(ctx context.Context, userID string, postType domain.PostType, limit, offset int) ([]*domain.Post, error) {
	return r.list(ctx, userID, postType, limit, offset)
}

func (r *PostgresPosts) list(ctx context.Context, userID string, postType domain.PostType, limit, offset int) ([]*domain.Post, error) {
	rows := []postRow{}
	q := r.DB.NewSelect().Model(&rows).Relation("User").Relation("Book")
	if userID != "" {
		q = q.Where("post.user_id = ?", userID)
	}
	if postType != "" {
		q = q.Where("post.type = ?", string(postType))
	}
	if err := q.OrderExpr("post.created_at DESC").Limit(int64(limit)).Offset(int64(offset)).Scan(ctx); err != nil {
		return nil, err
	}
	out := make([]*domain.Post, 0, len(rows))
	for i := range rows {
		out = append(out, rows[i].toDomain())
	}
	return out, nil
}

func (r *PostgresPosts) CountBooksRead(ctx context.Context, userID string) (int, error) {
	var n int
	err := r.DB.NewSelect().Model((*postRow)(nil)).
		ColumnExpr("COUNT(DISTINCT book_id)").
		Where("user_id = ? AND type = 'review'", userID).
		Scan(ctx, &n)
	return n, err
}
