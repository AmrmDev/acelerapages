/** GET /streak/me (domain/streak.go). Derived by the API from reading activity. */
export interface Streak {
  current: number;
  longest: number;
}
