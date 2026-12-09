import { useMe } from '@/features/auth/use-me';
import { useModulesNotice } from '@/features/shell/modules-notice';
import { PushedScreen } from '@/features/shell/pushed-screen';
import { ApiError } from '@/shared/api/client';
import type { SpotCheckRun } from '@/shared/api/types';
import { EmptyState } from '@/shared/components/empty-state';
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
import { useRouter } from 'expo-router';
import {
  CalendarClock,
  Check,
  ClipboardList,
  Clock,
  LayoutGrid,
  ListChecks,
  Plus,
  ScanSearch,
} from 'lucide-react-native';
import * as React from 'react';
import { ScrollView, View } from 'react-native';

import { closedDay, useDayLabel } from './closed-day';
import {
  Card,
  CardRow,
  Chevron,
  FoldButtons,
  RowText,
  Section,
  Tile,
} from './landing-parts';
import {
  spotCheckCaptureHref,
  spotCheckEditHref,
  spotCheckResultsHref,
  spotCheckReviewHref,
} from './links';
import { sentCount } from './capture-view';
import { CheckManagers } from './check-managers';
import { RunBadge } from './outcome-badge';
import { runBadge, subjectName } from './spot-outcome';
import { useAreas } from './use-areas';
import { useSpotCheckOutlets } from './use-spot-check-outlets';
import { useSpotCheckRuns } from './use-spot-check-runs';
import { useSpotChecks } from './use-spot-checks';
import { useSpotCountdown } from './use-spot-countdown';
import { useSpotWeek } from './use-spot-week';
import { WeekChart } from './week-chart';

/** How many rows a section shows before it folds. */
const FOLD = 3;

/**
 * The Spot checks landing (SPT-01). The top (Back, New check, title, outlet) stays put
 * while the sections below scroll. Everyone sees what is live now and their recent
 * results; head office adds what is coming, what needs its review, the last week, and
 * the way to Checks and Areas.
 */
