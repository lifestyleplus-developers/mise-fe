import { useIsRestoring } from '@tanstack/react-query';
import * as React from 'react';

import { useMe } from '@/features/auth/use-me';
import { getTokens } from '@/shared/api/session';
import { useSessionOwner } from '@/shared/stores/session-owner-store';

/** What the Login route does at launch. */
export type ResumeState = 'checking' | 'resume' | 'login';

/**
 * A restart with a usable session opens Home, not Login (FE Spec §8: expiry
 * "surfaces as a return to Login only when refresh itself fails"; TODO B28).
 *
 * Resumes when the phone holds tokens, remembers who they belong to and no
 * session end is pending. `/auth/me` is persisted with the rest of the cache, so
 * this works offline too; the screens refetch it, and a refused refresh ends the
 * session the usual way (`onQueryError` → `endSession`). Nothing here drops the
 * cache: the queued writes are exactly what must survive.
 */
export function useResumeSession(): ResumeState {
  const restoring = useIsRestoring();
  const ownerHydrated = useSessionOwner((state) => state.hasHydrated);
  const owner = useSessionOwner((state) => state.owner);
  const sessionEnded = useSessionOwner((state) => state.sessionEnded);
  const [hasTokens, setHasTokens] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    let live = true;
    void getTokens().then((tokens) => {
      if (live) setHasTokens(tokens !== null);
    });
    return () => {
      live = false;
    };
  }, []);

  // A sign-out on purpose forgets the owner at once, even if the logout call
  // has not finished, so the owner is the guard against resuming after one.
  const candidate =
    hasTokens === true && owner !== null && !sessionEnded && !restoring;
  const me = useMe(candidate);

  if (restoring || !ownerHydrated || hasTokens === null) return 'checking';
  if (!candidate) return 'login';
  if (me.data) {
    // Tokens from one person and a cached `me` from another: trust neither.
    return me.data.user.id === owner.userId ? 'resume' : 'login';
  }
  // Offline with nothing cached the fetch pauses: there is nothing to open.
  if (me.isError || me.fetchStatus === 'paused') return 'login';
  return 'checking';
}
