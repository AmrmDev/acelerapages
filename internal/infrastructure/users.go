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
		&u.ID, &u.Name, &u.Email, &u.PasswordHash, &u.Bio, &u.PhotoURL,
		&u.CurrentlyReadingBookID, &role, &u.CreatedAt, &u.UpdatedAt,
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

const userColumns = `id, name, email, password_hash, bio, photo_url,
	currently_reading_book_id, role, created_at, updated_at`

func (r *PostgresUsers) Create(ctx context.Context, u *domain.User) error {
	u.ID = newUUID()
	_, err := r.Pool.Exec(ctx, `
		INSERT INTO users (`+userColumns+`)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		u.ID, u.Name, u.Email, u.PasswordHash, u.Bio, u.PhotoURL,
		u.CurrentlyReadingBookID, string(u.Role), u.CreatedAt, u.UpdatedAt)
	return err
}

func (r *PostgresUsers) Update(ctx context.Context, u *domain.User) error {
	cmd, err := r.Pool.Exec(ctx, `
		UPDATE users SET name=$2, bio=$3, photo_url=$4,
			currently_reading_book_id=$5, updated_at=$6
		WHERE id=$1`,
		u.ID, u.Name, u.Bio, u.PhotoURL, u.CurrentlyReadingBookID, u.UpdatedAt)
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

func (r *PostgresUsers) FindByEmail(ctx context.Context, email string) (*domain.User, error) {
	return scanUser(r.Pool.QueryRow(ctx,
		`SELECT `+userColumns+` FROM users WHERE email=$1`, email))
}
