package infrastructure

import (
	"context"
	"database/sql"
	"errors"

	"github.com/uptrace/bun"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresUsers implements application.UserRepository with Bun.
type PostgresUsers struct {
	DB *bun.DB
}

func (r *PostgresUsers) Create(ctx context.Context, u *domain.User) error {
	u.ID = newUUID()
	_, err := r.DB.NewInsert().Model(userRowFromDomain(u)).Exec(ctx)
	return err
}

func (r *PostgresUsers) Update(ctx context.Context, u *domain.User) error {
	res, err := r.DB.NewUpdate().Model(userRowFromDomain(u)).
		Column("name", "bio", "photo_url", "instagram", "linkedin", "github", "currently_reading_book_id", "updated_at").
		Where("id = ?", u.ID).
		Exec(ctx)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return domain.ErrUserNotFound
	}
	return nil
}

// PromoteToAdmin is the only place Role is written after Create
// (issue #36). Update deliberately leaves the column out.
func (r *PostgresUsers) PromoteToAdmin(ctx context.Context, id string) error {
	res, err := r.DB.NewUpdate().Model((*userRow)(nil)).
		Set("role = ?", string(domain.RoleAdmin)).
		Where("id = ?", id).
		Exec(ctx)
	if err != nil {
		return err
	}
	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if affected == 0 {
		return domain.ErrUserNotFound
	}
	return nil
}

func (r *PostgresUsers) Delete(ctx context.Context, id string) error {
	_, err := r.DB.NewDelete().Model((*userRow)(nil)).Where("id = ?", id).Exec(ctx)
	return err
}

func (r *PostgresUsers) FindByID(ctx context.Context, id string) (*domain.User, error) {
	return r.find(ctx, "id = ?", id)
}

func (r *PostgresUsers) FindByDiscordID(ctx context.Context, discordID string) (*domain.User, error) {
	return r.find(ctx, "discord_id = ?", discordID)
}

func (r *PostgresUsers) find(ctx context.Context, where string, arg any) (*domain.User, error) {
	row := new(userRow)
	err := r.DB.NewSelect().Model(row).Where(where, arg).Scan(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrUserNotFound
	}
	if err != nil {
		return nil, err
	}
	return row.toDomain(), nil
}
