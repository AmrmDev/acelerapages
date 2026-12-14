package domain

import (
	"strings"
	"time"
)

// Book is a book known to the club. PDFURL only ever points to a public
// domain or authorized copy (e.g. Project Gutenberg) or to an external
// store/library page. The product never uploads or fetches copyrighted PDFs.
type Book struct {
	ID        string
	Title     string
	Author    string
	CoverURL  string
	Synopsis  string
	PDFURL    string
	Source    string
	CreatedAt time.Time
}

// Validate checks the fields required to register a book.
func (b *Book) Validate() error {
	if strings.TrimSpace(b.Title) == "" || strings.TrimSpace(b.Author) == "" {
		return ErrValidation
	}
	if !validHTTPSURL(b.CoverURL) || !validHTTPSURL(b.PDFURL) {
		return ErrValidation
	}
	return nil
}
