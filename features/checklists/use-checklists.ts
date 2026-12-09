import { useInfiniteQuery } from '@tanstack/react-query';

import { checklistKeys } from '@/features/checklists/checklist-keys';
import { api } from '@/shared/api/client';

export const CHECKLISTS_PAGE_SIZE = 25;

/**
 * Every checklist the caller can see, a page at a time (§1 pagination).
 * `archivedOnly` is the admin list's Archived filter: the server sends only the
 * archived ones, and only an ADMIN or OWNER gets them.
 */
export function useChecklists({
  archivedOnly = false,
  search = '',
}: { archivedOnly?: boolean; search?: string } = {}) {
  const base = archivedOnly
    ? [...checklistKeys.lists, 'archived']
    : [...checklistKeys.lists];
  return useInfiniteQuery({
    // A search is its own list, so a new term starts again at page 1.
    queryKey: search ? [...base, { search }] : base,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.checklists.list(pageParam, CHECKLISTS_PAGE_SIZE, {
        archivedOnly,
        search,
      }),
    getNextPageParam: (last) => last.next ?? undefined,
  });
}
