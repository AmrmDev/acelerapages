import { http } from '@/shared/api/client';
import type { Streak } from './model/types';

export const getMyStreak = () => http.get<Streak>('/streak/me');
