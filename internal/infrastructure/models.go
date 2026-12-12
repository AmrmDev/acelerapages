package infrastructure

import (
	"errors"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/uptrace/bun"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// The row models below mirror the SQL schema and carry the Bun tags. The
// domain stays free of ORM concerns; repositories map row <-> domain.

type userRow struct {
	bun.BaseModel `bun:"table:users,alias:user"`

	ID                     string    `bun:"id,pk"`
	Name                   string    `bun:"name"`
	DiscordID              string    `bun:"discord_id"`
	DiscordUsername        string    `bun:"discord_username"`
	AvatarHash             string    `bun:"avatar_hash"`
	Bio                    string    `bun:"bio"`
	PhotoURL               string    `bun:"photo_url"`
	Instagram              string    `bun:"instagram"`
	Linkedin               string    `bun:"linkedin"`
	Github                 string    `bun:"github"`
	CurrentlyReadingBookID *string   `bun:"currently_reading_book_id"`
	Role                   string    `bun:"role"`
	CreatedAt              time.Time `bun:"created_at"`
	UpdatedAt              time.Time `bun:"updated_at"`
}

func userRowFromDomain(u *domain.User) *userRow {
	return &userRow{
		ID:                     u.ID,
		Name:                   u.Name,
		DiscordID:              u.DiscordID,
		DiscordUsername:        u.DiscordUsername,
		AvatarHash:             u.AvatarHash,
		Bio:                    u.Bio,
		PhotoURL:               u.PhotoURL,
		Instagram:              u.Instagram,
		Linkedin:               u.Linkedin,
		Github:                 u.Github,
		CurrentlyReadingBookID: u.CurrentlyReadingBookID,
		Role:                   string(u.Role),
		CreatedAt:              u.CreatedAt,
		UpdatedAt:              u.UpdatedAt,
	}
}

func (r *userRow) toDomain() *domain.User {
	return &domain.User{
		ID:                     r.ID,
		Name:                   r.Name,
		DiscordID:              r.DiscordID,
		DiscordUsername:        r.DiscordUsername,
		AvatarHash:             r.AvatarHash,
		Bio:                    r.Bio,
		PhotoURL:               r.PhotoURL,
		Instagram:              r.Instagram,
		Linkedin:               r.Linkedin,
		Github:                 r.Github,
		CurrentlyReadingBookID: r.CurrentlyReadingBookID,
		Role:                   domain.Role(r.Role),
		CreatedAt:              r.CreatedAt,
		UpdatedAt:              r.UpdatedAt,
	}
}

type bookRow struct {
	bun.BaseModel `bun:"table:books,alias:book"`

	ID        string    `bun:"id,pk"`
	Title     string    `bun:"title"`
	Author    string    `bun:"author"`
	CoverURL  string    `bun:"cover_url"`
	Synopsis  string    `bun:"synopsis"`
	PDFURL    string    `bun:"pdf_url"`
	Source    string    `bun:"source"`
	CreatedAt time.Time `bun:"created_at"`
}

func bookRowFromDomain(b *domain.Book) *bookRow {
	return &bookRow{
		ID:        b.ID,
		Title:     b.Title,
		Author:    b.Author,
		CoverURL:  b.CoverURL,
		Synopsis:  b.Synopsis,
		PDFURL:    b.PDFURL,
		Source:    b.Source,
		CreatedAt: b.CreatedAt,
	}
}

func (r *bookRow) toDomain() *domain.Book {
	return &domain.Book{
		ID:        r.ID,
		Title:     r.Title,
		Author:    r.Author,
		CoverURL:  r.CoverURL,
		Synopsis:  r.Synopsis,
		PDFURL:    r.PDFURL,
		Source:    r.Source,
		CreatedAt: r.CreatedAt,
	}
}

type postRow struct {
	bun.BaseModel `bun:"table:posts,alias:post"`

	ID        string    `bun:"id,pk"`
	UserID    string    `bun:"user_id"`
	BookID    string    `bun:"book_id"`
	Type      string    `bun:"type"`
	Text      string    `bun:"text"`
	Rating    *int      `bun:"rating"`
	Page      *int      `bun:"page"`
	Chapter   string    `bun:"chapter"`
	CreatedAt time.Time `bun:"created_at"`

	User *userRow `bun:"rel:belongs-to,join:user_id=id"`
	Book *bookRow `bun:"rel:belongs-to,join:book_id=id"`
}

func postRowFromDomain(p *domain.Post) *postRow {
	return &postRow{
		ID:        p.ID,
		UserID:    p.UserID,
		BookID:    p.BookID,
		Type:      string(p.Type),
		Text:      p.Text,
		Rating:    p.Rating,
		Page:      p.Page,
		Chapter:   p.Chapter,
		CreatedAt: p.CreatedAt,
	}
}

func (r *postRow) toDomain() *domain.Post {
	out := &domain.Post{
		ID:        r.ID,
		UserID:    r.UserID,
		BookID:    r.BookID,
		Type:      domain.PostType(r.Type),
		Text:      r.Text,
		Rating:    r.Rating,
		Page:      r.Page,
		Chapter:   r.Chapter,
		CreatedAt: r.CreatedAt,
	}
	if r.User != nil {
		out.UserName = r.User.Name
	}
	if r.Book != nil {
		out.BookTitle = r.Book.Title
		out.BookAuthor = r.Book.Author
	}
	return out
}

type postCommentRow struct {
	bun.BaseModel `bun:"table:post_comments,alias:comment"`

	ID        string    `bun:"id,pk"`
	PostID    string    `bun:"post_id"`
	AuthorID  string    `bun:"author_id"`
	Body      string    `bun:"body"`
	CreatedAt time.Time `bun:"created_at"`

	User *userRow `bun:"rel:belongs-to,join:author_id=id"`
}

func postCommentRowFromDomain(c *domain.PostComment) *postCommentRow {
	return &postCommentRow{
		ID:        c.ID,
		PostID:    c.PostID,
		AuthorID:  c.AuthorID,
		Body:      c.Body,
		CreatedAt: c.CreatedAt,
	}
}

func (r *postCommentRow) toDomain() *domain.PostComment {
	out := &domain.PostComment{
		ID:        r.ID,
		PostID:    r.PostID,
		AuthorID:  r.AuthorID,
		Body:      r.Body,
		CreatedAt: r.CreatedAt,
	}
	if r.User != nil {
		out.AuthorName = r.User.Name
	}
	return out
}

type postLikeRow struct {
	bun.BaseModel `bun:"table:post_likes,alias:like"`

	PostID    string    `bun:"post_id,pk"`
	UserID    string    `bun:"user_id,pk"`
	CreatedAt time.Time `bun:"created_at"`
}

type suggestionRow struct {
	bun.BaseModel `bun:"table:suggestions,alias:suggestion"`

	ID          string    `bun:"id,pk"`
	BookID      string    `bun:"book_id"`
	SuggestedBy string    `bun:"suggested_by"`
	Week        string    `bun:"week"`
	Reason      string    `bun:"reason"`
	CreatedAt   time.Time `bun:"created_at"`
	VoteCount   int       `bun:"vote_count,scanonly"`

	Book *bookRow `bun:"rel:belongs-to,join:book_id=id"`
}

func (r *suggestionRow) toDomain() *domain.Suggestion {
	out := &domain.Suggestion{
		ID:          r.ID,
		BookID:      r.BookID,
		SuggestedBy: r.SuggestedBy,
		Week:        domain.Week(r.Week),
		Reason:      r.Reason,
		VoteCount:   r.VoteCount,
		CreatedAt:   r.CreatedAt,
	}
	if r.Book != nil {
		out.Book = r.Book.toDomain()
	}
	return out
}

type voteRow struct {
	bun.BaseModel `bun:"table:votes,alias:vote"`

	ID           string    `bun:"id,pk"`
	UserID       string    `bun:"user_id"`
	SuggestionID string    `bun:"suggestion_id"`
	Week         string    `bun:"week"`
	CreatedAt    time.Time `bun:"created_at"`
}

type activityRow struct {
	bun.BaseModel `bun:"table:reading_activities,alias:activity"`

	ID           string    `bun:"id,pk"`
	UserID       string    `bun:"user_id"`
	ActivityDate time.Time `bun:"activity_date"`
	ActivityType string    `bun:"activity_type"`
	CreatedAt    time.Time `bun:"created_at,nullzero"`
}

// isUniqueViolation reports whether err is a Postgres unique violation
// (23505), used to translate duplicate suggestions and votes.
func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}