export function CaptureScreen() {
  const t = useT();
  const router = useRouter();
  const formatClock = useFormatClock();
  const dayLabel = useDayLabel();
  const { data: me } = useMe();
  const setModulesNotice = useModulesNotice((state) => state.setNotice);
  const outlets = useSpotCheckOutlets();
  const admin = outlets.admin;
  const [outlet, setOutletId] = useSelectedOutlet(outlets.outlets);
  const [liveOpen, setLiveOpen] = React.useState(false);
  const [upOpen, setUpOpen] = React.useState(false);
  const scrollRef = React.useRef<ScrollView | null>(null);
  const tops = React.useRef<Record<string, number>>({});
  const [managersLocked, setManagersLocked] = React.useState(false);

  // Head office reads one outlet at a time; a Spot-check Manager reads their own runs.
  const ready = me !== undefined && (!admin || outlet !== undefined);
  const outletId = admin ? outlet?.id : undefined;
  const headOffice = admin && outlet !== undefined;

  const revealed = useSpotCheckRuns({ state: 'revealed', outletId }, ready);
  const scheduled = useSpotCheckRuns(
    { state: 'scheduled', outletId, today: true },
    ready,
  );
  const toReview = useSpotCheckRuns(
    { state: 'closed', outletId, verdict: 'review' },
    headOffice,
  );
  const closed = useSpotCheckRuns({ state: 'closed', outletId }, ready);
  const checks = useSpotChecks(
    { outletId, includeArchived: false },
    headOffice,
  );
  const areas = useAreas({ outletId, includeArchived: false }, headOffice);
  const week = useSpotWeek(outletId, headOffice);

  const pull = usePullToRefresh(() => {
    void revealed.refetch();
    void scheduled.refetch();
    void closed.refetch();
    outlets.refetch();
    if (headOffice) {
      void toReview.refetch();
      void checks.refetch();
      void areas.refetch();
      void week.refetch();
    }
  });

  const status =
    revealed.error instanceof ApiError ? revealed.error.status : null;
  const moduleOff =
    status === 404 ||
    (admin && !outlets.isPending && !outlets.isError && !outlet);
  React.useEffect(() => {
    if (!moduleOff) return;
    setModulesNotice(
      format(t('modules.spot-checks-off'), { outlet: me?.business.name ?? '' }),
    );
    router.replace('/modules');
  }, [moduleOff, me?.business.name, router, setModulesNotice, t]);

  // A check whose window just closed leaves "Now" and joins the results, so read
  // those lists again at once rather than waiting for the next pull.
  const onWindowClosed = () => {
    void revealed.refetch();
    void closed.refetch();
    if (headOffice) {
      void toReview.refetch();
      void week.refetch();
    }
  };

  const live = (revealed.data?.pages.flatMap((page) => page.results) ?? [])
    .slice()
    // Checks still to do come first, soonest to close first; finished ones sink to
    // the bottom and stay until their window ends, then move to the results.
    .sort(
      (a, b) =>
        Number(allPhotosIn(a)) - Number(allPhotosIn(b)) ||
        (a.window_close ?? '').localeCompare(b.window_close ?? ''),
    );
  const upcoming = scheduled.data?.pages.flatMap((page) => page.results) ?? [];
  const reviewRuns = (
    toReview.data?.pages.flatMap((page) => page.results) ?? []
  ).filter((run) => runBadge(run)?.verdict === 'review');
  const reviewCount = toReview.data?.pages[0]?.count ?? 0;
  const recent = (closed.data?.pages.flatMap((page) => page.results) ?? [])
    .filter((run) => !(admin && runBadge(run)?.verdict === 'review'))
    .slice(0, FOLD);
  const checkCount = checks.data?.pages[0]?.count ?? 0;
  const areaCount = areas.data?.pages[0]?.count ?? 0;
  const kindOf = new Map(
    (checks.data?.pages.flatMap((page) => page.results) ?? []).map((check) => [
      check.id,
      check.subject_type,
    ]),
  );

  const loading =
    !me ||
    outlets.isPending ||
    (ready && (revealed.isPending || scheduled.isPending)) ||
    (headOffice && checks.isPending);
  const failed = (revealed.isError || outlets.isError) && !moduleOff;

  /** After "See less" the page is shorter; bring the section's top back into view. */
  function backTo(key: string) {
    requestAnimationFrame(() => {
      const y = tops.current[key];
      if (y !== undefined) {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
      }
    });
  }

  function newCheck() {
    if (!outlet) return;
    router.push({
      pathname: '/spot-checks/checks/new',
      params: { outlet: String(outlet.id) },
    });
  }

  function whenLine(run: SpotCheckRun) {
    return [
      subjectName(run),
      run.window_close
        ? `${dayLabel(closedDay(run.window_close))} ${formatClock(isoToClock(run.window_close))}`
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  function resultRow(run: SpotCheckRun, index: number, review: boolean) {
    const badge = runBadge(run);
    return (
      <CardRow
        key={run.id}
        first={index === 0}
        align="start"
        onPress={() =>
          router.push(
            review ? spotCheckReviewHref(run.id) : spotCheckResultsHref(run.id),
          )
        }
      >
        <RowText name={run.spot_check_name} sub={whenLine(run)} />
        {badge ? <RunBadge badge={badge} /> : null}
        {!admin && run.completion === 'DONE' ? (
          <View
            accessibilityLabel={t('spot.done')}
            className="bg-success-soft size-6 items-center justify-center self-center rounded-full"
          >
            <Check
              className="text-success-soft-foreground size-4"
              strokeWidth={2.5}
            />
          </View>
        ) : null}
        <Chevron top />
      </CardRow>
    );
  }

  const header = {
    title: t('modules.spot-checks'),
    backHref: '/modules' as const,
    onRefresh: pull.onRefresh,
    refreshing: pull.refreshing,
  };

  if (loading || failed) {
    return (
      <PushedScreen {...header}>
        {failed ? (
          <RetryBanner
            message={t('common.offline')}
            retryLabel={t('common.retry')}
            onRetry={() => {
              void revealed.refetch();
              void scheduled.refetch();
              outlets.refetch();
            }}
            retrying={revealed.isRefetching || outlets.isRefetching}
          />
        ) : (
          <SkeletonRows count={4} />
        )}
      </PushedScreen>
    );
  }

  const nothingSetUp = headOffice && checkCount === 0;
  const memberEmpty =
    !admin &&
    live.length === 0 &&
    upcoming.length === 0 &&
    recent.length === 0 &&
    !closed.isPending;
  const liveShown = liveOpen ? live : live.slice(0, FOLD);
  const upShown = upOpen ? upcoming : upcoming.slice(0, FOLD);

  return (
    <PushedScreen
      {...header}
      scrollRef={scrollRef}
      action={
        headOffice ? (
          <Button size="sm" onPress={newCheck}>
            <Plus className="text-primary-foreground size-4" />
            <Text>{t('spot.new-check')}</Text>
          </Button>
        ) : undefined
      }
      titleAccessory={
        admin && outlet && outlets.outlets.length > 1 ? (
          <OutletPicker
            outlets={outlets.outlets}
            value={outlet.id}
            onChange={(id) => {
              setOutletId(id);
              setLiveOpen(false);
              setUpOpen(false);
            }}
          />
        ) : null
      }
    >
      {nothingSetUp ? (
        <View className="mb-5">
          <EmptyState
            icon={ClipboardList}
            title={t('spot.none-title')}
            body={t('spot.no-checks')}
          />
        </View>
      ) : null}

      {live.length > 0 ? (
        <Section
          title={t('spot.now')}
          onLayout={(y) => (tops.current.now = y)}
          aside={
            live.length > 1 ? (
              <Text className="text-muted-foreground font-sans-semibold text-[13px]">
                {`· ${format(t('spot.now-live'), { n: String(live.length) })}`}
              </Text>
            ) : null
          }
        >
          <Card>
            {liveShown.map((run, index) => (
              <LiveRow
                key={run.id}
                run={run}
                first={index === 0}
                mine={run.manager?.id === me?.user.id}
                onPress={() => router.push(spotCheckCaptureHref(run.id))}
                onClosed={onWindowClosed}
              />
            ))}
          </Card>
          <FoldButtons
            more={
              !liveOpen && live.length > FOLD
                ? {
                    label: format(t('spot.show-more-n'), {
                      n: String(live.length - FOLD),
                    }),
                    onPress: () => setLiveOpen(true),
                  }
                : undefined
            }
            less={
              liveOpen && live.length > FOLD
                ? {
                    label: t('spot.see-less'),
                    onPress: () => {
                      setLiveOpen(false);
                      backTo('now');
                    },
                  }
                : undefined
            }
          />
        </Section>
      ) : null}

      {memberEmpty ? (
        <View className="mb-5">
          <EmptyState
            icon={ScanSearch}
            title={t('spot.none-title')}
            body={t('spot.none-member')}
          />
        </View>
      ) : null}

      {upcoming.length > 0 && !nothingSetUp && (!admin || live.length === 0) ? (
        <Section
          title={t('spot.upcoming')}
          onLayout={(y) => (tops.current.upcoming = y)}
        >
          <Card>
            {upShown.map((run, index) => {
              const kind = admin ? kindOf.get(run.spot_check_id) : undefined;
              return (
                <CardRow
                  key={run.id}
                  first={index === 0}
                  onPress={
                    admin
                      ? () => router.push(spotCheckEditHref(run.spot_check_id))
                      : undefined
                  }
                >
                  <Tile Icon={CalendarClock} />
                  <RowText
                    name={run.spot_check_name}
                    sub={
                      kind
                        ? t(
                            kind === 'STAFF'
                              ? 'spot.staff-check'
                              : 'spot.area-check',
                          )
                        : undefined
                    }
                  />
                  {admin ? <Chevron /> : null}
                </CardRow>
              );
            })}
          </Card>
          <FoldButtons
            more={
              !upOpen && upcoming.length > FOLD
                ? {
                    label: t('spot.load-more'),
                    onPress: () => setUpOpen(true),
                  }
                : upOpen && scheduled.hasNextPage
                  ? {
                      label: t('spot.load-more'),
                      onPress: () => void scheduled.fetchNextPage(),
                    }
                  : undefined
            }
            less={
              upOpen
                ? {
                    label: t('spot.see-less'),
                    onPress: () => {
                      setUpOpen(false);
                      backTo('upcoming');
                    },
                  }
                : undefined
            }
          />
        </Section>
      ) : null}

      {headOffice && !nothingSetUp && reviewCount > 0 ? (
        <Section
          title={t('spot.needs-your-review')}
          aside={
            <View className="bg-review-soft h-5 min-w-5 items-center justify-center rounded-full px-1.5">
              <Text className="text-review-soft-foreground font-sans-bold text-[12px]">
                {reviewCount}
              </Text>
            </View>
          }
        >
          <Card>
            {reviewRuns
              .slice(0, FOLD)
              .map((run, index) => resultRow(run, index, true))}
          </Card>
        </Section>
      ) : null}

      {headOffice && !nothingSetUp ? (
        <Section title={t('spot.week-title')}>
          <View className="shadow-card border-border bg-card rounded-3xl border p-4">
            {Array.isArray(week.data?.days) ? (
              <WeekChart days={week.data.days} />
            ) : week.isError ? (
              <Text className="text-muted-foreground text-[13px]">
                {t('common.offline')}
              </Text>
            ) : (
              <Skeleton className="h-28 w-full" />
            )}
          </View>
        </Section>
      ) : null}

      {recent.length > 0 ? (
        <Section
          title={admin ? t('spot.recent-results') : t('spot.your-recent')}
        >
          <Card>
            {recent.map((run, index) => resultRow(run, index, false))}
            <CardRow
              first={false}
              onPress={() =>
                router.push({
                  pathname: '/spot-checks/results',
                  params: outlet ? { outlet: String(outlet.id) } : {},
                })
              }
            >
              <Tile Icon={ListChecks} />
              <Text className="font-sans-semibold min-w-0 flex-1 text-[15px]">
                {t('spot.all-results')}
              </Text>
              <Chevron />
            </CardRow>
          </Card>
        </Section>
      ) : null}

      {headOffice ? (
        <CheckManagers
          key={outlet.id}
          outletId={outlet.id}
          disabled={managersLocked}
          fold={FOLD}
          onLayout={(y) => (tops.current.managers = y)}
          onCollapse={() => backTo('managers')}
          onLocked={() => setManagersLocked(true)}
        />
      ) : null}

      {headOffice ? (
        <Section title={t('spot.manage')}>
          <Card>
            <CardRow
              first
              onPress={() =>
                router.push({
                  pathname: '/spot-checks/checks',
                  params: { outlet: String(outlet.id) },
                })
              }
            >
              <Tile Icon={ClipboardList} />
              <Text className="font-sans-medium min-w-0 flex-1 text-[15px]">
                {t('spot.checks')}
              </Text>
              <Text className="text-muted-foreground text-[14px]">
                {format(t('spot.n-live-short'), { n: String(checkCount) })}
              </Text>
              <Chevron />
            </CardRow>
            <CardRow
              first={false}
              onPress={() =>
                router.push({
                  pathname: '/spot-checks/areas',
                  params: { outlet: String(outlet.id) },
                })
              }
            >
              <Tile Icon={LayoutGrid} />
              <Text className="font-sans-medium min-w-0 flex-1 text-[15px]">
                {t('spot.areas')}
              </Text>
              <Text className="text-muted-foreground text-[14px]">
                {areaCount === 1
                  ? t('spot.n-areas-one')
                  : format(t('spot.n-areas'), { n: String(areaCount) })}
              </Text>
              <Chevron />
            </CardRow>
          </Card>
        </Section>
      ) : null}
    </PushedScreen>
  );
}

/** Every prompt of the run has its photograph: nothing left to take. */
function allPhotosIn(run: SpotCheckRun): boolean {
  const prompts = run.captures ?? [];
  return prompts.length > 0 && sentCount(prompts) === prompts.length;
}

/** One live check: its name, who or what, the time left, and who takes the photos. */
function LiveRow({
  run,
  first,
  mine,
  onPress,
  onClosed,
}: {
  run: SpotCheckRun;
  first: boolean;
  mine: boolean;
  onPress: () => void;
  onClosed: () => void;
}) {
  const t = useT();
  const { value, closed } = useSpotCountdown(run.window_close ?? undefined);
  // Every prompt has its photograph: nothing left to take, so no timer to watch.
  const done = allPhotosIn(run);
  const closedRef = React.useRef(onClosed);
  React.useEffect(() => {
    closedRef.current = onClosed;
  });
  React.useEffect(() => {
    if (closed) closedRef.current();
  }, [closed]);
  return (
    <CardRow first={first} onPress={onPress} align="start">
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-sans-semibold text-[15px] leading-snug">
          {run.spot_check_name}
        </Text>
        {subjectName(run) ? (
          <Text className="text-muted-foreground text-[13px] leading-snug">
            {subjectName(run)}
          </Text>
        ) : null}
        {mine ? (
          <Text className="font-sans-semibold mt-0.5 text-[12px]">
            {t('spot.you-take')}
          </Text>
        ) : null}
      </View>
      {done ? (
        <View
          accessibilityLabel={t('spot.done')}
          className="bg-success-soft size-7 items-center justify-center self-center rounded-full"
        >
          <Check
            className="text-success-soft-foreground size-4"
            strokeWidth={2.5}
          />
        </View>
      ) : (
        <View
          accessibilityRole="timer"
          accessibilityLabel={`${value} ${t('spot.left')}`}
          className="bg-warning-soft flex-row items-center gap-1 self-center rounded-xl px-2.5 py-1"
        >
          <Clock className="text-warning-soft-foreground size-3.5" />
          <Text
            className="text-warning-soft-foreground font-sans-bold text-[13px]"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {value}
          </Text>
        </View>
      )}
    </CardRow>
  );
}
