package domain

import (
	"strings"
	"testing"
)

func intPtr(n int) *int { return &n }

func TestPostValidate(t *testing.T) {
	cases := []struct {
		name string
		post Post
		ok   bool
	}{
		{"valid review", Post{Type: PostTypeReview, BookID: "b1", Text: "Great book", Rating: intPtr(5)}, true},
		{"review without rating", Post{Type: PostTypeReview, BookID: "b1", Text: "Great book"}, false},
		{"review rating too high", Post{Type: PostTypeReview, BookID: "b1", Text: "Great", Rating: intPtr(6)}, false},
		{"review rating zero", Post{Type: PostTypeReview, BookID: "b1", Text: "Bad", Rating: intPtr(0)}, false},
		{"review without text", Post{Type: PostTypeReview, BookID: "b1", Rating: intPtr(4)}, false},
		{"valid reading with page", Post{Type: PostTypeReading, BookID: "b1", Text: "On chapter 3", Page: intPtr(42)}, true},
		{"valid reading with chapter", Post{Type: PostTypeReading, BookID: "b1", Text: "Loving it", Chapter: "3"}, true},
		{"reading without page or chapter", Post{Type: PostTypeReading, BookID: "b1", Text: "Reading"}, false},
		{"unknown type", Post{Type: "like", BookID: "b1", Text: "x"}, false},
		{"missing book", Post{Type: PostTypeReview, Text: "Great", Rating: intPtr(5)}, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.post.Validate()
			if tc.ok && err != nil {
				t.Fatalf("expected valid, got %v", err)
			}
			if !tc.ok && err == nil {
				t.Fatal("expected validation error, got nil")
			}
		})
	}
}

func TestUserValidate(t *testing.T) {
	if err := (&User{Name: "Pedro", DiscordID: "123456789"}).Validate(); err != nil {
		t.Fatalf("expected valid user, got %v", err)
	}
	if err := (&User{Name: "", DiscordID: "123456789"}).Validate(); err == nil {
		t.Fatal("empty name should fail")
	}
	if err := (&User{Name: "Pedro", DiscordID: ""}).Validate(); err == nil {
		t.Fatal("empty discord id should fail")
	}
}

func TestUserValidateSocialHandles(t *testing.T) {
	cases := []struct {
		name  string
		user  User
		valid bool
	}{
		{"sem redes", User{}, true},
		{"todas preenchidas", User{Instagram: "ana.lima_1", Linkedin: "ana-júlia-123", Github: "ana-lima"}, true},
		{"instagram com url", User{Instagram: "https://instagram.com/ana"}, false},
		{"instagram longo", User{Instagram: strings.Repeat("a", 31)}, false},
		{"linkedin com barra", User{Linkedin: "in/ana"}, false},
		{"github com esquema", User{Github: "javascript:alert(1)"}, false},
		{"github começando com hífen", User{Github: "-ana"}, false},
	}
	for _, c := range cases {
		c.user.Name, c.user.DiscordID = "Ana", "1"
		if err := c.user.Validate(); (err == nil) != c.valid {
			t.Errorf("%s: err = %v, valid = %v", c.name, err, c.valid)
		}
	}
}
