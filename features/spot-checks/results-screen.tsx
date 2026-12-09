import { PushedScreen } from '@/features/shell/pushed-screen';
import { useModulesNotice } from '@/features/shell/modules-notice';
import { useMe } from '@/features/auth/use-me';
import { ApiError } from '@/shared/api/client';
import type { SpotCheckRun, SpotCheckRunsQuery } from '@/shared/api/types';
import { EmptyState } from '@/shared/components/empty-state';
import { FilterChips } from '@/shared/components/filter-chips';
import {
  OutletPicker,
  useSelectedOutlet,
} from '@/shared/components/outlet-picker';
import { RetryBanner } from '@/shared/components/retry-banner';
import { Skeleton, SkeletonRows } from '@/shared/components/skeleton';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { isoToClock } from '@/shared/lib/time';
import { useFormatClock } from '@/shared/lib/use-clock-format';
import { usePullToRefresh } from '@/shared/lib/use-pull-to-refresh';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, ListChecks } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';

import { closedDay, useDayLabel } from './closed-day';
import { spotCheckResultsHref } from './links';
import { RunBadge } from './outcome-badge';
import { runBadge, subjectName } from './spot-outcome';
import { useSpotCheckOutlets } from './use-spot-check-outlets';
import { useSpotCheckRuns } from './use-spot-check-runs';

type FilterValue = 'ALL' | NonNullable<SpotCheckRunsQuery['verdict']>;

/**
 * Closed runs under the business's day they closed, newest day first. The list puts
 * runs waiting on a review first, so a day's runs need not sit together in it; within
 * a day they keep the list's order, so those waiting on a review still lead.
 */
function byDay(runs: readonly SpotCheckRun[]) {
  const groups = new Map<string, SpotCheckRun[]>();
  for (const run of runs) {
    const day = closedDay(run.window_close);
    const group = groups.get(day);
    if (group) group.push(run);
    else groups.set(day, [run]);
  }
  return [...groups.entries()]
    .map(([day, dayRuns]) => ({ day, runs: dayRuns }))
    .sort((a, b) => b.day.localeCompare(a.day));
}

/**
 * Results (SPT-03, the list): every closed run at one outlet, under the day it
 * closed, each with one badge for the run as a whole. Filtered by the run as a whole
 * (`?verdict=`). Opened with `?outlet=` to start on the outlet the Spot checks
 * screen was showing.
 */
