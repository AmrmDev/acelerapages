package http

import (
	"net/http/httptest"
	"testing"
)

func TestPaginationCapsOffset(t *testing.T) {
	cases := []struct {
		query      string
		wantLimit  int
		wantOffset int
	}{
		{"", 20, 0},
		{"?limit=10&offset=50", 10, 50},
		{"?offset=10000", 20, 10000},
		{"?offset=10001", 20, 10000},
		{"?offset=999999999", 20, 10000},
		{"?offset=-5", 20, 0},
		{"?limit=500", 20, 0},
	}
	for _, c := range cases {
		r := httptest.NewRequest("GET", "/feed"+c.query, nil)
		limit, offset := pagination(r)
		if limit != c.wantLimit || offset != c.wantOffset {
			t.Errorf("%s: limit=%d offset=%d, queria %d/%d", c.query, limit, offset, c.wantLimit, c.wantOffset)
		}
	}
}
