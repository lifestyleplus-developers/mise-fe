import { useQuery, type QueryClient } from '@tanstack/react-query';

import { api } from '@/shared/api/client';

const RUNS_KEY = ['runs'] as const;

/** Every run the caller may act on that has not closed (§7). */
export function useRuns(enabled = true) {
  return useQuery({
    queryKey: RUNS_KEY,
    queryFn: () => api.runs.list(),
    enabled,
  });
}

/**
 * After a change that makes runs (an outlet added, a new checklist, a schedule
 * change): the server makes them in a background job a moment after the save
 * returns, so a refetch straight away can come back without them. Home is
 * refetched now and again a few seconds later, so the new runs show without a
 * pull to refresh.
 */
const RUNS_SETTLE_MS = [3000, 10000];

export function refreshRunsSoon(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: RUNS_KEY });
  for (const ms of RUNS_SETTLE_MS) {
    setTimeout(
      () => void queryClient.invalidateQueries({ queryKey: RUNS_KEY }),
      ms,
    );
  }
}
