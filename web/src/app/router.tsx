import { createBrowserRouter } from 'react-router';
import { ProtectedRoute } from '@/modules/auth';
import { Layout } from './Layout';
import { NotFoundPage } from './NotFoundPage';

// Each screen is its own chunk, loaded when its route is opened: someone
// reading the feed doesn't download the landing page or the admin panel.
// The router waits for the chunk before switching, so there is no blank
// flash (no Suspense fallback needed).
export const router = createBrowserRouter([
  { path: '/login', lazy: () => import('@/modules/auth/pages/LoginPage').then((m) => ({ Component: m.LoginPage })) },
  { path: '/auth/callback', lazy: () => import('@/modules/auth/pages/AuthCallbackPage').then((m) => ({ Component: m.AuthCallbackPage })) },
  {
    element: <Layout />,
    children: [
      // public: GET /book-of-the-week needs no token
      { path: '/livro-da-semana', lazy: () => import('@/modules/books/pages/BookOfTheWeekPage').then((m) => ({ Component: m.BookOfTheWeekPage })) },
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/', lazy: () => import('@/modules/feed/pages/FeedPage').then((m) => ({ Component: m.FeedPage })) },
          { path: '/sugerir', lazy: () => import('@/modules/books/pages/SuggestPage').then((m) => ({ Component: m.SuggestPage })) },
          { path: '/me', lazy: () => import('@/modules/profile/pages/ProfilePage').then((m) => ({ Component: m.ProfilePage })) },
          { path: '/users/:id', lazy: () => import('@/modules/profile/pages/ProfilePage').then((m) => ({ Component: m.ProfilePage })) },
          {
            lazy: () => import('@/modules/admin/AdminRoute').then((m) => ({ Component: m.AdminRoute })),
            children: [{ path: '/admin', lazy: () => import('@/modules/admin/pages/AdminPage').then((m) => ({ Component: m.AdminPage })) }],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
