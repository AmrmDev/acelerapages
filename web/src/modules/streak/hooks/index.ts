import { useQuery } from '@tanstack/react-query';
import { getMyStreak } from '../api';

/** StreakService.GetStreak for the signed-in user. */
export function useMyStreak() {
  return useQuery({ queryKey: ['streak', 'me'], queryFn: getMyStreak });
}
