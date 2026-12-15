package application

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// In-memory fakes for the comment/like use cases. They mirror the
// repository contracts; the Postgres implementations have their own
// integration tests in infrastructure.

type fakeInteractionPosts struct {
	posts    map[string]*domain.Post
	likes    map[string]map[string]bool
	comments map[string]int
	seq      int
}

func (f *fakeInteractionPosts) Create(ctx context.Context, p *domain.Post) error {
	if p.ID == "" {
		f.seq++
		p.ID = fmt.Sprintf("fake-post-%d", f.seq)
	}
	f.posts[p.ID] = p
	return nil
}

func (f *fakeInteractionPosts) FindByID(ctx context.Context, id string) (*domain.Post, error) {
	p, ok := f.posts[id]
	if !ok {
		return nil, domain.ErrPostNotFound
	}
	return p, nil
}

func (f *fakeInteractionPosts) ListFeed(ctx context.Context, postType domain.PostType, limit, offset int) ([]*domain.Post, error) {
	return nil, nil
}

func (f *fakeInteractionPosts) ListByUser(ctx context.Context, userID string, postType domain.PostType, limit, offset int) ([]*domain.Post, error) {
	return nil, nil
}

func (f *fakeInteractionPosts) CountBooksRead(ctx context.Context, userID string) (int, error) {
	return 0, nil
}

func (f *fakeInteractionPosts) CountByUserBetween(_ context.Context, userID string, from, to time.Time) (int, error) {
	n := 0
	for _, p := range f.posts {
		if p.UserID == userID && !p.CreatedAt.Before(from) && p.CreatedAt.Before(to) {
			n++
		}
	}
	return n, nil
}

func (f *fakeInteractionPosts) LikeCounts(ctx context.Context, postIDs []string) (map[string]int, error) {
	out := map[string]int{}
	for _, id := range postIDs {
		out[id] = len(f.likes[id])
	}
	return out, nil
}

func (f *fakeInteractionPosts) CommentCounts(ctx context.Context, postIDs []string) (map[string]int, error) {
	out := map[string]int{}
	for _, id := range postIDs {
		out[id] = f.comments[id]
	}
	return out, nil
}

func (f *fakeInteractionPosts) LikedBy(ctx context.Context, userID string, postIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	for _, id := range postIDs {
		out[id] = f.likes[id][userID]
	}
	return out, nil
}

type fakeComments struct {
	byID map[string]*domain.PostComment
	seq  int
}

func (f *fakeComments) Create(ctx context.Context, c *domain.PostComment) error {
	f.seq++
	c.ID = "c" + string(rune('0'+f.seq))
	f.byID[c.ID] = c
	return nil
}

func (f *fakeComments) ListByPost(ctx context.Context, postID string) ([]*domain.PostComment, error) {
	var out []*domain.PostComment
	for _, c := range f.byID {
		if c.PostID == postID {
			out = append(out, c)
		}
	}
	return out, nil
}

func (f *fakeComments) FindByID(ctx context.Context, id string) (*domain.PostComment, error) {
	c, ok := f.byID[id]
	if !ok {
		return nil, domain.ErrCommentNotFound
	}
	return c, nil
}

func (f *fakeComments) Delete(ctx context.Context, id string) error {
	delete(f.byID, id)
	return nil
}

type fakePostLikes struct {
	likes map[string]map[string]bool
}

func (f *fakePostLikes) Like(ctx context.Context, postID, userID string) error {
	if f.likes[postID] == nil {
		f.likes[postID] = map[string]bool{}
	}
	f.likes[postID][userID] = true
	return nil
}

func (f *fakePostLikes) Unlike(ctx context.Context, postID, userID string) error {
	delete(f.likes[postID], userID)
	return nil
}

type fakeInteractionUsers struct {
	users map[string]*domain.User
}

func (f *fakeInteractionUsers) Create(ctx context.Context, u *domain.User) error { return nil }
func (f *fakeInteractionUsers) Update(ctx context.Context, u *domain.User) error { return nil }
func (f *fakeInteractionUsers) Delete(ctx context.Context, id string) error      { return nil }
func (f *fakeInteractionUsers) PromoteToAdmin(ctx context.Context, id string) error {
	if u, ok := f.users[id]; ok {
		u.Role = domain.RoleAdmin
		return nil
	}
	return domain.ErrUserNotFound
}
func (f *fakeInteractionUsers) FindByID(ctx context.Context, id string) (*domain.User, error) {
	u, ok := f.users[id]
	if !ok {
		return nil, domain.ErrUserNotFound
	}
	return u, nil
}
func (f *fakeInteractionUsers) FindByDiscordID(ctx context.Context, discordID string) (*domain.User, error) {
	return nil, domain.ErrUserNotFound
}

func newInteractionService() (*PostService, *fakeInteractionPosts, *fakeComments, *fakePostLikes) {
	posts := &fakeInteractionPosts{
		posts:    map[string]*domain.Post{"p1": {ID: "p1"}, "p2": {ID: "p2"}},
		likes:    map[string]map[string]bool{},
		comments: map[string]int{},
	}
	comments := &fakeComments{byID: map[string]*domain.PostComment{}}
	likes := &fakePostLikes{likes: posts.likes}
	svc := &PostService{
		Posts:    posts,
		Comments: comments,
		Likes:    likes,
		Users: &fakeInteractionUsers{users: map[string]*domain.User{
			"u1":    {ID: "u1", Name: "Ana", Role: domain.RoleMember},
			"u2":    {ID: "u2", Name: "Beto", Role: domain.RoleMember},
			"admin": {ID: "admin", Name: "Ada", Role: domain.RoleAdmin},
		}},
		Now: func() time.Time { return time.Date(2026, 12, 11, 3, 0, 0, 0, time.UTC) },
	}
	return svc, posts, comments, likes
}

