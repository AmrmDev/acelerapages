package infrastructure

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"github.com/uptrace/bun"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// Integration tests for the Bun repositories. They need a migrated
// Postgres and run only when TEST_DATABASE_URL is set (CI runs them in
// the migrations job); locally: TEST_DATABASE_URL=$DATABASE_URL go test ./...
func testDB(t *testing.T) *bun.DB {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := NewDB(url)
	if err != nil {
		t.Fatalf("NewDB: %v", err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, err := db.ExecContext(context.Background(),
		`TRUNCATE users, books, suggestions, votes, posts, reading_activities CASCADE`); err != nil {
		t.Fatalf("truncate: %v", err)
	}
	return db
}

func seedUser(t *testing.T, db *bun.DB) *domain.User {
	t.Helper()
	u := &domain.User{
		Name:            "Lucas",
		DiscordID:       "discord-" + newUUID()[:8],
		DiscordUsername: "lucas",
		Role:            domain.RoleMember,
		CreatedAt:       time.Now().UTC().Truncate(time.Microsecond),
		UpdatedAt:       time.Now().UTC().Truncate(time.Microsecond),
	}
	if err := (&PostgresUsers{DB: db}).Create(context.Background(), u); err != nil {
		t.Fatalf("seed user: %v", err)
	}
	return u
}

func seedBook(t *testing.T, db *bun.DB, title string) *domain.Book {
	t.Helper()
	b := &domain.Book{
		Title:     title,
		Author:    "Autor",
		CreatedAt: time.Now().UTC().Truncate(time.Microsecond),
	}
	if err := (&PostgresBooks{DB: db}).Create(context.Background(), b); err != nil {
		t.Fatalf("seed book: %v", err)
	}
	return b
}

func TestPostgresUsersCRUD(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	users := &PostgresUsers{DB: db}

	u := seedUser(t, db)
	if u.ID == "" {
		t.Fatal("Create deve gerar o ID")
	}

	byID, err := users.FindByID(ctx, u.ID)
	if err != nil {
		t.Fatalf("FindByID: %v", err)
	}
	if byID.Name != u.Name || byID.Role != domain.RoleMember {
		t.Fatalf("FindByID devolveu %+v", byID)
	}

	if _, err := users.FindByDiscordID(ctx, u.DiscordID); err != nil {
		t.Fatalf("FindByDiscordID: %v", err)
	}

	book := seedBook(t, db, "Livro")
	u.Bio = "bio nova"
	u.CurrentlyReadingBookID = &book.ID
	u.Role = domain.RoleAdmin
	u.UpdatedAt = time.Now().UTC().Truncate(time.Microsecond)
	if err := users.Update(ctx, u); err != nil {
		t.Fatalf("Update: %v", err)
	}
	updated, err := users.FindByID(ctx, u.ID)
	if err != nil {
		t.Fatalf("FindByID pós-update: %v", err)
	}
	// Update never writes Role (issue #36): u.Role was set to admin
	// above and the stored role must still be member.
	if updated.Bio != "bio nova" || updated.Role != domain.RoleMember ||
		updated.CurrentlyReadingBookID == nil || *updated.CurrentlyReadingBookID != book.ID {
		t.Fatalf("Update não persistiu: %+v", updated)
	}
	if err := users.PromoteToAdmin(ctx, u.ID); err != nil {
		t.Fatalf("PromoteToAdmin: %v", err)
	}
	promoted, err := users.FindByID(ctx, u.ID)
	if err != nil {
		t.Fatalf("FindByID pós-promoção: %v", err)
	}
	if promoted.Role != domain.RoleAdmin {
		t.Fatalf("PromoteToAdmin não persistiu: %+v", promoted)
	}
	if err := users.PromoteToAdmin(ctx, newUUID()); !errors.Is(err, domain.ErrUserNotFound) {
		t.Fatalf("PromoteToAdmin inexistente = %v, queria ErrUserNotFound", err)
	}

	missing := &domain.User{ID: newUUID(), Name: "x", DiscordID: "y"}
	if err := users.Update(ctx, missing); !errors.Is(err, domain.ErrUserNotFound) {
		t.Fatalf("Update inexistente = %v, queria ErrUserNotFound", err)
	}
	if _, err := users.FindByID(ctx, newUUID()); !errors.Is(err, domain.ErrUserNotFound) {
		t.Fatalf("FindByID inexistente = %v, queria ErrUserNotFound", err)
	}

	if err := users.Delete(ctx, u.ID); err != nil {
		t.Fatalf("Delete: %v", err)
	}
	if _, err := users.FindByID(ctx, u.ID); !errors.Is(err, domain.ErrUserNotFound) {
		t.Fatalf("FindByID após Delete = %v, queria ErrUserNotFound", err)
	}
}

func TestPostgresBooks(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	books := &PostgresBooks{DB: db}

	b := seedBook(t, db, "Dom Casmurro")
	if _, err := books.FindByID(ctx, b.ID); err != nil {
		t.Fatalf("FindByID: %v", err)
	}
	if _, err := books.FindByTitleAuthor(ctx, "Dom Casmurro", "Autor"); err != nil {
		t.Fatalf("FindByTitleAuthor: %v", err)
	}
	if _, err := books.FindByID(ctx, newUUID()); !errors.Is(err, domain.ErrBookNotFound) {
		t.Fatalf("FindByID inexistente = %v, queria ErrBookNotFound", err)
	}
	dup := &domain.Book{Title: "Dom Casmurro", Author: "Autor", CreatedAt: time.Now().UTC()}
	if err := books.Create(ctx, dup); !errors.Is(err, domain.ErrBookExists) {
		t.Fatalf("Create duplicado = %v, queria ErrBookExists", err)
	}

	// Título e autor não diferenciam caixa.
	duna := &domain.Book{Title: "Duna", Author: "Frank Herbert", CreatedAt: time.Now().UTC()}
	if err := books.Create(ctx, duna); err != nil {
		t.Fatalf("Create Duna: %v", err)
	}
	got, err := books.FindByTitleAuthor(ctx, "duna", "frank herbert")
	if err != nil || got.ID != duna.ID {
		t.Fatalf("FindByTitleAuthor em minúsculas = %v, %v, queria o livro %s", got, err, duna.ID)
	}
	lower := &domain.Book{Title: "duna", Author: "frank herbert", CreatedAt: time.Now().UTC()}
	if err := books.Create(ctx, lower); !errors.Is(err, domain.ErrBookExists) {
		t.Fatalf("Create duna = %v, queria ErrBookExists", err)
	}
}

func TestPostgresPostsFeed(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	posts := &PostgresPosts{DB: db}

	u := seedUser(t, db)
	book1 := seedBook(t, db, "Livro 1")
	book2 := seedBook(t, db, "Livro 2")

	rating := 5
	page := 42
	older := &domain.Post{
		UserID: u.ID, BookID: book1.ID, Type: domain.PostTypeReview, Text: "ótimo",
		Rating: &rating, CreatedAt: time.Now().UTC().Add(-time.Hour).Truncate(time.Microsecond),
	}
	newer := &domain.Post{
		UserID: u.ID, BookID: book2.ID, Type: domain.PostTypeReading, Text: "lendo",
		Page: &page, CreatedAt: time.Now().UTC().Truncate(time.Microsecond),
	}
	for _, p := range []*domain.Post{older, newer} {
		if err := posts.Create(ctx, p); err != nil {
			t.Fatalf("Create: %v", err)
		}
	}

	feed, err := posts.ListFeed(ctx, "", 10, 0)
	if err != nil {
		t.Fatalf("ListFeed: %v", err)
	}
	if len(feed) != 2 || feed[0].ID != newer.ID || feed[1].ID != older.ID {
		t.Fatalf("ListFeed fora de ordem/quantidade: %+v", feed)
	}
	if feed[1].UserName != u.Name || feed[1].BookTitle != "Livro 1" || feed[1].BookAuthor != "Autor" {
		t.Fatalf("feed sem os campos denormalizados: %+v", feed[1])
	}
	if feed[1].Rating == nil || *feed[1].Rating != 5 {
		t.Fatalf("rating perdido: %+v", feed[1])
	}

	onlyReviews, err := posts.ListFeed(ctx, domain.PostTypeReview, 10, 0)
	if err != nil {
		t.Fatalf("ListFeed review: %v", err)
	}
	if len(onlyReviews) != 1 || onlyReviews[0].ID != older.ID {
		t.Fatalf("filtro por tipo falhou: %+v", onlyReviews)
	}

	byUser, err := posts.ListByUser(ctx, u.ID, domain.PostTypeReading, 10, 0)
	if err != nil {
		t.Fatalf("ListByUser: %v", err)
	}
	if len(byUser) != 1 || byUser[0].ID != newer.ID || byUser[0].Page == nil || *byUser[0].Page != 42 {
		t.Fatalf("ListByUser falhou: %+v", byUser)
	}

	paged, err := posts.ListFeed(ctx, "", 1, 1)
	if err != nil {
		t.Fatalf("ListFeed paginado: %v", err)
	}
	if len(paged) != 1 || paged[0].ID != older.ID {
		t.Fatalf("paginação falhou: %+v", paged)
	}

	n, err := posts.CountBooksRead(ctx, u.ID)
	if err != nil {
		t.Fatalf("CountBooksRead: %v", err)
	}
	if n != 1 {
		t.Fatalf("CountBooksRead = %d, queria 1", n)
	}
}

func TestPostgresSuggestions(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	suggestions := &PostgresSuggestions{DB: db}
	votes := &PostgresVotes{DB: db}

	u1 := seedUser(t, db)
	u2 := seedUser(t, db)
	book1 := seedBook(t, db, "Livro A")
	book2 := seedBook(t, db, "Livro B")
	week := domain.Week("2026-W50")

	first := &domain.Suggestion{
		BookID: book1.ID, SuggestedBy: u1.ID, Week: week, Reason: "curto",
		CreatedAt: time.Now().UTC().Truncate(time.Microsecond),
	}
	second := &domain.Suggestion{
		BookID: book2.ID, SuggestedBy: u2.ID, Week: week, Reason: "quero ler",
		CreatedAt: time.Now().UTC().Add(time.Minute).Truncate(time.Microsecond),
	}
	for _, s := range []*domain.Suggestion{first, second} {
		if err := suggestions.Create(ctx, s); err != nil {
			t.Fatalf("Create: %v", err)
		}
	}

	if err := suggestions.Create(ctx, &domain.Suggestion{
		BookID: book1.ID, SuggestedBy: u2.ID, Week: week, Reason: "duplicado",
		CreatedAt: time.Now().UTC(),
	}); !errors.Is(err, domain.ErrValidation) {
		t.Fatalf("sugestão duplicada = %v, queria ErrValidation", err)
	}

	if err := votes.Create(ctx, &domain.Vote{
		UserID: u2.ID, SuggestionID: second.ID, Week: week, CreatedAt: time.Now().UTC(),
	}); err != nil {
		t.Fatalf("voto: %v", err)
	}

	list, err := suggestions.ListByWeek(ctx, week)
	if err != nil {
		t.Fatalf("ListByWeek: %v", err)
	}
	if len(list) != 2 || list[0].ID != second.ID || list[0].VoteCount != 1 || list[1].VoteCount != 0 {
		t.Fatalf("ListByWeek ordenação/contagem falhou: %+v", list)
	}
	if list[0].Book == nil || list[0].Book.Title != "Livro B" {
		t.Fatalf("Book não carregado: %+v", list[0])
	}

	found, err := suggestions.FindByID(ctx, first.ID)
	if err != nil {
		t.Fatalf("FindByID: %v", err)
	}
	if found.Book == nil || found.Book.Title != "Livro A" || found.Week != week {
		t.Fatalf("FindByID devolveu %+v", found)
	}
	if _, err := suggestions.FindByID(ctx, newUUID()); !errors.Is(err, domain.ErrSuggestionNotFound) {
		t.Fatalf("FindByID inexistente = %v, queria ErrSuggestionNotFound", err)
	}

	empty, err := suggestions.ListByWeek(ctx, domain.Week("2026-W01"))
	if err != nil {
		t.Fatalf("ListByWeek vazio: %v", err)
	}
	if len(empty) != 0 {
		t.Fatalf("ListByWeek vazio devolveu %+v", empty)
	}
}

func TestPostgresVotes(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	votes := &PostgresVotes{DB: db}

	u := seedUser(t, db)
	s := &domain.Suggestion{
		BookID: seedBook(t, db, "Livro").ID, SuggestedBy: u.ID, Week: domain.Week("2026-W50"),
		Reason: "r", CreatedAt: time.Now().UTC(),
	}
	if err := (&PostgresSuggestions{DB: db}).Create(ctx, s); err != nil {
		t.Fatalf("sugestão: %v", err)
	}

	v := &domain.Vote{UserID: u.ID, SuggestionID: s.ID, Week: s.Week, CreatedAt: time.Now().UTC()}
	if err := votes.Create(ctx, v); err != nil {
		t.Fatalf("Create: %v", err)
	}
	if err := votes.Create(ctx, &domain.Vote{
		UserID: u.ID, SuggestionID: s.ID, Week: s.Week, CreatedAt: time.Now().UTC(),
	}); !errors.Is(err, domain.ErrAlreadyVoted) {
		t.Fatalf("voto duplicado = %v, queria ErrAlreadyVoted", err)
	}

	has, err := votes.HasVoted(ctx, u.ID, s.Week)
	if err != nil || !has {
		t.Fatalf("HasVoted = %v, %v; queria true", has, err)
	}
	has, err = votes.HasVoted(ctx, newUUID(), s.Week)
	if err != nil || has {
		t.Fatalf("HasVoted outro usuário = %v, %v; queria false", has, err)
	}

	n, err := votes.CountBySuggestion(ctx, s.ID)
	if err != nil || n != 1 {
		t.Fatalf("CountBySuggestion = %d, %v; queria 1", n, err)
	}
}

func TestPostgresActivities(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	activities := &PostgresActivities{DB: db}

	u := seedUser(t, db)
	day := time.Date(2026, 12, 9, 22, 30, 0, 0, domain.SaoPaulo)

	if err := activities.Record(ctx, u.ID, day, domain.ActivityPost); err != nil {
		t.Fatalf("Record: %v", err)
	}
	if err := activities.Record(ctx, u.ID, day, domain.ActivityPost); err != nil {
		t.Fatalf("Record repetido: %v", err)
	}
	if err := activities.Record(ctx, u.ID, day.Add(time.Hour), domain.ActivityVote); err != nil {
		t.Fatalf("Record outro tipo: %v", err)
	}
	other := time.Date(2026, 12, 10, 9, 0, 0, 0, domain.SaoPaulo)
	if err := activities.Record(ctx, u.ID, other, domain.ActivityPost); err != nil {
		t.Fatalf("Record outro dia: %v", err)
	}

	dates, err := activities.ActiveDates(ctx, u.ID)
	if err != nil {
		t.Fatalf("ActiveDates: %v", err)
	}
	want := []time.Time{
		time.Date(2026, 12, 9, 0, 0, 0, 0, domain.SaoPaulo),
		time.Date(2026, 12, 10, 0, 0, 0, 0, domain.SaoPaulo),
	}
	if len(dates) != len(want) {
		t.Fatalf("ActiveDates = %v, queria %v", dates, want)
	}
	for i := range want {
		if !dates[i].Equal(want[i]) {
			t.Fatalf("ActiveDates[%d] = %v, queria %v", i, dates[i], want[i])
		}
	}

	empty, err := activities.ActiveDates(ctx, newUUID())
	if err != nil {
		t.Fatalf("ActiveDates vazio: %v", err)
	}
	if len(empty) != 0 {
		t.Fatalf("ActiveDates vazio = %v", empty)
	}
}

func TestPostgresUsersSocialHandles(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	users := &PostgresUsers{DB: db}
	u := seedUser(t, db)

	u.Instagram, u.Linkedin, u.Github = "ana.lima", "ana-lima", "analima"
	if err := users.Update(ctx, u); err != nil {
		t.Fatalf("Update: %v", err)
	}
	got, err := users.FindByID(ctx, u.ID)
	if err != nil {
		t.Fatalf("FindByID: %v", err)
	}
	if got.Instagram != u.Instagram || got.Linkedin != u.Linkedin || got.Github != u.Github {
		t.Fatalf("redes não persistidas: %+v", got)
	}
}
