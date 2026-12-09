package domain

import (
	"fmt"
	"time"
)

// Week identifies an ISO calendar week, e.g. "2026-W50".
type Week string

// WeekOf returns the ISO week containing t, in the SaoPaulo timezone.
func WeekOf(t time.Time) Week {
	year, week := t.In(SaoPaulo).ISOWeek()
	return Week(fmt.Sprintf("%d-W%02d", year, week))
}

// CurrentWeek returns the ISO week of today (SaoPaulo time).
func CurrentWeek() Week {
	return WeekOf(time.Now())
}
