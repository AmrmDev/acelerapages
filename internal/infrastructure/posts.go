package infrastructure

import (
	"context"
	"database/sql"
	"errors"
	"time"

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

func (r *PostgresPosts) FindByID(ctx context.Context, id string) (*domain.Post, error) {
	row := postRow{}
	err := r.DB.NewSelect().Model(&row).Relation("User").Relation("Book").
		Where("post.id = ?", id).Scan(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrPostNotFound
	}
	if err != nil {
		return nil, err
	}
	return row.toDomain(), nil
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

func (r *PostgresPosts) CountByUserBetween(ctx context.Context, userID string, from, to time.Time) (int, error) {
	n, err := r.DB.NewSelect().Model((*postRow)(nil)).
		Where("user_id = ? AND created_at >= ? AND created_at < ?", userID, from, to).
		Count(ctx)
	return int(n), err
}

func (r *PostgresPosts) CountBooksRead(ctx context.Context, userID string) (int, error) {
	var n int
	err := r.DB.NewSelect().Model((*postRow)(nil)).
		ColumnExpr("COUNT(DISTINCT book_id)").
		Where("user_id = ? AND type = 'review'", userID).
		Scan(ctx, &n)
	return n, err
}

// countByPost counts rows per post id in one query. table is always one
// of the two interaction tables below, never user input.
func (r *PostgresPosts) countByPost(ctx context.Context, table string, postIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(postIDs) == 0 {
		return out, nil
	}
	var rows []struct {
		PostID string `bun:"post_id"`
		N      int    `bun:"n"`
	}
	err := r.DB.NewSelect().Table(table).
		ColumnExpr("post_id, COUNT(*) AS n").
		Where("post_id IN (?)", bun.In(postIDs)).
		Group("post_id").
		Scan(ctx, &rows)
	if err != nil {
		return nil, err
	}
	for _, row := range rows {
		out[row.PostID] = row.N
	}
	return out, nil
}

func (r *PostgresPosts) LikeCounts(ctx context.Context, postIDs []string) (map[string]int, error) {
	return r.countByPost(ctx, "post_likes", postIDs)
}

func (r *PostgresPosts) CommentCounts(ctx context.Context, postIDs []string) (map[string]int, error) {
	return r.countByPost(ctx, "post_comments", postIDs)
}

func (r *PostgresPosts) LikedBy(ctx context.Context, userID string, postIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if userID == "" || len(postIDs) == 0 {
		return out, nil
	}
	var ids []string
	err := r.DB.NewSelect().Model((*postLikeRow)(nil)).
		Column("post_id").
		Where("user_id = ? AND post_id IN (?)", userID, bun.In(postIDs)).
		Scan(ctx, &ids)
	if err != nil {
		return nil, err
	}
	for _, id := range ids {
		out[id] = true
	}
	return out, nil
}
