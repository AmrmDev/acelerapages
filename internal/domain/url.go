package domain

import (
	"net/url"
	"strings"
)

// maxURLLength caps user-supplied URLs (photo, cover, PDF).
const maxURLLength = 2048

// validHTTPSURL reports whether s is empty or an https URL with a host,
// at most maxURLLength characters. It is the shared check for every URL
// a user can store (issues #34 and #35): javascript:, data: and plain
// http: never pass, so a stored URL is always safe to render as an
// href or img src. Hosts are not restricted here; the CSP img-src
// allowlist (#32) decides what actually loads in the browser, and
// anything outside it falls back to initials or the typographic cover.
func validHTTPSURL(s string) bool {
	if s == "" {
		return true
	}
	if len(s) > maxURLLength || strings.ContainsAny(s, " \t\r\n") {
		return false
	}
	u, err := url.Parse(s)
	if err != nil {
		return false
	}
	return u.Scheme == "https" && u.Host != "" && u.User == nil
}
