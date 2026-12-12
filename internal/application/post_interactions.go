package application

import (
	"context"
	"strings"

	"github.com/AmrmDev/acelerapages/internal/domain"
)

// Comments and likes on posts (#55). The post itself must exist for every
// operation below; a missing post is ErrPostNotFound (404).

// GetPost returns one post with its like/comment counts, and liked_by_me
// for the viewer (viewerID may be "" for an anonymous view, which is
// never liked).
func (s *PostService) GetPost(ctx context.Context, postID, viewerID string) (*domain.Post, error) {
	post, err := s.Posts.FindByID(ctx, postID)
	if err != nil {
		return nil, err
	}
	if err := s.enrich(ctx, viewerID, []*domain.Post{post}); err != nil {
		return nil, err
	}
	return post, nil
}

// ListFeedForViewer is ListFeed with like/comment counts and liked_by_me
// filled in for the viewer.
func (s *PostService) ListFeedForViewer(ctx context.Context, viewerID string, postType domain.PostType, limit, offset int) ([]*domain.Post, error) {
	posts, err := s.ListFeed(ctx, postType, limit, offset)
	if err != nil {
		return nil, err
	}
	if err := s.enrich(ctx, viewerID, posts); err != nil {
		return nil, err
	}
	return posts, nil
}

// enrich fills LikeCount, CommentCount and LikedByMe on posts already
// loaded from the repository.
func (s *PostService) enrich(ctx context.Context, viewerID string, posts []*domain.Post) error {
	if len(posts) == 0 {
		return nil
	}
	ids := make([]string, 0, len(posts))
	for _, p := range posts {
		ids = append(ids, p.ID)
	}
	likes, err := s.Posts.LikeCounts(ctx, ids)
	if err != nil {
		return err
	}
	comments, err := s.Posts.CommentCounts(ctx, ids)
	if err != nil {
		return err
	}
	liked := map[string]bool{}
	if viewerID != "" {
		liked, err = s.Posts.LikedBy(ctx, viewerID, ids)
		if err != nil {
			return err
		}
	}
	for _, p := range posts {
		p.LikeCount = likes[p.ID]
		p.CommentCount = comments[p.ID]
		p.LikedByMe = liked[p.ID]
	}
	return nil
}

// ListComments returns a post's comments, oldest first.
func (s *PostService) ListComments(ctx context.Context, postID string) ([]*domain.PostComment, error) {
	if _, err := s.Posts.FindByID(ctx, postID); err != nil {
		return nil, err
	}
	return s.Comments.ListByPost(ctx, postID)
}

// AddComment validates and stores a comment on a post.
func (s *PostService) AddComment(ctx context.Context, userID, postID, body string) (*domain.PostComment, error) {
	if _, err := s.Posts.FindByID(ctx, postID); err != nil {
		return nil, err
	}
	c := &domain.PostComment{
		PostID:    postID,
		AuthorID:  userID,
		Body:      strings.TrimSpace(body),
		CreatedAt: s.now(),
	}
	if err := c.Validate(); err != nil {
		return nil, err
	}
	if err := s.Comments.Create(ctx, c); err != nil {
		return nil, err
	}
	// The response carries the author's name; a missing user must not
	// fail a comment that is already stored.
	if u, err := s.Users.FindByID(ctx, userID); err == nil {
		c.AuthorName = u.Name
	}
	return c, nil
}

// DeleteComment removes a comment. Only its author or an admin can do
// it; anyone else gets ErrForbidden (403). A comment from another post
// is treated as missing, so post ids cannot be used to probe comments.
func (s *PostService) DeleteComment(ctx context.Context, userID, postID, commentID string) error {
	c, err := s.Comments.FindByID(ctx, commentID)
	if err != nil {
		return err
	}
	if c.PostID != postID {
		return domain.ErrCommentNotFound
	}
	if c.AuthorID != userID {
		user, err := s.Users.FindByID(ctx, userID)
		if err != nil {
			return err
		}
		if user.Role != domain.RoleAdmin {
			return domain.ErrForbidden
		}
	}
	return s.Comments.Delete(ctx, commentID)
}

// LikePost likes a post. Liking twice stays liked.
func (s *PostService) LikePost(ctx context.Context, userID, postID string) error {
	if _, err := s.Posts.FindByID(ctx, postID); err != nil {
		return err
	}
	return s.Likes.Like(ctx, postID, userID)
}

// UnlikePost removes a like. Unliking without a like is a no-op.
func (s *PostService) UnlikePost(ctx context.Context, userID, postID string) error {
	if _, err := s.Posts.FindByID(ctx, postID); err != nil {
		return err
	}
	return s.Likes.Unlike(ctx, postID, userID)
}
