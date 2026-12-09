package domain

import "time"

// SaoPaulo is the timezone used for all calendar-day and ISO-week
// derivation (streaks, voting weeks). The community is Brazilian, so
// dates follow America/Sao_Paulo, not UTC: activity between 21:00 and
// 00:00 in Brasília belongs to the local day, not the next UTC day.
//
// Brazil has no daylight saving time since 2019, so the fixed -03:00
// offset is a safe fallback when the tz database is unavailable.
var SaoPaulo = loadSaoPaulo()

func loadSaoPaulo() *time.Location {
	if loc, err := time.LoadLocation("America/Sao_Paulo"); err == nil {
		return loc
	}
	return time.FixedZone("America/Sao_Paulo", -3*60*60)
}

// LocalDay truncates t to midnight of its calendar day in SaoPaulo.
func LocalDay(t time.Time) time.Time {
	y, m, d := t.In(SaoPaulo).Date()
	return time.Date(y, m, d, 0, 0, 0, 0, SaoPaulo)
}
