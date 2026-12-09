package domain

import (
	"strconv"
)

// DiscordUser is the profile returned by the Discord API
// (GET /users/@me): id is the snowflake, username is the unique handle,
// global_name is the display name (may be empty), avatar is the avatar
// hash (empty when the user has no custom avatar).
type DiscordUser struct {
	ID         string `json:"id"`
	Username   string `json:"username"`
	GlobalName string `json:"global_name"`
	Avatar     string `json:"avatar"`
}

// DisplayName is the name shown in the app: the Discord display name
// when set, otherwise the username.
func (u *DiscordUser) DisplayName() string {
	if u.GlobalName != "" {
		return u.GlobalName
	}
	return u.Username
}

// AvatarURL returns the CDN URL of the user's avatar. Users without a
// custom avatar get one of Discord's six default avatars, picked from
// the snowflake the same way Discord does.
func (u *DiscordUser) AvatarURL() string {
	if u.Avatar != "" {
		return "https://cdn.discordapp.com/avatars/" + u.ID + "/" + u.Avatar + ".png"
	}
	id, err := strconv.ParseInt(u.ID, 10, 64)
	if err != nil {
		id = 0
	}
	return "https://cdn.discordapp.com/embed/avatars/" + strconv.FormatInt((id>>22)%6, 10) + ".png"
}