export function ResultsScreen() {
  const t = useT();
  const router = useRouter();
  const formatClock = useFormatClock();
  const dayLabel = useDayLabel();
  const { data: me } = useMe();
  const setModulesNotice = useModulesNotice((state) => state.setNotice);
  const params = useLocalSearchParams<{ outlet?: string }>();
  const outlets = useSpotCheckOutlets();
  const [outlet, setOutletId] = useSelectedOutlet(
    outlets.outlets,
    params.outlet ? Number(params.outlet) : undefined,
  );
  const [filter, setFilter] = React.useState<FilterValue>('ALL');

  const query = useSpotCheckRuns(
    {
      state: 'closed',
      outletId: outlet?.id,
      verdict: filter === 'ALL' ? undefined : filter,
    },
    outlet !== undefined,
  );
  const pull = usePullToRefresh(() => {
    void query.refetch();
    outlets.refetch();
  });

  const status = query.error instanceof ApiError ? query.error.status : null;
  const moduleOff =
    status === 404 ||
    (!outlets.isPending && !outlets.isError && outlets.outlets.length === 0);
  React.useEffect(() => {
    if (!moduleOff) return;
    setModulesNotice(
      format(t('modules.spot-checks-off'), { outlet: me?.business.name ?? '' }),
    );
    router.replace('/modules');
  }, [moduleOff, me?.business.name, router, setModulesNotice, t]);

  const pages = query.data?.pages ?? [];
  const runs = pages.flatMap((page) => page.results);
  const loading =
    outlets.isPending || (query.isPending && outlet !== undefined);
  const failed = query.isError || outlets.isError;

  function loadMore() {
    if (query.hasNextPage && !query.isFetchingNextPage) {
      void query.fetchNextPage();
    }
  }

  const options: { value: FilterValue; label: string }[] = [
    { value: 'ALL', label: t('spot.filter-all') },
    { value: 'review', label: t('spot.review') },
    { value: 'failed', label: t('spot.failed') },
    { value: 'passed', label: t('spot.passed') },
    { value: 'not_done', label: t('spot.not-done') },
  ];

  function row(run: SpotCheckRun, index: number) {
    const badge = runBadge(run);
    const second = [
      subjectName(run),
      run.window_close ? formatClock(isoToClock(run.window_close)) : '',
      badge?.photos
        ? format(t('spot.photos-of'), {
            n: String(badge.photos.sent),
            total: String(badge.photos.total),
          })
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <Pressable
        key={run.id}
        accessibilityRole="button"
        onPress={() => router.push(spotCheckResultsHref(run.id))}
        className={`active:bg-accent min-h-16 flex-row items-start gap-3 py-3 pr-3 pl-4 ${
          index > 0 ? 'border-border border-t' : ''
        }`}
      >
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="font-sans-semibold text-[15px] leading-snug">
            {run.spot_check_name}
          </Text>
          <Text className="text-muted-foreground text-[13px] leading-snug">
            {second}
          </Text>
          {badge === null ? (
            <Text className="mt-0.5 text-[13px] leading-snug">
              {t('spot.own-only')}
            </Text>
          ) : null}
        </View>
        {badge ? <RunBadge badge={badge} /> : null}
        <ChevronRight className="text-muted-foreground size-5 self-center" />
      </Pressable>
    );
  }

  let body: React.ReactNode;
  if (loading) {
    body = failed ? null : <SkeletonRows count={3} />;
  } else if (query.isError && runs.length === 0) {
    body = null; // The Retry banner above says so.
  } else if (runs.length === 0 && filter !== 'ALL') {
    body = (
      <EmptyState
        icon={ListChecks}
        title={t('spot.filter-empty')}
        action={
          <Pressable
            accessibilityRole="button"
            onPress={() => setFilter('ALL')}
            className="min-h-11 items-center justify-center px-1"
          >
            <Text className="font-sans-semibold text-[14px] underline">
              {t('spot.clear-filter')}
            </Text>
          </Pressable>
        }
      />
    );
  } else if (runs.length === 0) {
    body = <EmptyState icon={ListChecks} title={t('spot.results-empty')} />;
  } else {
    body = (
      <View className="gap-5">
        {byDay(runs).map((group) => (
          <View key={group.day} className="mx-4">
            <Text className="font-sans-semibold px-1 pb-2 text-[13px]">
              {dayLabel(group.day)}
            </Text>
            <View className="shadow-card border-border bg-card overflow-hidden rounded-3xl border">
              {group.runs.map((run, index) => row(run, index))}
            </View>
          </View>
        ))}
        {query.isFetchingNextPage ? (
          <View className="border-border bg-card mx-4 min-h-16 gap-2 rounded-3xl border px-4 py-3">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </View>
        ) : query.hasNextPage ? (
          <View className="mx-4">
            <Button variant="outline" className="w-full" onPress={loadMore}>
              <Text>{t('spot.load-more')}</Text>
            </Button>
          </View>
        ) : pages.length > 1 ? (
          <Text className="text-muted-foreground text-center text-[13px]">
            {t('spot.no-more')}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <PushedScreen
      title={t('spot.results')}
      eyebrow={t('modules.spot-checks')}
      backHref="/spot-checks"
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
      titleAccessory={
        outlet ? (
          <OutletPicker
            outlets={outlets.outlets}
            value={outlet.id}
            onChange={(id) => {
              setOutletId(id);
              setFilter('ALL');
            }}
          />
        ) : null
      }
      pinned={
        <View className="px-2">
          <FilterChips
            value={filter}
            onChange={setFilter}
            options={options}
            label={t('spot.filter-label')}
          />
        </View>
      }
    >
      {failed ? (
        <RetryBanner
          message={t('common.offline')}
          retryLabel={t('common.retry')}
          onRetry={() => {
            void query.refetch();
            outlets.refetch();
          }}
          retrying={query.isRefetching || outlets.isRefetching}
        />
      ) : null}
      {failed && runs.length > 0 ? (
        <Text className="mx-5 mb-3 text-[13px] leading-snug">
          {t('spot.cached')}
        </Text>
      ) : null}

      {body}
    </PushedScreen>
  );
}
