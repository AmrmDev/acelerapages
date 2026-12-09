package domain

import (
	"sort"
	"time"
)

// Streak summarizes a user's reading streak.
type Streak struct {
	Current int
	Longest int
}

func truncateDay(t time.Time) time.Time {
	y, m, d := t.UTC().Date()
	return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
}

// uniqueSortedDays returns the distinct active calendar days, sorted.
func uniqueSortedDays(days []time.Time) []time.Time {
	seen := make(map[time.Time]struct{}, len(days))
	out := make([]time.Time, 0, len(days))
	for _, d := range days {
		day := truncateDay(d)
		if _, ok := seen[day]; !ok {
			seen[day] = struct{}{}
			out = append(out, day)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Before(out[j]) })
	return out
}

// CurrentStreak counts consecutive active days ending today. If there is no
// activity today yet, the streak counts back from yesterday, so a user who
// was active yesterday has not lost the streak yet.
func CurrentStreak(activeDays []time.Time, today time.Time) int {
	days := uniqueSortedDays(activeDays)
	if len(days) == 0 {
		return 0
	}
	set := make(map[time.Time]struct{}, len(days))
	for _, d := range days {
		set[d] = struct{}{}
	}
	cursor := truncateDay(today)
	if _, ok := set[cursor]; !ok {
		cursor = cursor.AddDate(0, 0, -1)
	}
	count := 0
	for {
		if _, ok := set[cursor]; !ok {
			return count
		}
		count++
		cursor = cursor.AddDate(0, 0, -1)
	}
}

// LongestStreak returns the longest run of consecutive active days ever.
func LongestStreak(activeDays []time.Time) int {
	days := uniqueSortedDays(activeDays)
	if len(days) == 0 {
		return 0
	}
	longest, run := 1, 1
	for i := 1; i < len(days); i++ {
		if days[i].Equal(days[i-1].AddDate(0, 0, 1)) {
			run++
			if run > longest {
				longest = run
			}
		} else {
			run = 1
		}
	}
	return longest
}
