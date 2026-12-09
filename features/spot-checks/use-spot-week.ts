import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { periodSpan } from '@/features/home/home-period';
import { homeKeys } from '@/features/home/use-home-reports';
import { api } from '@/shared/api/client';
import { retryTransient } from '@/shared/api/query-helpers';
import { useNow } from '@/shared/lib/use-now';

/**
 * The Spot checks screen's Last 7 days (head office): the business's last seven days,
 * today included, at one outlet. Read from Home's Spot checks report, so it shares
 * Home's keys and Home's pull to refresh. `days` has one row per day, oldest first.
 */
export function useSpotWeek(outletId: number | undefined, enabled = true) {
  const now = useNow();
  const day = periodSpan('last7', now);
  return useQuery({
    queryKey: homeKeys.spotChecks(day, outletId),
    queryFn: () => api.reports.homeSpotChecks(day, outletId),
    placeholderData: keepPreviousData,
    retry: retryTransient,
    enabled: enabled && outletId !== undefined,
  });
}
