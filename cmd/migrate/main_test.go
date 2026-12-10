package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Roda só com TEST_DATABASE_URL (o job "Migrations" do CI sobe o Postgres 16).
func testPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	pool, err := pgxpool.New(context.Background(), url)
	if err != nil {
		t.Fatalf("pgxpool.New: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

func TestRunAppliesEachFileOnce(t *testing.T) {
	ctx := context.Background()
	pool := testPool(t)

	suffix := fmt.Sprintf("%d", time.Now().UnixNano())
	table := "migrate_test_" + suffix
	file := "001_" + suffix + ".sql"

	dir := t.TempDir()
	sql := fmt.Sprintf("CREATE TABLE %s (id int);", table)
	if err := os.WriteFile(filepath.Join(dir, file), []byte(sql), 0o600); err != nil {
		t.Fatalf("write migration: %v", err)
	}

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DROP TABLE IF EXISTS "+table)
		_, _ = pool.Exec(ctx, "DELETE FROM schema_migrations WHERE name = $1", file)
	})

	if err := run(ctx, pool, dir); err != nil {
		t.Fatalf("primeira execução: %v", err)
	}
	// SQL não idempotente sem registro quebraria aqui: garante que o
	// arquivo é aplicado uma vez só, por mais deploys que aconteçam.
	if err := run(ctx, pool, dir); err != nil {
		t.Fatalf("segunda execução: %v", err)
	}

	var applied int
	if err := pool.QueryRow(ctx,
		"SELECT count(*) FROM schema_migrations WHERE name = $1", file).Scan(&applied); err != nil {
		t.Fatalf("schema_migrations: %v", err)
	}
	if applied != 1 {
		t.Fatalf("schema_migrations com %d registros para %s, esperado 1", applied, file)
	}

	var exists bool
	if err := pool.QueryRow(ctx, "SELECT to_regclass($1) IS NOT NULL", table).Scan(&exists); err != nil {
		t.Fatalf("to_regclass: %v", err)
	}
	if !exists {
		t.Fatalf("tabela %s não foi criada", table)
	}
}

func TestRunFailsWithoutFiles(t *testing.T) {
	ctx := context.Background()
	pool := testPool(t)

	if err := run(ctx, pool, t.TempDir()); err == nil {
		t.Fatal("esperava erro quando não existe nenhum .sql")
	}
}
