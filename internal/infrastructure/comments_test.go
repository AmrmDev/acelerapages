package infrastructure

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// Integration tests for comments and likes. Like the other repository
// tests, they need a migrated Postgres and run only when
// TEST_DATABASE_URL is set.
func TestPostgresCommentsLikes(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	posts := &PostgresPosts{DB: db}
	comments := &PostgresComments{DB: db}
	likes := &PostgresPostLikes{DB: db}

	u1 := seedUser(t, db)
	u2 := seedUser(t, db)
	book := seedBook(t, db, "Livro com comentários")
	rating := 5
	p := &domain.Post{
		UserID: u1.ID, BookID: book.ID, Type: domain.PostTypeReview, Text: "ótimo",
		Rating: &rating, CreatedAt: time.Now().UTC().Truncate(time.Microsecond),
	}
	if err := posts.Create(ctx, p); err != nil {
		t.Fatalf("Create post: %v", err)
	}

	// Comments: oldest first, with the author's name.
	older := &domain.PostComment{
		PostID: p.ID, AuthorID: u2.ID, Body: "primeiro",
		CreatedAt: time.Now().UTC().Add(-time.Minute).Truncate(time.Microsecond),
	}
	newer := &domain.PostComment{
		PostID: p.ID, AuthorID: u1.ID, Body: "segundo",
		CreatedAt: time.Now().UTC().Truncate(time.Microsecond),
	}
	for _, c := range []*domain.PostComment{older, newer} {
		if err := comments.Create(ctx, c); err != nil {
			t.Fatalf("Create comment: %v", err)
		}
	}
	list, err := comments.ListByPost(ctx, p.ID)
	if err != nil {
		t.Fatalf("ListByPost: %v", err)
	}
	if len(list) != 2 || list[0].ID != older.ID || list[1].ID != newer.ID {
		t.Fatalf("ListByPost fora de ordem/quantidade: %+v", list)
	}
	if list[0].AuthorName != u2.Name {
		t.Fatalf("autor não carregado: %+v", list[0])
	}
	if _, err := comments.FindByID(ctx, newUUID()); !errors.Is(err, domain.ErrCommentNotFound) {
		t.Fatalf("FindByID inexistente = %v, queria ErrCommentNotFound", err)
	}
	if err := comments.Delete(ctx, older.ID); err != nil {
		t.Fatalf("Delete: %v", err)
	}
	after, err := comments.ListByPost(ctx, p.ID)
	if err != nil || len(after) != 1 || after[0].ID != newer.ID {
		t.Fatalf("ListByPost pós-delete = %+v, %v", after, err)
	}

	// Likes: idempotent on both sides.
	if err := likes.Like(ctx, p.ID, u1.ID); err != nil {
		t.Fatalf("Like: %v", err)
	}
	if err := likes.Like(ctx, p.ID, u1.ID); err != nil {
		t.Fatalf("curtir duas vezes = %v", err)
	}
	if err := likes.Like(ctx, p.ID, u2.ID); err != nil {
		t.Fatalf("Like u2: %v", err)
	}
	counts, err := posts.LikeCounts(ctx, []string{p.ID, newUUID()})
	if err != nil {
		t.Fatalf("LikeCounts: %v", err)
	}
	if counts[p.ID] != 2 {
		t.Fatalf("LikeCounts = %v, queria 2 para o post", counts)
	}
	liked, err := posts.LikedBy(ctx, u1.ID, []string{p.ID})
	if err != nil || !liked[p.ID] {
		t.Fatalf("LikedBy u1 = %v, %v; queria true", liked, err)
	}
	liked, err = posts.LikedBy(ctx, newUUID(), []string{p.ID})
	if err != nil || liked[p.ID] {
		t.Fatalf("LikedBy estranho = %v, %v; queria false", liked, err)
	}
	if err := likes.Unlike(ctx, p.ID, u1.ID); err != nil {
		t.Fatalf("Unlike: %v", err)
	}
	if err := likes.Unlike(ctx, p.ID, u1.ID); err != nil {
		t.Fatalf("descurtir sem curtida = %v", err)
	}
	counts, err = posts.LikeCounts(ctx, []string{p.ID})
	if err != nil || counts[p.ID] != 1 {
		t.Fatalf("LikeCounts pós-unlike = %v, %v; queria 1", counts, err)
	}

	// Counts on the post itself.
	commentCounts, err := posts.CommentCounts(ctx, []string{p.ID})
	if err != nil || commentCounts[p.ID] != 1 {
		t.Fatalf("CommentCounts = %v, %v; queria 1", commentCounts, err)
	}
	found, err := posts.FindByID(ctx, p.ID)
	if err != nil {
		t.Fatalf("FindByID: %v", err)
	}
	if found.Text != "ótimo" || found.UserName != u1.Name || found.BookTitle != "Livro com comentários" {
		t.Fatalf("FindByID devolveu %+v", found)
	}
	if _, err := posts.FindByID(ctx, newUUID()); !errors.Is(err, domain.ErrPostNotFound) {
		t.Fatalf("FindByID inexistente = %v, queria ErrPostNotFound", err)
	}
}
