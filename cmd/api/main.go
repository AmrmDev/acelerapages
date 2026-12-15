package main

import (
	"context"
	"log"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/AmrmDev/acelerapages/internal/application"
	"github.com/AmrmDev/acelerapages/internal/infrastructure"
	httptransport "github.com/AmrmDev/acelerapages/internal/transport/http"
)

func main() {
	cfg, err := infrastructure.LoadConfig()
	if err != nil {
		log.Fatalf("config: %v", err)
	}
	discordCfg, err := infrastructure.LoadDiscordConfig()
	if err != nil {
		log.Fatalf("config: %v", err)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	db, err := infrastructure.NewDB(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database: %v", err)
	}
	defer db.Close()
	if err := db.PingContext(ctx); err != nil {
		log.Fatalf("database ping: %v", err)
	}

	users := &infrastructure.PostgresUsers{DB: db}
	books := &infrastructure.PostgresBooks{DB: db}
	suggestions := &infrastructure.PostgresSuggestions{DB: db}
	votes := &infrastructure.PostgresVotes{DB: db}
	posts := &infrastructure.PostgresPosts{DB: db}
	activities := &infrastructure.PostgresActivities{DB: db}
	comments := &infrastructure.PostgresComments{DB: db}
	postLikes := &infrastructure.PostgresPostLikes{DB: db}

	// Request and audit logs go to stdout as JSON so the Railway
	// dashboard can collect them; boot and shutdown logs keep using
	// the standard log.
	requestLogger := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	tokens := infrastructure.NewJWTIssuer(cfg.JWTSecret)
	discord := infrastructure.NewDiscordAPI(discordCfg.ClientID, discordCfg.ClientSecret, discordCfg.RedirectURI)

	handler := &httptransport.Handler{
		Auth: &application.AuthService{
			Users:           users,
			Discord:         discord,
			GuildID:         discordCfg.GuildID,
			StateSecret:     []byte(cfg.OAuthStateSecret),
			Tokens:          tokens,
			AdminDiscordIDs: discordCfg.AdminDiscordIDs,
			Logger:          requestLogger,
		},
		Profiles: &application.ProfileService{Users: users, Books: books, Posts: posts, Activities: activities},
		Posts:    &application.PostService{Posts: posts, Books: books, Activities: activities, Users: users, Comments: comments, Likes: postLikes},
		Books:    &application.BookService{Books: books, Suggestions: suggestions, Votes: votes, Activities: activities},
		Streaks:  &application.StreakService{Activities: activities},
		// Session and OAuth-state cookies are Secure by default
		// (COOKIE_SECURE, true unless set to false for local HTTP dev).
		CookieSecure: cfg.CookieSecure,
		Logger:       requestLogger,
	}

	server := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      httptransport.NewServer(handler, tokens, requestLogger),
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 10 * time.Second,
		// Fecha conexão keep-alive ociosa em 120s em vez de segurar
		// o socket para sempre (issue #46).
		IdleTimeout: 120 * time.Second,
	}

	go func() {
		log.Printf("acelerapages api listening on :%s", cfg.Port)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("server: %v", err)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := server.Shutdown(shutdownCtx); err != nil {
		log.Printf("shutdown: %v", err)
	}
	log.Println("server stopped")
}
