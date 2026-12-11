package http

import (
	"encoding/json"
	"math"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/AmrmDev/acelerapages/internal/application"
)

// Abuse protection, not business rules: it caps how fast one person (or
// one IP, before login) can hit the API, so a script or a stuck client
// can't flood the database. Normal use never gets near these numbers.
//
// The limiter lives in memory, which fits the single API instance on
// Railway. With more than one replica, each would count on its own.

// MaxBodyBytes caps every request body. The largest real body (a review)
// is a few KB; anything bigger is rejected before it reaches the database.
const MaxBodyBytes = 64 << 10

// Limits are the requests allowed per minute and the burst on top.
type Limits struct {
	ReadsPerMin, ReadBurst   int // GET: feed, profiles, suggestions...
	WritesPerMin, WriteBurst int // POST/PATCH: posts, votes, suggestions, profile
	AuthPerMin, AuthBurst    int // Discord login and callback, per IP
}

// DefaultLimits leave plenty of room for a person using the app: the feed
// alone makes ~20 GETs when it opens (one per author), and nobody posts
// 30 times a minute.
var DefaultLimits = Limits{
	ReadsPerMin: 300, ReadBurst: 60,
	WritesPerMin: 30, WriteBurst: 10,
	AuthPerMin: 20, AuthBurst: 10,
}

// RateLimiter is a token bucket per key: it holds up to burst tokens and
// refills perMin tokens a minute. Safe for concurrent use.
type RateLimiter struct {
	mu        sync.Mutex
	buckets   map[string]*bucket
	perSec    float64
	burst     float64
	now       func() time.Time
	lastSweep time.Time
}

type bucket struct {
	tokens float64
	last   time.Time
}

// NewRateLimiter builds a limiter; now is injectable for tests.
func NewRateLimiter(perMin, burst int, now func() time.Time) *RateLimiter {
	if now == nil {
		now = time.Now
	}
	return &RateLimiter{
		buckets:   map[string]*bucket{},
		perSec:    float64(perMin) / 60,
		burst:     float64(burst),
		now:       now,
		lastSweep: now(),
	}
}

// Allow spends one token for key. When there is none, it reports how long
// until the next one.
func (l *RateLimiter) Allow(key string) (bool, time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	l.sweep(now)

	b, ok := l.buckets[key]
	if !ok {
		b = &bucket{tokens: l.burst, last: now}
		l.buckets[key] = b
	}
	b.tokens = math.Min(l.burst, b.tokens+now.Sub(b.last).Seconds()*l.perSec)
	b.last = now
	if b.tokens >= 1 {
		b.tokens--
		return true, 0
	}
	wait := time.Duration((1 - b.tokens) / l.perSec * float64(time.Second))
	return false, wait
}

// sweep drops buckets idle long enough to be full again, so memory stays
// proportional to recent visitors. Runs at most once a minute.
func (l *RateLimiter) sweep(now time.Time) {
	if now.Sub(l.lastSweep) < time.Minute {
		return
	}
	l.lastSweep = now
	full := time.Duration(l.burst / l.perSec * float64(time.Second))
	for k, b := range l.buckets {
		if now.Sub(b.last) > full {
			delete(l.buckets, k)
		}
	}
}

// Len is the number of tracked keys (for tests).
func (l *RateLimiter) Len() int {
	l.mu.Lock()
	defer l.mu.Unlock()
	return len(l.buckets)
}

// RateLimit wraps the API: body size cap on every request, and a request
// budget per person. Logged-in requests count per user id (from the JWT,
// which can't be forged); the rest count per client IP.
func RateLimit(limits Limits, tokens application.TokenIssuer, now func() time.Time) func(http.Handler) http.Handler {
	reads := NewRateLimiter(limits.ReadsPerMin, limits.ReadBurst, now)
	writes := NewRateLimiter(limits.WritesPerMin, limits.WriteBurst, now)
	auth := NewRateLimiter(limits.AuthPerMin, limits.AuthBurst, now)

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Body != nil {
				r.Body = http.MaxBytesReader(w, r.Body, MaxBodyBytes)
			}
			if r.URL.Path == "/health" { // Railway's health check
				next.ServeHTTP(w, r)
				return
			}

			var limiter *RateLimiter
			key := "ip:" + clientIP(r)
			switch {
			case strings.HasPrefix(r.URL.Path, "/auth/"):
				limiter = auth
			default:
				if id := userFromToken(r, tokens); id != "" {
					key = "user:" + id
				}
				if r.Method == http.MethodGet || r.Method == http.MethodHead {
					limiter = reads
				} else {
					limiter = writes
				}
			}

			if ok, wait := limiter.Allow(key); !ok {
				secs := int(math.Ceil(wait.Seconds()))
				if secs < 1 {
					secs = 1
				}
				w.Header().Set("Retry-After", strconv.Itoa(secs))
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusTooManyRequests)
				_ = json.NewEncoder(w).Encode(map[string]string{"error": "too many requests"})
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// userFromToken returns the user id of a valid session token, or "".
// It accepts the session cookie (issue #30) and, for scripts and curl,
// a Bearer token. Invalid tokens fall back to the IP budget; the route
// itself still answers 401 as before.
func userFromToken(r *http.Request, tokens application.TokenIssuer) string {
	if tokens == nil {
		return ""
	}
	if token := sessionToken(r); token != "" {
		if id, err := tokens.Parse(token); err == nil {
			return id
		}
	}
	auth := r.Header.Get("Authorization")
	if !strings.HasPrefix(auth, "Bearer ") {
		return ""
	}
	id, err := tokens.Parse(strings.TrimPrefix(auth, "Bearer "))
	if err != nil {
		return ""
	}
	return id
}

// clientIP is the visitor's address. In production the browser talks to
// Vercel, which rewrites /api to Railway and sets X-Forwarded-For with the
// real client first; locally there is no proxy and RemoteAddr is used.
func clientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		if first := strings.TrimSpace(strings.Split(xff, ",")[0]); first != "" {
			return first
		}
	}
	if ip := strings.TrimSpace(r.Header.Get("X-Real-IP")); ip != "" {
		return ip
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}
