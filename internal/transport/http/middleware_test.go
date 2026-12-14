package http

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// logLine runs one request through RequestLog and returns the parsed JSON
// log line. The raw output is returned too, for checks that a secret must
// not appear anywhere in it.
func logLine(t *testing.T, inner http.Handler, method, target, token string) (map[string]any, string) {
	t.Helper()
	var buf bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&buf, nil))
	h := RequestLog(logger, fakeTokens{})(inner)

	r := httptest.NewRequest(method, target, nil)
	if token != "" {
		r.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)

	raw := strings.TrimSpace(buf.String())
	var line map[string]any
	if err := json.Unmarshal([]byte(raw), &line); err != nil {
		t.Fatalf("log line is not valid JSON: %v (%q)", err, raw)
	}
	return line, raw
}

func TestRequestLogRecordsMethodPathStatusAndDuration(t *testing.T) {
	inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusCreated)
	})
	line, _ := logLine(t, inner, http.MethodPost, "/posts", "")

	if line["msg"] != "request" {
		t.Fatalf("msg: want request, got %v", line["msg"])
	}
	if line["method"] != "POST" {
		t.Fatalf("method: want POST, got %v", line["method"])
	}
	if line["path"] != "/posts" {
		t.Fatalf("path: want /posts, got %v", line["path"])
	}
	if line["status"] != float64(http.StatusCreated) {
		t.Fatalf("status: want 201, got %v", line["status"])
	}
	duration, ok := line["duration_ms"].(float64)
	if !ok || duration < 0 {
		t.Fatalf("duration_ms: want a non-negative number, got %v", line["duration_ms"])
	}
	if _, ok := line["user_id"]; ok {
		t.Fatal("user_id must be omitted for unauthenticated requests")
	}
}

func TestRequestLogDefaultsTo200WhenWriteHeaderNotCalled(t *testing.T) {
	inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte("ok"))
	})
	line, _ := logLine(t, inner, http.MethodGet, "/feed", "")
	if line["status"] != float64(http.StatusOK) {
		t.Fatalf("status: want 200 for a body written without WriteHeader, got %v", line["status"])
	}
}

func TestRequestLogKeepsFirstStatusOnRepeatedWriteHeader(t *testing.T) {
	inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNotFound)
		w.WriteHeader(http.StatusInternalServerError)
	})
	line, _ := logLine(t, inner, http.MethodGet, "/users/missing", "")
	if line["status"] != float64(http.StatusNotFound) {
		t.Fatalf("status: want the first WriteHeader (404), got %v", line["status"])
	}
}

func TestRequestLogRecordsErrorStatuses(t *testing.T) {
	for _, status := range []int{http.StatusUnauthorized, http.StatusNotFound, http.StatusInternalServerError} {
		inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(status)
		})
		line, _ := logLine(t, inner, http.MethodGet, "/me", "")
		if line["status"] != float64(status) {
			t.Fatalf("status %d: got %v", status, line["status"])
		}
	}
}

func TestRequestLogIncludesUserIDWhenAuthenticated(t *testing.T) {
	inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	line, _ := logLine(t, inner, http.MethodGet, "/feed", "token-u123")
	if line["user_id"] != "u123" {
		t.Fatalf("user_id: want u123, got %v", line["user_id"])
	}
}

func TestRequestLogDoesNotLogQueryString(t *testing.T) {
	inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	line, raw := logLine(t, inner, http.MethodGet, "/auth/discord/callback?code=secret-code&state=secret-state", "")
	if line["path"] != "/auth/discord/callback" {
		t.Fatalf("path: want /auth/discord/callback without the query, got %v", line["path"])
	}
	for _, secret := range []string{"secret-code", "secret-state", "code="} {
		if strings.Contains(raw, secret) {
			t.Fatalf("log line must not contain %q: %s", secret, raw)
		}
	}
}

func TestRequestLogRecordsRateLimitedRequests(t *testing.T) {
	var buf bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&buf, nil))
	// limited() is the RateLimit-wrapped handler from ratelimit_test.go.
	limitedHandler, _ := limited(t, tiny)
	h := RequestLog(logger, fakeTokens{})(limitedHandler)

	for i := 0; i < 2; i++ {
		if w := do(h, http.MethodPost, "/votes", "1.1.1.1", "token-u1", nil); w.Code != http.StatusOK {
			t.Fatalf("write %d: want 200, got %d", i+1, w.Code)
		}
	}
	if w := do(h, http.MethodPost, "/votes", "1.1.1.1", "token-u1", nil); w.Code != http.StatusTooManyRequests {
		t.Fatalf("3rd write: want 429, got %d", w.Code)
	}

	lines := strings.Split(strings.TrimSpace(buf.String()), "\n")
	if len(lines) != 3 {
		t.Fatalf("want one log line per request (3), got %d: %q", len(lines), buf.String())
	}
	var last map[string]any
	if err := json.Unmarshal([]byte(lines[2]), &last); err != nil {
		t.Fatalf("last log line is not valid JSON: %v", err)
	}
	if last["status"] != float64(http.StatusTooManyRequests) {
		t.Fatalf("429 request: want status 429 in the log, got %v", last["status"])
	}
	if last["user_id"] != "u1" {
		t.Fatalf("429 request: want user_id u1 in the log, got %v", last["user_id"])
	}
}

// wantSecurityHeaders is the exact header set SecurityHeaders must send on
// every API response (issue #32).
var wantSecurityHeaders = map[string]string{
	"Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
	"X-Content-Type-Options":  "nosniff",
	"X-Frame-Options":         "DENY",
	"Referrer-Policy":         "no-referrer",
}

func assertSecurityHeaders(t *testing.T, w *httptest.ResponseRecorder) {
	t.Helper()
	for name, want := range wantSecurityHeaders {
		if got := w.Header().Get(name); got != want {
			t.Errorf("%s: want %q, got %q", name, want, got)
		}
	}
}

func TestSecurityHeadersOnSuccessAndErrorResponses(t *testing.T) {
	for _, status := range []int{http.StatusOK, http.StatusUnauthorized, http.StatusTooManyRequests, http.StatusFound} {
		inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(status)
			_, _ = w.Write([]byte(`{"ok":true}`))
		})
		w := httptest.NewRecorder()
		SecurityHeaders(inner).ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/feed", nil))

		if w.Code != status {
			t.Fatalf("status %d: got %d", status, w.Code)
		}
		assertSecurityHeaders(t, w)
		if got := w.Header().Get("Content-Type"); got != "application/json" {
			t.Fatalf("status %d: Content-Type overwritten, got %q", status, got)
		}
	}
}

// The headers must reach real routes through NewServer, including public
// ones and auth failures — SecurityHeaders wraps the whole mux.
func TestSecurityHeadersThroughNewServer(t *testing.T) {
	srv := NewServer(newTestHandler(), fakeTokens{}, nil)
	for _, target := range []string{"/health", "/auth/session", "/no-such-route"} {
		w := httptest.NewRecorder()
		srv.ServeHTTP(w, httptest.NewRequest(http.MethodGet, target, nil))
		assertSecurityHeaders(t, w)
	}
}
