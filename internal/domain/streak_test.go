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

func TestLocalDay(t *testing.T) {
	// Activity at 22:00 in Brasília belongs to the same local day.
	at := time.Date(2026, 12, 9, 22, 0, 0, 0, SaoPaulo)
	if got := LocalDay(at); !got.Equal(time.Date(2026, 12, 9, 0, 0, 0, 0, SaoPaulo)) {
		t.Fatalf("LocalDay(22:00 -03) = %s, want 2026-12-09 00:00 -03:00", got)
	}
	// 00:30 UTC on Dec 10 is still 21:30 on Dec 9 in Brasília, so it
	// must not roll over to the next local day.
	at = time.Date(2026, 12, 10, 0, 30, 0, 0, time.UTC)
	if got := LocalDay(at); !got.Equal(time.Date(2026, 12, 9, 0, 0, 0, 0, SaoPaulo)) {
		t.Fatalf("LocalDay(00:30 UTC Dec 10) = %s, want 2026-12-09 00:00 -03:00", got)
	}
	// 01:00 in Brasília on Dec 10 is the next local day.
	at = time.Date(2026, 12, 10, 1, 0, 0, 0, SaoPaulo)
	if got := LocalDay(at); !got.Equal(time.Date(2026, 12, 10, 0, 0, 0, 0, SaoPaulo)) {
		t.Fatalf("LocalDay(01:00 -03 Dec 10) = %s, want 2026-12-10 00:00 -03:00", got)
	}
}

func TestWeekOfBrasiliaNight(t *testing.T) {
	// 2026-12-13 is a Sunday (ISO week 50). 00:30 UTC on Monday Dec 14
	// is still Sunday night in Brasília, so it is week 50, not 51.
	at := time.Date(2026, 12, 14, 0, 30, 0, 0, time.UTC)
	if got := WeekOf(at); got != Week("2026-W50") {
		t.Fatalf("WeekOf(00:30 UTC Dec 14) = %s, want 2026-W50", got)
	}
	// Monday morning in Brasília is week 51.
	at = time.Date(2026, 12, 14, 10, 0, 0, 0, SaoPaulo)
	if got := WeekOf(at); got != Week("2026-W51") {
		t.Fatalf("WeekOf(10:00 -03 Dec 14) = %s, want 2026-W51", got)
	}
}

func TestCurrentStreakBrasiliaNight(t *testing.T) {
	// Active on Dec 8 and Dec 9 (Brasília days). At 22:00 on Dec 9 in
	// Brasília the streak is 2, even though it is already Dec 10 UTC.
	days := []time.Time{
		time.Date(2026, 12, 8, 20, 0, 0, 0, SaoPaulo),
		time.Date(2026, 12, 9, 22, 0, 0, 0, SaoPaulo),
	}
	today := time.Date(2026, 12, 9, 22, 0, 0, 0, SaoPaulo)
	if got := CurrentStreak(days, today); got != 2 {
		t.Fatalf("CurrentStreak = %d, want 2", got)
	}
	// The next evening (Dec 10, 22:00 Brasília) with no new activity,
	// the streak still counts back from yesterday (Dec 9).
	today = time.Date(2026, 12, 10, 22, 0, 0, 0, SaoPaulo)
	if got := CurrentStreak(days, today); got != 2 {
		t.Fatalf("CurrentStreak next evening = %d, want 2", got)
	}
}
