import { Link } from 'react-router';
import { useUserProfile } from '../hooks';

/**
 * Name of a member known only by id (e.g. a suggestion's suggested_by),
 * resolved through GET /users/:id and cached by React Query.
 */
export function UserName({ id }: { id: string }) {
  const { data } = useUserProfile(id);
  return (
    <Link to={`/users/${id}`} className="font-medium text-fg hover:underline">
      {data?.user.name ?? 'alguém'}
    </Link>
  );
}
