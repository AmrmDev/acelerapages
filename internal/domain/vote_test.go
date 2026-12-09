package domain

import "testing"

func TestHasVoted(t *testing.T) {
	votes := []Vote{
		{UserID: "u1", Week: "2026-W50"},
		{UserID: "u2", Week: "2026-W50"},
		{UserID: "u1", Week: "2026-W49"},
	}
	if !HasVoted(votes, "u1", "2026-W50") {
		t.Fatal("u1 should have voted in 2026-W50")
	}
	if HasVoted(votes, "u1", "2026-W51") {
		t.Fatal("u1 should not have voted in 2026-W51")
	}
	if HasVoted(votes, "u3", "2026-W50") {
		t.Fatal("u3 should not have voted in 2026-W50")
	}
	if HasVoted(nil, "u1", "2026-W50") {
		t.Fatal("no votes means nobody voted")
	}
}
