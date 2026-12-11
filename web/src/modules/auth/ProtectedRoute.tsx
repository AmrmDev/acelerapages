import { Navigate, Outlet, useLocation } from 'react-router';
import { PagesLoader } from '@/shared/ui';
import { useAuth } from './AuthProvider';

/** Every route but login, callback and book of the week needs a session. */
export function ProtectedRoute() {
  const { isAuthenticated, sessionKnown } = useAuth();
  const location = useLocation();
  // The session lives in a cookie the JS cannot read, so the app asks the
  // API once on load: wait for that answer instead of bouncing a logged-in
  // person to /login.
  if (!sessionKnown) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <PagesLoader size={72} label="Conferindo sua sessão…" />
      </main>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
