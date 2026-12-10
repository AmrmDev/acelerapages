// Command migrate applies the SQL files in migrations/ in order, once each.
//
// Usage:
//
//	DATABASE_URL=... go run ./cmd/migrate
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"sort"

	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	defaultDir = "migrations"

	advisoryLockKey = 4242
)

var errNoFiles = errors.New("nenhum arquivo .sql encontrado")

func main() {
	dir := os.Getenv("MIGRATIONS_DIR")
	if dir == "" {
		dir = defaultDir
	}

	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		log.Fatal("DATABASE_URL is required")
	}

	ctx := context.Background()
	pool, err := pgxpool.New(ctx, databaseURL)
	if err != nil {
		log.Fatalf("database: %v", err)
	}
	defer pool.Close()

	if err := run(ctx, pool, dir); err != nil {
		log.Fatal(err)
	}
}

// run applies every pending file and records it in schema_migrations, so the
// next deploy skips what is already applied. It holds one connection with an
// advisory lock so concurrent deploys wait instead of racing.
func run(ctx context.Context, pool *pgxpool.Pool, dir string) error {
	conn, err := pool.Acquire(ctx)
	if err != nil {
		return fmt.Errorf("database: %w", err)
	}
	defer conn.Release()

	if _, err := conn.Exec(ctx, "SELECT pg_advisory_lock($1)", advisoryLockKey); err != nil {
		return fmt.Errorf("lock: %w", err)
	}
	defer conn.Exec(context.Background(), "SELECT pg_advisory_unlock($1)", advisoryLockKey)

	const create = `CREATE TABLE IF NOT EXISTS schema_migrations (
		name TEXT PRIMARY KEY,
		applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
	)`
	if _, err := conn.Exec(ctx, create); err != nil {
		return fmt.Errorf("schema_migrations: %w", err)
	}

	files, err := filepath.Glob(filepath.Join(dir, "*.sql"))
	if err != nil {
		return fmt.Errorf("migrations: %w", err)
	}
	sort.Strings(files)
	if len(files) == 0 {
		return fmt.Errorf("%w em %s", errNoFiles, dir)
	}

	for _, f := range files {
		name := filepath.Base(f)
		applied, err := isApplied(ctx, conn, name)
		if err != nil {
			return err
		}
		if applied {
			fmt.Printf("skipped %s\n", name)
			continue
		}
		sql, err := os.ReadFile(f)
		if err != nil {
			return fmt.Errorf("read %s: %w", name, err)
		}
		if err := apply(ctx, conn, name, string(sql)); err != nil {
			return fmt.Errorf("apply %s: %w", name, err)
		}
		fmt.Printf("applied %s\n", name)
	}
	return nil
}

func isApplied(ctx context.Context, conn *pgxpool.Conn, name string) (bool, error) {
	var applied bool
	const query = "SELECT EXISTS (SELECT 1 FROM schema_migrations WHERE name = $1)"
	if err := conn.QueryRow(ctx, query, name).Scan(&applied); err != nil {
		return false, fmt.Errorf("schema_migrations: %w", err)
	}
	return applied, nil
}

// apply runs the file and its record in one transaction: the schema change
// either lands whole and marked, or not at all.
func apply(ctx context.Context, conn *pgxpool.Conn, name, sql string) error {
	tx, err := conn.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if _, err := tx.Exec(ctx, sql); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, "INSERT INTO schema_migrations (name) VALUES ($1)", name); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
