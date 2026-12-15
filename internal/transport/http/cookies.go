package http

import (
	"net/http"
	"time"
)

// Session and OAuth-state cookies.
//
// The session JWT lives in an HttpOnly cookie (issue #30) instead of
// localStorage, so JavaScript on the page — including a compromised
// dependency — cannot read it. The front talks to the API on the same
// origin (Vercel rewrite /api -> Railway, Vite proxy in dev), so the
// browser sends the cookie with every /api request. SameSite=Lax keeps
// cross-site POSTs (CSRF) from carrying it. The API still accepts
// Authorization: Bearer for scripts and curl, but the browser never
// sends that header.
//
// The OAuth state cookie (issue #49) binds the Discord login to the
// browser that started it: the login handler sets it, the callback
// handler requires the ?state= value to match it, and the callback
// clears it again. It is single-use and short-lived.
const (
	sessionCookieName  = "pages.session"
	stateCookieName    = "pages.oauth_state"
	verifierCookieName = "pages.oauth_verifier"
)

// sessionCookieTTL matches the JWT TTL (24h, infrastructure/auth.go).
const sessionCookieTTL = 24 * time.Hour

// stateCookieTTL matches the OAuth state TTL (10 min, application/auth.go).
const stateCookieTTL = 10 * time.Minute

func cookieTemplate(name, value string, maxAge int, secure bool) *http.Cookie {
	return &http.Cookie{
		Name:     name,
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteLaxMode,
	}
}

func setSessionCookie(w http.ResponseWriter, token string, secure bool) {
	http.SetCookie(w, cookieTemplate(sessionCookieName, token, int(sessionCookieTTL/time.Second), secure))
}

func clearSessionCookie(w http.ResponseWriter, secure bool) {
	c := cookieTemplate(sessionCookieName, "", -1, secure)
	c.Expires = time.Unix(0, 0).UTC()
	http.SetCookie(w, c)
}

func setStateCookie(w http.ResponseWriter, state string, secure bool) {
	http.SetCookie(w, cookieTemplate(stateCookieName, state, int(stateCookieTTL/time.Second), secure))
}

func clearStateCookie(w http.ResponseWriter, secure bool) {
	c := cookieTemplate(stateCookieName, "", -1, secure)
	c.Expires = time.Unix(0, 0).UTC()
	http.SetCookie(w, c)
}

// The PKCE verifier cookie (issue #42) follows the same rules as the
// state cookie: HttpOnly, short-lived, single-use, cleared on callback.
func setVerifierCookie(w http.ResponseWriter, verifier string, secure bool) {
	http.SetCookie(w, cookieTemplate(verifierCookieName, verifier, int(stateCookieTTL/time.Second), secure))
}

func clearVerifierCookie(w http.ResponseWriter, secure bool) {
	c := cookieTemplate(verifierCookieName, "", -1, secure)
	c.Expires = time.Unix(0, 0).UTC()
	http.SetCookie(w, c)
}

// sessionToken returns the session JWT from the cookie, or "".
func sessionToken(r *http.Request) string {
	c, err := r.Cookie(sessionCookieName)
	if err != nil {
		return ""
	}
	return c.Value
}

// stateCookie returns the OAuth state the browser stored at login, or "".
func stateCookie(r *http.Request) string {
	c, err := r.Cookie(stateCookieName)
	if err != nil {
		return ""
	}
	return c.Value
}

// verifierCookie returns the PKCE verifier stored at login, or "".
func verifierCookie(r *http.Request) string {
	c, err := r.Cookie(verifierCookieName)
	if err != nil {
		return ""
	}
	return c.Value
}
