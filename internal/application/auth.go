package application

import (
	"context"
	"strings"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// AuthService handles registration (invite-gated) and login.
type AuthService struct {
	Users   UserRepository
	Invites InviteRepository
	Hasher  PasswordHasher
	Tokens  TokenIssuer
	Now     func() time.Time // injectable clock; defaults to time.Now
}

func (s *AuthService) now() time.Time {
	if s.Now != nil {
		return s.Now()
	}
	return time.Now().UTC()
}

// Register creates a user with a valid, unused invite code. The code is
// consumed for that user; if consumption fails (e.g. a concurrent use won
// the race), the created user is removed again.
func (s *AuthService) Register(ctx context.Context, inviteCode, name, email, password string) (*domain.User, string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	if err := domain.ValidatePassword(password); err != nil {
		return nil, "", err
	}
	invite, err := s.Invites.FindByCode(ctx, strings.TrimSpace(inviteCode))
	if err != nil {
		return nil, "", domain.ErrInvalidInvite
	}
	if err := invite.Usable(s.now()); err != nil {
		return nil, "", err
	}
	if existing, err := s.Users.FindByEmail(ctx, email); err == nil && existing != nil {
		return nil, "", domain.ErrEmailTaken
	}
	user := &domain.User{
		Name:      strings.TrimSpace(name),
		Email:     email,
		Role:      domain.RoleMember,
		CreatedAt: s.now(),
		UpdatedAt: s.now(),
	}
	if err := user.Validate(); err != nil {
		return nil, "", err
	}
	hash, err := s.Hasher.Hash(password)
	if err != nil {
		return nil, "", err
	}
	user.PasswordHash = hash
	if err := s.Users.Create(ctx, user); err != nil {
		return nil, "", err
	}
	if err := s.Invites.Consume(ctx, invite.Code, user.ID); err != nil {
		_ = s.Users.Delete(ctx, user.ID)
		return nil, "", err
	}
	token, err := s.Tokens.Issue(user.ID)
	if err != nil {
		return nil, "", err
	}
	return user, token, nil
}

// Login verifies credentials and issues a token.
func (s *AuthService) Login(ctx context.Context, email, password string) (*domain.User, string, error) {
	user, err := s.Users.FindByEmail(ctx, strings.ToLower(strings.TrimSpace(email)))
	if err != nil {
		return nil, "", domain.ErrInvalidCredentials
	}
	if err := s.Hasher.Compare(user.PasswordHash, password); err != nil {
		return nil, "", domain.ErrInvalidCredentials
	}
	token, err := s.Tokens.Issue(user.ID)
	if err != nil {
		return nil, "", err
	}
	return user, token, nil
}
