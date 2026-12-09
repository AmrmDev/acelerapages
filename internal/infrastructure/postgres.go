package infrastructure

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"
)

// NewPool opens a Postgres connection pool.
func NewPool(ctx context.Context, databaseURL string) (*pgxpool.Pool, error) {
	return pgxpool.New(ctx, databaseURL)
}
