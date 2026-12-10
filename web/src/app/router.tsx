import { createBrowserRouter } from 'react-router';
import { AdminPage, AdminRoute } from '@/modules/admin';
import { AuthCallbackPage, LoginPage, ProtectedRoute } from '@/modules/auth';
import { BookOfTheWeekPage, SuggestPage } from '@/modules/books';
import { FeedPage } from '@/modules/feed';
import { ProfilePage } from '@/modules/profile';
import { Layout } from './Layout';
import { NotFoundPage } from './NotFoundPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/auth/callback', element: <AuthCallbackPage /> },
  {
    element: <Layout />,
    children: [
      // public: GET /book-of-the-week needs no token
      { path: '/livro-da-semana', element: <BookOfTheWeekPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/', element: <FeedPage /> },
          { path: '/sugerir', element: <SuggestPage /> },
          { path: '/me', element: <ProfilePage /> },
          { path: '/users/:id', element: <ProfilePage /> },
          { element: <AdminRoute />, children: [{ path: '/admin', element: <AdminPage /> }] },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
