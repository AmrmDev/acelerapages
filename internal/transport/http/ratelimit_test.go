package http

import (
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type clock struct{ t time.Time }

func (c *clock) now() time.Time          { return c.t }
func (c *clock) advance(d time.Duration) { c.t = c.t.Add(d) }

func newClock() *clock { return &clock{t: time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)} }

func TestRateLimiterBurstThenRefill(t *testing.T) {
	c := newClock()
	l := NewRateLimiter(60, 3, c.now) // 1 token/s, burst 3
	for i := 0; i < 3; i++ {
		if ok, _ := l.Allow("a"); !ok {
			t.Fatalf("request %d of the burst was refused", i+1)
		}
	}
	ok, wait := l.Allow("a")
	if ok {
		t.Fatal("4th request in the same instant should be refused")
	}
	if wait <= 0 || wait > time.Second {
		t.Fatalf("retry-after should be up to 1s, got %v", wait)
	}
	c.advance(time.Second)
	if ok, _ := l.Allow("a"); !ok {
		t.Fatal("after 1s one token should be back")
	}
}

func TestRateLimiterKeysAreIndependent(t *testing.T) {
	c := newClock()
	l := NewRateLimiter(60, 1, c.now)
	l.Allow("a")
	if ok, _ := l.Allow("b"); !ok {
		t.Fatal("another key must have its own budget")
	}
}

func TestRateLimiterSweepsIdleKeys(t *testing.T) {
	c := newClock()
	l := NewRateLimiter(60, 2, c.now)
	l.Allow("a")
	l.Allow("b")
	c.advance(2 * time.Minute)
	l.Allow("c") // triggers the sweep
	if l.Len() != 1 {
		t.Fatalf("idle keys should be dropped, %d left", l.Len())
	}
}

// fakeTokens accepts "token-<id>".
type fakeTokens struct{}

func (fakeTokens) Issue(id string) (string, error) { return "token-" + id, nil }
func (fakeTokens) Parse(tok string) (string, error) {
	if !strings.HasPrefix(tok, "token-") {
		return "", errors.New("bad token")
	}
	return strings.TrimPrefix(tok, "token-"), nil
}

func limited(t *testing.T, limits Limits) (http.Handler, *clock) {
	t.Helper()
	c := newClock()
	ok := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Body != nil {
			if _, err := io.ReadAll(r.Body); err != nil {
				http.Error(w, "too large", http.StatusRequestEntityTooLarge)
				return
			}
		}
		w.WriteHeader(http.StatusOK)
	})
	return RateLimit(limits, fakeTokens{}, c.now)(ok), c
}

