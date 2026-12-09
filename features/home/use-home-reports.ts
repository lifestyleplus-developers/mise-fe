import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { issueKeys } from '@/features/issues/issue-keys';
import { api } from '@/shared/api/client';
import { retryTransient } from '@/shared/api/query-helpers';
import type { DaySpan } from '@/shared/api/types';

/**
 * Query keys of the owner and admin Home. `['home']` is all of them, for pull to
 * refresh. The outlet is part of the key: without one, a card and Going well ask
 * the same question and share one request.
 */
export const homeKeys = {
  all: ['home'] as const,
  live: (outletId?: number) => ['home', 'live', outletId ?? null] as const,
  checklists: (span: DaySpan, outletId?: number) =>
    ['home', 'checklists', span.from, span.to, outletId ?? null] as const,
  spotChecks: (span: DaySpan, outletId?: number) =>
    ['home', 'spot-checks', span.from, span.to, outletId ?? null] as const,
  attendance: (span: DaySpan, outletId?: number) =>
    ['home', 'attendance', span.from, span.to, outletId ?? null] as const,
  inStock: (outletId?: number) =>
    ['home', 'in-stock', outletId ?? null] as const,
};

/** Switching the period keeps the last figures on screen until the new ones arrive. */
const KEEP = { placeholderData: keepPreviousData, retry: retryTransient };

/** Happening now, and the open and upcoming run counts (§10). */
export function useHomeLive(outletId?: number, enabled = true) {
  return useQuery({
    queryKey: homeKeys.live(outletId),
    queryFn: () => api.reports.homeLive(outletId),
    enabled,
    ...KEEP,
  });
}

/** Finalised runs in the period; one outlet when `outletId` is given. */
export function useHomeChecklists(
  span: DaySpan,
  outletId?: number,
  enabled = true,
) {
  return useQuery({
    queryKey: homeKeys.checklists(span, outletId),
    queryFn: () => api.reports.homeChecklists(span, outletId),
    enabled,
    ...KEEP,
  });
}

/** Finalised spot checks in the period, at every outlet with spot checks on. */
export function useHomeSpotChecks(span: DaySpan, enabled = true) {
  return useQuery({
    queryKey: homeKeys.spotChecks(span),
    queryFn: () => api.reports.homeSpotChecks(span),
    enabled,
    ...KEEP,
  });
}

/** Attendance in the period; one outlet (with attendance on) when given. */
export function useHomeAttendance(
  span: DaySpan,
  outletId?: number,
  enabled = true,
) {
  return useQuery({
    queryKey: homeKeys.attendance(span, outletId),
    queryFn: () => api.reports.homeAttendance(span, outletId),
    enabled,
    ...KEEP,
  });
}

/** Items in stock now; every outlet without one. */
export function useInStock(outletId?: number, enabled = true) {
  return useQuery({
    queryKey: homeKeys.inStock(outletId),
    queryFn: () => api.reports.inStock(outletId),
    enabled,
    ...KEEP,
  });
}

const ISSUES_SHOWN = 3;

/** Needs attention: the three newest open issues, and how many are open. */
export function useHomeIssues(enabled = true) {
  return useQuery({
    queryKey: issueKeys.home,
    queryFn: () =>
      api.incidents.list({ status: 'OPEN', page: 1, pageSize: ISSUES_SHOWN }),
    enabled,
    retry: retryTransient,
  });
}
