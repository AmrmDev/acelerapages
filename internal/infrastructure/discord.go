package infrastructure

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// DiscordAPI implements application.DiscordClient against the real Discord
// API. BaseURL defaults to https://discord.com/api and can be pointed at
// a test server.
type DiscordAPI struct {
	ClientID     string
	ClientSecret string
	RedirectURI  string
	HTTP         *http.Client
	BaseURL      string
}

// NewDiscordAPI builds a client with a 10s HTTP timeout.
func NewDiscordAPI(clientID, clientSecret, redirectURI string) *DiscordAPI {
	return &DiscordAPI{
		ClientID:     clientID,
		ClientSecret: clientSecret,
		RedirectURI:  redirectURI,
		HTTP:         &http.Client{Timeout: 10 * time.Second},
		BaseURL:      "https://discord.com/api",
	}
}

// AuthorizeURL builds the URL the browser is sent to for login. The
// PKCE code challenge (S256, issue #42) binds the authorization code
// to the browser that started the login: only whoever holds the
// matching verifier can exchange the code.
func (d *DiscordAPI) AuthorizeURL(state, codeChallenge string) string {
	q := url.Values{
		"client_id":             {d.ClientID},
		"redirect_uri":          {d.RedirectURI},
		"response_type":         {"code"},
		"scope":                 {"identify guilds"},
		"state":                 {state},
		"code_challenge":        {codeChallenge},
		"code_challenge_method": {"S256"},
	}
	return "https://discord.com/oauth2/authorize?" + q.Encode()
}

type tokenResponse struct {
	AccessToken string `json:"access_token"`
}

// ExchangeCode swaps an authorization code for a user access token.
func (d *DiscordAPI) ExchangeCode(ctx context.Context, code, codeVerifier string) (string, error) {
	form := url.Values{
		"client_id":     {d.ClientID},
		"client_secret": {d.ClientSecret},
		"grant_type":    {"authorization_code"},
		"code":          {code},
		"redirect_uri":  {d.RedirectURI},
		"code_verifier": {codeVerifier},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, d.BaseURL+"/oauth2/token", strings.NewReader(form.Encode()))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	var tok tokenResponse
	if err := d.do(req, &tok); err != nil {
		return "", err
	}
	if tok.AccessToken == "" {
		return "", errors.New("discord returned no access token")
	}
	return tok.AccessToken, nil
}

// GetUser returns the Discord profile of the access-token owner.
func (d *DiscordAPI) GetUser(ctx context.Context, accessToken string) (*domain.DiscordUser, error) {
	req, err := d.authorizedRequest(ctx, http.MethodGet, d.BaseURL+"/users/@me", accessToken)
	if err != nil {
		return nil, err
	}
	var u domain.DiscordUser
	if err := d.do(req, &u); err != nil {
		return nil, err
	}
	if u.ID == "" {
		return nil, errors.New("discord returned no user id")
	}
	return &u, nil
}

type guildResponse struct {
	ID string `json:"id"`
}

// GetGuilds returns the ids of the guilds the access-token owner is in.
func (d *DiscordAPI) GetGuilds(ctx context.Context, accessToken string) ([]string, error) {
	req, err := d.authorizedRequest(ctx, http.MethodGet, d.BaseURL+"/users/@me/guilds", accessToken)
	if err != nil {
		return nil, err
	}
	var guilds []guildResponse
	if err := d.do(req, &guilds); err != nil {
		return nil, err
	}
	ids := make([]string, 0, len(guilds))
	for _, g := range guilds {
		ids = append(ids, g.ID)
	}
	return ids, nil
}

func (d *DiscordAPI) authorizedRequest(ctx context.Context, method, url, accessToken string) (*http.Request, error) {
	req, err := http.NewRequestWithContext(ctx, method, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+accessToken)
	return req, nil
}

// do performs the request, fails on non-2xx, and decodes the JSON body.
func (d *DiscordAPI) do(req *http.Request, out any) error {
	client := d.HTTP
	if client == nil {
		client = http.DefaultClient
	}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("discord api: %s: %s", resp.Status, strings.TrimSpace(string(body)))
	}
	return json.Unmarshal(body, out)
}