func do(h http.Handler, method, path, ip, token string, body io.Reader) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, body)
	r.RemoteAddr = ip + ":1234"
	if token != "" {
		r.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

var tiny = Limits{ReadsPerMin: 60, ReadBurst: 3, WritesPerMin: 60, WriteBurst: 2, AuthPerMin: 60, AuthBurst: 1}

func TestRateLimitWritesAnswer429WithRetryAfter(t *testing.T) {
	h, _ := limited(t, tiny)
	for i := 0; i < 2; i++ {
		if w := do(h, http.MethodPost, "/posts", "1.1.1.1", "token-u1", nil); w.Code != http.StatusOK {
			t.Fatalf("write %d: got %d", i+1, w.Code)
		}
	}
	w := do(h, http.MethodPost, "/posts", "1.1.1.1", "token-u1", nil)
	if w.Code != http.StatusTooManyRequests {
		t.Fatalf("3rd write: want 429, got %d", w.Code)
	}
	if w.Header().Get("Retry-After") == "" {
		t.Fatal("429 must say when to retry")
	}
	if !strings.Contains(w.Body.String(), "too many requests") {
		t.Fatalf("429 body: %s", w.Body.String())
	}
}

func TestRateLimitCountsPerUserNotPerIP(t *testing.T) {
	h, _ := limited(t, tiny)
	// Same user from two networks shares one budget...
	do(h, http.MethodPost, "/votes", "1.1.1.1", "token-u1", nil)
	do(h, http.MethodPost, "/votes", "2.2.2.2", "token-u1", nil)
	if w := do(h, http.MethodPost, "/votes", "3.3.3.3", "token-u1", nil); w.Code != http.StatusTooManyRequests {
		t.Fatalf("same user, new IP: want 429, got %d", w.Code)
	}
	// ...and another user behind the same IP (a shared Wi-Fi) is not affected.
	if w := do(h, http.MethodPost, "/votes", "1.1.1.1", "token-u2", nil); w.Code != http.StatusOK {
		t.Fatalf("other user on the same IP: want 200, got %d", w.Code)
	}
}

func TestRateLimitReadsAndWritesHaveSeparateBudgets(t *testing.T) {
	h, _ := limited(t, tiny)
	do(h, http.MethodPost, "/posts", "1.1.1.1", "token-u1", nil)
	do(h, http.MethodPost, "/posts", "1.1.1.1", "token-u1", nil)
	if w := do(h, http.MethodGet, "/feed", "1.1.1.1", "token-u1", nil); w.Code != http.StatusOK {
		t.Fatalf("reading after the write budget is spent: want 200, got %d", w.Code)
	}
}

func TestRateLimitLoginPerIPAndRecovers(t *testing.T) {
	h, c := limited(t, tiny)
	do(h, http.MethodGet, "/auth/discord/login", "9.9.9.9", "", nil)
	if w := do(h, http.MethodGet, "/auth/discord/callback", "9.9.9.9", "", nil); w.Code != http.StatusTooManyRequests {
		t.Fatalf("login burst spent: want 429, got %d", w.Code)
	}
	c.advance(time.Second)
	if w := do(h, http.MethodGet, "/auth/discord/login", "9.9.9.9", "", nil); w.Code != http.StatusOK {
		t.Fatalf("after waiting: want 200, got %d", w.Code)
	}
}

func TestRateLimitIgnoresForgedFirstXFFEntry(t *testing.T) {
	h, _ := limited(t, tiny)
	req := func(xff string) int {
		r := httptest.NewRequest(http.MethodGet, "/auth/discord/login", nil)
		r.RemoteAddr = "10.0.0.1:1" // the proxy (Vercel/Railway), same for everyone
		r.Header.Set("X-Forwarded-For", xff)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	req("200.1.1.1, 10.0.0.1")
	// Rotating only the first X-Forwarded-For entry must not buy a new
	// budget: the first entry is whatever the client sent (issue #31).
	// The last entry is written by the proxy nearest the app, so both
	// requests share the "10.0.0.1" bucket.
	if code := req("200.2.2.2, 10.0.0.1"); code != http.StatusTooManyRequests {
		t.Fatalf("forged first X-Forwarded-For entry: want 429, got %d", code)
	}
}

func TestRateLimitDistinctLastXFFEntriesHaveOwnBudgets(t *testing.T) {
	h, _ := limited(t, tiny)
	req := func(xff string) int {
		r := httptest.NewRequest(http.MethodGet, "/auth/discord/login", nil)
		r.RemoteAddr = "10.0.0.1:1"
		r.Header.Set("X-Forwarded-For", xff)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	req("200.1.1.1, 10.0.0.1")
	if code := req("200.1.1.1, 10.0.0.2"); code != http.StatusOK {
		t.Fatalf("different last X-Forwarded-For entry: want 200, got %d", code)
	}
}

func TestHealthIsNeverLimited(t *testing.T) {
	h, _ := limited(t, tiny)
	for i := 0; i < 50; i++ {
		if w := do(h, http.MethodGet, "/health", "1.1.1.1", "", nil); w.Code != http.StatusOK {
			t.Fatalf("health check %d: got %d", i+1, w.Code)
		}
	}
}

func TestBodyLargerThanCapIsRejected(t *testing.T) {
	h, _ := limited(t, DefaultLimits)
	big := strings.NewReader(strings.Repeat("a", MaxBodyBytes+1))
	if w := do(h, http.MethodPost, "/posts", "1.1.1.1", "token-u1", big); w.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("body over %d bytes: want it cut, got %d", MaxBodyBytes, w.Code)
	}
	ok := strings.NewReader(strings.Repeat("a", 4<<10))
	if w := do(h, http.MethodPost, "/posts", "1.1.1.1", "token-u1", ok); w.Code != http.StatusOK {
		t.Fatalf("a normal review-sized body: got %d", w.Code)
	}
}
