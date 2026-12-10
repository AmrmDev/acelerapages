package infrastructure

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresUsers implements application.UserRepository.
type PostgresUsers struct {
	Pool *pgxpool.Pool
}

func scanUser(row pgx.Row) (*domain.User, error) {
	var u domain.User
	var role string
	err := row.Scan(
		&u.ID, &u.Name, &u.DiscordID, &u.DiscordUsername, &u.AvatarHash,
		&u.Bio, &u.PhotoURL, &u.CurrentlyReadingBookID, &role,
		&u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrUserNotFound
		}
		return nil, err
	}
	u.Role = domain.Role(role)
	return &u, nil
}

const userColumns = `id, name, discord_id, discord_username, avatar_hash,
	bio, photo_url, currently_reading_book_id, role, created_at, updated_at`

func (r *PostgresUsers) Create(ctx context.Context, u *domain.User) error {
	u.ID = newUUID()
	_, err := r.Pool.Exec(ctx, `
		INSERT INTO users (`+userColumns+`)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		u.ID, u.Name, u.DiscordID, u.DiscordUsername, u.AvatarHash,
		u.Bio, u.PhotoURL, u.CurrentlyReadingBookID, string(u.Role),
		u.CreatedAt, u.UpdatedAt)
	return err
}

func (r *PostgresUsers) Update(ctx context.Context, u *domain.User) error {
	cmd, err := r.Pool.Exec(ctx, `
		UPDATE users SET name=$2, bio=$3, photo_url=$4,
			currently_reading_book_id=$5, role=$6, updated_at=$7
		WHERE id=$1`,
		u.ID, u.Name, u.Bio, u.PhotoURL, u.CurrentlyReadingBookID, string(u.Role), u.UpdatedAt)
	if err != nil {
		return err
	}
	if cmd.RowsAffected() == 0 {
		return domain.ErrUserNotFound
	}
	return nil
}

func (r *PostgresUsers) Delete(ctx context.Context, id string) error {
	_, err := r.Pool.Exec(ctx, `DELETE FROM users WHERE id=$1`, id)
	return err
}

func (r *PostgresUsers) FindByID(ctx context.Context, id string) (*domain.User, error) {
	return scanUser(r.Pool.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE id=$1`, id))
}

func (r *PostgresUsers) FindByDiscordID(ctx context.Context, discordID string) (*domain.User, error) {
	return scanUser(r.Pool.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE discord_id=$1`, discordID))
}
