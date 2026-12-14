package domain

import (
	"strings"
	"testing"
)

func TestUserValidateBioAndPhotoURL(t *testing.T) {
	base := User{Name: "Ana", DiscordID: "1"}
	cases := []struct {
		name  string
		mut   func(*User)
		valid bool
	}{
		{"bio no limite", func(u *User) { u.Bio = strings.Repeat("a", 500) }, true},
		{"bio longa demais", func(u *User) { u.Bio = strings.Repeat("a", 501) }, false},
		{"foto https", func(u *User) { u.PhotoURL = "https://cdn.discordapp.com/avatars/1/x.png" }, true},
		{"foto vazia", func(u *User) { u.PhotoURL = "" }, true},
		{"foto http", func(u *User) { u.PhotoURL = "http://example.com/x.png" }, false},
		{"foto javascript", func(u *User) { u.PhotoURL = "javascript:alert(1)" }, false},
		{"foto data", func(u *User) { u.PhotoURL = "data:image/png;base64,AAAA" }, false},
		{"foto sem host", func(u *User) { u.PhotoURL = "https:///x.png" }, false},
		{"foto longa demais", func(u *User) { u.PhotoURL = "https://example.com/" + strings.Repeat("a", 2048) }, false},
	}
	for _, c := range cases {
		u := base
		c.mut(&u)
		if err := u.Validate(); (err == nil) != c.valid {
			t.Errorf("%s: err = %v, valid = %v", c.name, err, c.valid)
		}
	}
}

func TestBookValidateURLs(t *testing.T) {
	base := Book{Title: "Duna", Author: "Frank Herbert"}
	cases := []struct {
		name  string
		mut   func(*Book)
		valid bool
	}{
		{"sem urls", func(b *Book) {}, true},
		{"capa e pdf https", func(b *Book) {
			b.CoverURL = "https://covers.openlibrary.org/b/id/1-L.jpg"
			b.PDFURL = "https://www.gutenberg.org/files/1/1-h/1-h.htm"
		}, true},
		{"pdf javascript", func(b *Book) { b.PDFURL = "javascript:alert(1)" }, false},
		{"pdf http", func(b *Book) { b.PDFURL = "http://example.com/livro.pdf" }, false},
		{"capa data", func(b *Book) { b.CoverURL = "data:image/png;base64,AAAA" }, false},
		{"capa longa demais", func(b *Book) { b.CoverURL = "https://example.com/" + strings.Repeat("a", 2048) }, false},
	}
	for _, c := range cases {
		b := base
		c.mut(&b)
		if err := b.Validate(); (err == nil) != c.valid {
			t.Errorf("%s: err = %v, valid = %v", c.name, err, c.valid)
		}
	}
}
