package infrastructure

import (
	"context"
	"time"

	"github.com/uptrace/bun"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// PostgresActivities implements application.ActivityRepository with Bun.
type PostgresActivities struct {
	DB *bun.DB
}

// Record marks a day as active. One row per (user, day, activity type);
// repeats are ignored. The stored day is the SaoPaulo calendar day of
// the activity, so evening activity in Brasília is not pushed to the
// next day by the UTC offset.
func (r *PostgresActivities) Record(ctx context.Context, userID string, date time.Time, activity domain.ActivityType) error {
	_, err := r.DB.NewInsert().Model(&activityRow{
		ID:           newUUID(),
		UserID:       userID,
		ActivityDate: domain.LocalDay(date),
		ActivityType: string(activity),
	}).On("CONFLICT (user_id, activity_date, activity_type) DO NOTHING").Exec(ctx)
	return err
}

func (r *PostgresActivities) ActiveDates(ctx context.Context, userID string) ([]time.Time, error) {
	var dates []time.Time
	err := r.DB.NewSelect().Model((*activityRow)(nil)).
		Column("activity_date").
		Distinct().
		Where("user_id = ?", userID).
		OrderExpr("activity_date").
		Scan(ctx, &dates)
	if err != nil {
		return nil, err
	}
	var out []time.Time
	for _, d := range dates {
		// activity_date is a DATE: read back as midnight UTC. Re-anchor
		// it as midnight of the same calendar day in SaoPaulo, so the
		// streak math sees the day it was recorded for.
		y, m, day := d.UTC().Date()
		out = append(out, time.Date(y, m, day, 0, 0, 0, 0, domain.SaoPaulo))
	}
	return out, nil
}
