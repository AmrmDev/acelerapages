package domain

import "testing"

func TestDiscordUserDisplayName(t *testing.T) {
	if got := (&DiscordUser{Username: "pedro", GlobalName: "Pedro Amorim"}).DisplayName(); got != "Pedro Amorim" {
		t.Fatalf("expected global name, got %q", got)
	}
	if got := (&DiscordUser{Username: "pedro", GlobalName: ""}).DisplayName(); got != "pedro" {
		t.Fatalf("expected username fallback, got %q", got)
	}
}

func TestDiscordUserAvatarURL(t *testing.T) {
	u := &DiscordUser{ID: "123456789", Username: "pedro", Avatar: "a_abc123"}
	want := "https://cdn.discordapp.com/avatars/123456789/a_abc123.png"
	if got := u.AvatarURL(); got != want {
		t.Fatalf("expected %q, got %q", want, got)
	}
	// No custom avatar: one of Discord's six default avatars, picked
	// from the snowflake ((id >> 22) % 6).
	u = &DiscordUser{ID: "123456789", Username: "pedro", Avatar: ""}
	// 123456789 >> 22 = 29; 29 % 6 = 5.
	want = "https://cdn.discordapp.com/embed/avatars/5.png"
	if got := u.AvatarURL(); got != want {
		t.Fatalf("expected %q, got %q", want, got)
	}
	// Unparseable id falls back to default avatar 0.
	u = &DiscordUser{ID: "not-a-snowflake", Username: "pedro", Avatar: ""}
	want = "https://cdn.discordapp.com/embed/avatars/0.png"
	if got := u.AvatarURL(); got != want {
		t.Fatalf("expected %q, got %q", want, got)
	}
}
