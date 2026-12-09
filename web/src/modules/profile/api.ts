import { http } from '@/shared/api/client';
import type { User } from '@/modules/auth';
import type { Profile, UpdateProfileInput } from './model/types';

export const getMe = () => http.get<Profile>('/me');
export const getUser = (id: string) => http.get<Profile>(`/users/${encodeURIComponent(id)}`);
export const updateMe = (input: UpdateProfileInput) => http.patch<User>('/me', input);
