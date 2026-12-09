// Command migrate applies the SQL files in migrations/ in order and,
// when ADMIN_INVITE_CODE is set, seeds one admin invite code.
//
// Usage:
//
//	DATABASE_URL=... ADMIN_INVITE_CODE=ACELERA-XXXX go run ./cmd/migrate
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"sort"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/AmrmDev/acelerapages/internal/infrastructure"
)

func main() {
	cfg, err := infrastructure.LoadConfig()
	if err != nil {
		log.Fatalf("config: %v", err)
	}
	dir := os.Getenv("MIGRATIONS_DIR")
	if dir == "" {
		dir = "migrations"
	}

	ctx := context.Background()
	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database: %v", err)
	}
	defer pool.Close()

	files, err := filepath.Glob(filepath.Join(dir, "*.sql"))
	if err != nil {
		log.Fatalf("migrations: %v", err)
	}
	sort.Strings(files)
	for _, f := range files {
		sql, err := os.ReadFile(f)
		if err != nil {
			log.Fatalf("read %s: %v", f, err)
		}
		if _, err := pool.Exec(ctx, string(sql)); err != nil {
			log.Fatalf("apply %s: %v", f, err)
		}
		fmt.Printf("applied %s\n", filepath.Base(f))
	}

	if code := cfg.AdminInviteCode; code != "" {
		_, err := pool.Exec(ctx, `
			INSERT INTO invite_codes (code, created_at)
			VALUES ($1, $2) ON CONFLICT (code) DO NOTHING`,
			code, time.Now().UTC())
		if err != nil {
			log.Fatalf("seed invite code: %v", err)
		}
		fmt.Println("admin invite code seeded (or already present)")
	} else {
		fmt.Println("no ADMIN_INVITE_CODE set; no invite code seeded")
		fmt.Println("create one manually: INSERT INTO invite_codes (code, created_at) VALUES ('YOUR-CODE', now());")
	}
}
