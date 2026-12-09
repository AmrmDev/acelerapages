package infrastructure

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresActivities implements application.ActivityRepository.
type PostgresActivities struct {
	Pool *pgxpool.Pool
}

// Record marks a day as active. One row per (user, day, activity type);
// repeats are ignored.
func (r *PostgresActivities) Record(ctx context.Context, userID string, date time.Time, activity domain.ActivityType) error {
	_, err := r.Pool.Exec(ctx, `
		INSERT INTO reading_activities (id, user_id, activity_date, activity_type)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id, activity_date, activity_type) DO NOTHING`,
		newUUID(), userID, date.UTC().Truncate(24*time.Hour), string(activity))
	return err
}

func (r *PostgresActivities) ActiveDates(ctx context.Context, userID string) ([]time.Time, error) {
	rows, err := r.Pool.Query(ctx, `
		SELECT DISTINCT activity_date FROM reading_activities
		WHERE user_id=$1 ORDER BY activity_date`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []time.Time
	for rows.Next() {
		var d time.Time
		if err := rows.Scan(&d); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}
