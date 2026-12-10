import { Avatar } from '@/shared/ui';
import { useUserProfile } from '../hooks';

/**
 * A member's photo where the API only sends the author's id and name
 * (feed, "Lendo agora"). It reads the same cached GET /users/:id that
 * AuthorStreak already makes, so it adds no request. While it loads, or
 * when the photo is missing or broken, the initials show.
 */
export function AuthorAvatar({ userId, name, size, className }: { userId: string; name: string; size?: number; className?: string }) {
  const { data } = useUserProfile(userId);
  return <Avatar name={name} src={data?.user.photo_url || undefined} size={size} className={className} />;
}
