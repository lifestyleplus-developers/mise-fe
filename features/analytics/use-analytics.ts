import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { api } from '@/shared/api/client';
import { retryTransient } from '@/shared/api/query-helpers';

/** Periods per page on "Over time" (the design's "Load earlier" adds another). */
const HISTORY_PAGE_SIZE = 14;

/** The checklist scored at each outlet the caller may see (§10). */
export function useChecklistOutlets(checklistId: number, enabled = true) {
  return useQuery({
    queryKey: ['reports', 'checklist', checklistId, 'outlets'],
    queryFn: () => api.reports.checklistOutlets(checklistId),
    enabled,
    retry: retryTransient,
  });
}

/** One outlet's closed periods, newest first, a page at a time. */
export function useChecklistHistory(
  checklistId: number,
  assignmentId: number | undefined,
) {
  return useInfiniteQuery({
    queryKey: ['reports', 'checklist', checklistId, 'history', assignmentId],
    queryFn: ({ pageParam }) =>
      api.reports.checklistHistory(checklistId, {
        assignmentId,
        page: pageParam,
        pageSize: HISTORY_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.next ?? undefined,
    enabled: assignmentId !== undefined,
    retry: retryTransient,
  });
}
