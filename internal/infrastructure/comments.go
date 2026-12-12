package infrastructure

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/uptrace/bun"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresComments implements application.CommentRepository with Bun.
type PostgresComments struct {
	DB *bun.DB
}

func (r *PostgresComments) Create(ctx context.Context, c *domain.PostComment) error {
	c.ID = newUUID()
	_, err := r.DB.NewInsert().Model(postCommentRowFromDomain(c)).Exec(ctx)
	return err
}

func (r *PostgresComments) ListByPost(ctx context.Context, postID string) ([]*domain.PostComment, error) {
	rows := []postCommentRow{}
	err := r.DB.NewSelect().Model(&rows).Relation("User").
		Where("comment.post_id = ?", postID).
		OrderExpr("comment.created_at ASC").
		Scan(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]*domain.PostComment, 0, len(rows))
	for i := range rows {
		out = append(out, rows[i].toDomain())
	}
	return out, nil
}

func (r *PostgresComments) FindByID(ctx context.Context, id string) (*domain.PostComment, error) {
	row := postCommentRow{}
	err := r.DB.NewSelect().Model(&row).Where("comment.id = ?", id).Scan(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrCommentNotFound
	}
	if err != nil {
		return nil, err
	}
	return row.toDomain(), nil
}

func (r *PostgresComments) Delete(ctx context.Context, id string) error {
	_, err := r.DB.NewDelete().Model((*postCommentRow)(nil)).Where("id = ?", id).Exec(ctx)
	return err
}

// PostgresPostLikes implements application.PostLikeRepository with Bun.
// One like per (post, user) pair: the primary key enforces it, and Like
// inserts with ON CONFLICT DO NOTHING so a second like is a no-op.
type PostgresPostLikes struct {
	DB *bun.DB
}

func (r *PostgresPostLikes) Like(ctx context.Context, postID, userID string) error {
	_, err := r.DB.NewInsert().Model(&postLikeRow{
		PostID:    postID,
		UserID:    userID,
		CreatedAt: time.Now().UTC(),
	}).On("CONFLICT (post_id, user_id) DO NOTHING").Exec(ctx)
	return err
}

func (r *PostgresPostLikes) Unlike(ctx context.Context, postID, userID string) error {
	_, err := r.DB.NewDelete().Model((*postLikeRow)(nil)).
		Where("post_id = ? AND user_id = ?", postID, userID).
		Exec(ctx)
	return err
}
