package domain

import (
	"testing"
	"time"
)

func date(s string) time.Time {
	t, err := time.Parse("2006-01-02", s)
	if err != nil {
		panic(err)
	}
	return t
}

func TestCurrentStreak(t *testing.T) {
	today := date("2026-12-09")
	cases := []struct {
		name string
		days []time.Time
		want int
	}{
		{"none", nil, 0},
		{"today only", []time.Time{date("2026-12-09")}, 1},
		{"three in a row ending today", []time.Time{date("2026-12-07"), date("2026-12-08"), date("2026-12-09")}, 3},
		{"yesterday only keeps streak", []time.Time{date("2026-12-08")}, 1},
		{"gap yesterday breaks streak", []time.Time{date("2026-12-07"), date("2026-12-09")}, 1},
		{"last activity two days ago", []time.Time{date("2026-12-07")}, 0},
		{"duplicates collapse", []time.Time{date("2026-12-09"), date("2026-12-09"), date("2026-12-08")}, 2},
		{"unordered input", []time.Time{date("2026-12-09"), date("2026-12-07"), date("2026-12-08")}, 3},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := CurrentStreak(tc.days, today); got != tc.want {
				t.Fatalf("CurrentStreak = %d, want %d", got, tc.want)
			}
		})
	}
}

func TestLongestStreak(t *testing.T) {
	cases := []struct {
		name string
		days []time.Time
		want int
	}{
		{"none", nil, 0},
		{"single", []time.Time{date("2026-12-09")}, 1},
		{"run of four then gap", []time.Time{date("2026-12-01"), date("2026-12-02"), date("2026-12-03"), date("2026-12-04"), date("2026-12-09")}, 4},
		{"best run is the second", []time.Time{date("2026-12-01"), date("2026-12-02"), date("2026-12-05"), date("2026-12-06"), date("2026-12-07")}, 3},
		{"duplicates ignored", []time.Time{date("2026-12-01"), date("2026-12-01"), date("2026-12-02")}, 2},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := LongestStreak(tc.days); got != tc.want {
				t.Fatalf("LongestStreak = %d, want %d", got, tc.want)
			}
		})
	}
}

func TestWeekOf(t *testing.T) {
	// 2026-12-09 is a Wednesday of ISO week 50.
	if got := WeekOf(date("2026-12-09")); got != Week("2026-W50") {
		t.Fatalf("WeekOf = %s, want 2026-W50", got)
	}
	// 2027-01-01 is a Friday of ISO week 53 of 2026.
	if got := WeekOf(date("2027-01-01")); got != Week("2026-W53") {
		t.Fatalf("WeekOf = %s, want 2026-W53", got)
	}
}
