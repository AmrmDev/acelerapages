import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMe, getUser, updateMe } from '../api';
import type { UpdateProfileInput } from '../model/types';

/** ProfileService.GetProfile for the signed-in user (GET /me). */
export function useMe(enabled = true) {
  return useQuery({ queryKey: ['profile', 'me'], queryFn: getMe, enabled });
}

/** ProfileService.GetProfile for any member (GET /users/:id). */
export function useUserProfile(id: string, enabled = true) {
  return useQuery({ queryKey: ['profile', id], queryFn: () => getUser(id), enabled: enabled && !!id });
}

/** ProfileService.UpdateProfile (PATCH /me). */
export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) => updateMe(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}
