import { useRouter } from 'expo-router';

import { api } from '@/shared/api/client';
import { dropSessionCache, queryClient } from '@/shared/api/query-client';
import type { MeResponse } from '@/shared/api/types';
import { runSignOutHandlers } from '@/shared/lib/on-sign-out';
import { useSessionOwner } from '@/shared/stores/session-owner-store';

/** Longer than the fade into Login, so nothing is cleared while it still shows. */
const SIGN_OUT_TRANSITION_MS = 500;

/** Ends the session and returns to Login. */
export function useSignOut() {
  const router = useRouter();

  return () => {
    // Who is signing out, read before the cache is emptied.
    const userId = queryClient.getQueryData<MeResponse>(['auth', 'me'])?.user
      .id;
    void api.auth.logout().catch(() => undefined);
    // One navigation only. A dismissAll next to the replace makes iOS animate both,
    // so the outgoing screen slides while Login arrives over it.
    router.replace('/');
    // Forgotten at once: this is what stops Login resuming the old session.
    useSessionOwner.getState().clearOwner();
    // The screens stay mounted for the whole transition. Emptying the cache under
    // them would redraw them as the loading screen mid-fade, so wait for it to end.
    setTimeout(() => {
      // clear() also drops queued writes, which do not survive sign-out (§6).
      queryClient.clear();
      dropSessionCache();
      // Each feature that keeps data on the phone clears its own.
      runSignOutHandlers(userId);
    }, SIGN_OUT_TRANSITION_MS);
  };
}