func TestAddComment(t *testing.T) {
	ctx := context.Background()
	svc, _, comments, _ := newInteractionService()

	c, err := svc.AddComment(ctx, "u1", "p1", "  ótimo livro! ")
	if err != nil {
		t.Fatalf("AddComment = %v", err)
	}
	if c.Body != "ótimo livro!" || c.AuthorName != "Ana" || c.PostID != "p1" {
		t.Fatalf("comentário devolvido: %+v", c)
	}
	if len(comments.byID) != 1 {
		t.Fatalf("comentário não guardado: %+v", comments.byID)
	}

	for name, body := range map[string]string{
		"vazio":        "   ",
		"longo demais": strings.Repeat("x", domain.MaxCommentBody+1),
	} {
		if _, err := svc.AddComment(ctx, "u1", "p1", body); !errors.Is(err, domain.ErrValidation) {
			t.Fatalf("%s: AddComment = %v, queria ErrValidation", name, err)
		}
	}
	if _, err := svc.AddComment(ctx, "u1", "inexistente", "ok"); !errors.Is(err, domain.ErrPostNotFound) {
		t.Fatalf("post inexistente: AddComment = %v, queria ErrPostNotFound", err)
	}
}

func TestDeleteComment(t *testing.T) {
	ctx := context.Background()
	svc, _, comments, _ := newInteractionService()

	mine, _ := svc.AddComment(ctx, "u1", "p1", "meu")
	other, _ := svc.AddComment(ctx, "u2", "p1", "dele")

	// Outro membro não pode excluir.
	if err := svc.DeleteComment(ctx, "u2", "p1", mine.ID); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("outro membro: DeleteComment = %v, queria ErrForbidden", err)
	}
	// Admin pode excluir o comentário de qualquer um.
	if err := svc.DeleteComment(ctx, "admin", "p1", other.ID); err != nil {
		t.Fatalf("admin: DeleteComment = %v", err)
	}
	// O autor pode excluir o próprio.
	if err := svc.DeleteComment(ctx, "u1", "p1", mine.ID); err != nil {
		t.Fatalf("autor: DeleteComment = %v", err)
	}
	if len(comments.byID) != 0 {
		t.Fatalf("comentários restantes: %+v", comments.byID)
	}
	// Comentário inexistente e comentário de outro post são 404.
	if err := svc.DeleteComment(ctx, "u1", "p1", "nada"); !errors.Is(err, domain.ErrCommentNotFound) {
		t.Fatalf("inexistente: DeleteComment = %v, queria ErrCommentNotFound", err)
	}
	again, _ := svc.AddComment(ctx, "u1", "p1", "de novo")
	if err := svc.DeleteComment(ctx, "u1", "p2", again.ID); !errors.Is(err, domain.ErrCommentNotFound) {
		t.Fatalf("outro post: DeleteComment = %v, queria ErrCommentNotFound", err)
	}
}

func TestLikeUnlikeIdempotent(t *testing.T) {
	ctx := context.Background()
	svc, posts, _, _ := newInteractionService()

	if err := svc.LikePost(ctx, "u1", "p1"); err != nil {
		t.Fatalf("LikePost = %v", err)
	}
	if err := svc.LikePost(ctx, "u1", "p1"); err != nil {
		t.Fatalf("curtir duas vezes = %v", err)
	}
	if n := len(posts.likes["p1"]); n != 1 {
		t.Fatalf("curtida duplicada: %d", n)
	}
	if err := svc.UnlikePost(ctx, "u1", "p1"); err != nil {
		t.Fatalf("UnlikePost = %v", err)
	}
	// Descurtir sem ter curtido não dá erro.
	if err := svc.UnlikePost(ctx, "u1", "p1"); err != nil {
		t.Fatalf("descurtir sem curtida = %v", err)
	}
	if err := svc.LikePost(ctx, "u1", "inexistente"); !errors.Is(err, domain.ErrPostNotFound) {
		t.Fatalf("post inexistente: LikePost = %v, queria ErrPostNotFound", err)
	}
}

func TestGetPostEnrichesCounts(t *testing.T) {
	ctx := context.Background()
	svc, posts, _, _ := newInteractionService()

	posts.likes["p1"] = map[string]bool{"u1": true, "u2": true}
	posts.comments["p1"] = 3

	got, err := svc.GetPost(ctx, "p1", "u1")
	if err != nil {
		t.Fatalf("GetPost = %v", err)
	}
	if got.LikeCount != 2 || got.CommentCount != 3 || !got.LikedByMe {
		t.Fatalf("contagens erradas: %+v", got)
	}
	other, err := svc.GetPost(ctx, "p1", "u2")
	if err != nil {
		t.Fatalf("GetPost outro viewer = %v", err)
	}
	if !other.LikedByMe {
		t.Fatalf("u2 curtiu e LikedByMe é false: %+v", other)
	}
	anon, err := svc.GetPost(ctx, "p1", "")
	if err != nil {
		t.Fatalf("GetPost anônimo = %v", err)
	}
	if anon.LikedByMe {
		t.Fatalf("anônimo com LikedByMe true: %+v", anon)
	}
	if _, err := svc.GetPost(ctx, "inexistente", "u1"); !errors.Is(err, domain.ErrPostNotFound) {
		t.Fatalf("post inexistente: GetPost = %v, queria ErrPostNotFound", err)
	}
}
