package infrastructure

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresInvites implements application.InviteRepository.
type PostgresInvites struct {
	Pool *pgxpool.Pool
}

func (r *PostgresInvites) FindByCode(ctx context.Context, code string) (*domain.InviteCode, error) {
	var c domain.InviteCode
	err := r.Pool.QueryRow(ctx, `
		SELECT code, created_by, used_by, used_at, expires_at, created_at
		FROM invite_codes WHERE code=$1`, code).Scan(
		&c.Code, &c.CreatedBy, &c.UsedBy, &c.UsedAt, &c.ExpiresAt, &c.CreatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrInvalidInvite
		}
		return nil, err
	}
	return &c, nil
}

// Consume marks the code as used. The conditional update makes it safe
// under concurrent registration attempts: only one wins.
func (r *PostgresInvites) Consume(ctx context.Context, code, userID string) error {
	cmd, err := r.Pool.Exec(ctx, `
		UPDATE invite_codes SET used_by=$2, used_at=$3
		WHERE code=$1 AND used_by IS NULL`,
		code, userID, time.Now().UTC())
	if err != nil {
		return err
	}
	if cmd.RowsAffected() == 0 {
		return domain.ErrInviteAlreadyUsed
	}
	return nil
}

func (r *PostgresInvites) Create(ctx context.Context, code *domain.InviteCode) error {
	_, err := r.Pool.Exec(ctx, `
		INSERT INTO invite_codes (code, created_by, expires_at, created_at)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (code) DO NOTHING`,
		code.Code, code.CreatedBy, code.ExpiresAt, code.CreatedAt)
	return err
}
