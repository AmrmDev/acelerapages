/** Mirrors domain/post.go and handlers.go postResponse. */
export type PostType = 'review' | 'reading';

/** Feed filter: the API's ?type= ("" means all). */
export type FeedFilter = PostType | 'all';

export interface Post {
  id: string;
  user_id: string;
  user_name: string;
  book_id: string;
  book_title: string;
  book_author: string;
  type: PostType;
  text: string;
  rating: number | null; // review only, 1..5
  page: number | null; // reading only
  chapter: string; // reading only
  created_at: string;
}

export interface FeedResponse {
  posts: Post[];
}

/** POST /posts body (createPostRequest). Either book_id or title+author. */
export interface CreatePostInput {
  book_id?: string;
  title?: string;
  author?: string;
  type: PostType;
  text: string;
  rating?: number;
  page?: number;
  chapter?: string;
}
