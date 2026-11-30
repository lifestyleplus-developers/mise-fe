import { useQuery } from '@tanstack/react-query';

import { api } from '@/shared/api/client';
import { retryTransient } from '@/shared/api/query-helpers';

export const AT_RISK_KEY = ['reports', 'at-risk'] as const;

/** The worst runs of the last 24 hours. ADMIN and OWNER only, so others never ask. */
export function useAtRisk(enabled: boolean) {
  return useQuery({
    queryKey: AT_RISK_KEY,
    queryFn: () => api.reports.atRisk(),
    enabled,
    retry: retryTransient,
  });
}
