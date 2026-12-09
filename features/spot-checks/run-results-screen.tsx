import { useMe } from '@/features/auth/use-me';
import { useModulesNotice } from '@/features/shell/modules-notice';
import { PushedScreen } from '@/features/shell/pushed-screen';
import { ApiError } from '@/shared/api/client';
import type {
  SpotCheckResult,
  SpotCheckRun,
  SpotCheckRunCapture,
} from '@/shared/api/types';
import { RetryBanner } from '@/shared/components/retry-banner';
import { SkeletonRows } from '@/shared/components/skeleton';
import { Banner } from '@/shared/components/ui/banner';
import { Text } from '@/shared/components/ui/text';
import { canAdminister } from '@/shared/constants/roles';
import { format, useT } from '@/shared/i18n';
import { isoToClock } from '@/shared/lib/time';
import { useFormatClock } from '@/shared/lib/use-clock-format';
import { usePullToRefresh } from '@/shared/lib/use-pull-to-refresh';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { ScrollView, View } from 'react-native';

import { closedDay, useDayLabel } from './closed-day';
import { OverrideSheet } from './override-sheet';
import { PhotoTile } from './photo-tile';
import { ResultRow } from './result-row';
import { ScoreRing } from './score-ring';
import { subjectName, tallyResults } from './spot-outcome';
import { useSpotCheckRun } from './use-spot-check-runs';

type RunResultsScreenProps = {
  runId: number;
};

/** The photographs this run holds, as the review screen shows them: read-only. */
function captureTiles(
  capture: SpotCheckRunCapture,
  t: ReturnType<typeof useT>,
  time: (iso: string) => string,
) {
  const tiles: React.ReactNode[] = [];
  const photo = capture.photo;
  const earlier = capture.earlier_photos[capture.earlier_photos.length - 1];
  if (!photo) {
    tiles.push(
      <PhotoTile
        key={`${capture.position}-missing`}
        kind="missing"
        label={t('spot.not-taken')}
        sub={capture.prompt}
      />,
    );
  } else {
    const purged = photo.purged_at !== null;
    tiles.push(
      <PhotoTile
        key={`${capture.position}-photo`}
        kind={purged ? 'purged' : 'photo'}
        label={
          purged
            ? t('spot.purged')
            : format(t('spot.by-at'), {
                name: photo.captured_by.full_name,
                time: time(photo.captured_at),
              })
        }
        sub={capture.prompt}
        uri={photo.image_url}
      />,
    );
    if (earlier) {
      const earlierPurged = earlier.purged_at !== null;
      tiles.push(
        <PhotoTile
          key={`${capture.position}-earlier`}
          kind={earlierPurged ? 'purged' : 'replaced'}
          label={
            earlierPurged
              ? t('spot.purged')
              : format(t('spot.replaced'), {
                  name: earlier.captured_by.full_name,
                  time: time(earlier.captured_at),
                })
          }
          uri={earlier.image_url}
        />,
      );
    }
  }
  return tiles;
}

/** "Priya N. (staff)" or "Walk-in chiller (area)". */
function subjectLine(run: SpotCheckRun, t: ReturnType<typeof useT>) {
  if (!run.subject) return '';
  return format(
    t(
      run.subject.type === 'STAFF'
        ? 'spot.subject-is-staff'
        : 'spot.subject-is-area',
    ),
    { name: subjectName(run) },
  );
}

/** Who sent the photographs this run was judged on, each once, in the order sent. */
function photographers(captures: readonly SpotCheckRunCapture[]) {
  const names: string[] = [];
  const sorted = captures
    .flatMap((capture) => (capture.photo ? [capture.photo] : []))
    .sort((a, b) => a.captured_at.localeCompare(b.captured_at));
  for (const photo of sorted) {
    const name = photo.captured_by.full_name;
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

/**
 * One closed run's result (SPT-03): its score, who and what it was, the photographs,
 * and "What was judged", one row per item. Head office and the run's own manager can
 * override an item (the platform's `require_override`); anyone else reads it.
 * 🔒 The original outcome never changes — an override is a second line under it, kept
 * with who made it and when.
 */
export function RunResultsScreen({ runId }: RunResultsScreenProps) {
  const t = useT();
  const router = useRouter();
  const formatClock = useFormatClock();
  const dayLabel = useDayLabel();
  const query = useSpotCheckRun(runId);
  const setModulesNotice = useModulesNotice((state) => state.setNotice);
  const { data: me } = useMe();
  const pull = usePullToRefresh(() => void query.refetch());
  const [opening, setOpening] = React.useState<SpotCheckResult | null>(null);

  const status = query.error instanceof ApiError ? query.error.status : null;
  const moduleOff = status === 404;
  React.useEffect(() => {
    if (!moduleOff) return;
    setModulesNotice(
      format(t('modules.spot-checks-off'), { outlet: me?.business.name ?? '' }),
    );
    router.replace('/modules');
  }, [moduleOff, me?.business.name, router, setModulesNotice, t]);

  const run = query.data;
  const time = (iso: string) => formatClock(isoToClock(iso));
  const frame = {
    backHref: '/spot-checks/results' as const,
    onRefresh: pull.onRefresh,
    refreshing: pull.refreshing,
  };
  const retry = query.isError ? (
    <RetryBanner
      message={t('common.offline')}
      retryLabel={t('common.retry')}
      onRetry={() => void query.refetch()}
      retrying={query.isRefetching}
    />
  ) : null;

  // A run whose window has closed shows here while it is still being judged
  // (Results lists it as "Being assessed"); only one with no close time waits.
  if (!run || !run.window_close) {
    return (
      <PushedScreen
        title={t('spot.results')}
        eyebrow={t('modules.spot-checks')}
        {...frame}
      >
        {query.isError && !moduleOff ? retry : <SkeletonRows count={4} />}
      </PushedScreen>
    );
  }

  const captures = run.captures ?? [];
  const sent = captures.filter((capture) => capture.photo !== null).length;
  const ownOnly = run.results === null;
  const results = [...(run.results ?? [])].sort(
    (a, b) => a.assertion_position - b.assertion_position,
  );
  const tally = tallyResults(results);
  const canOverride =
    !!me &&
    (canAdminister(me.user.tenant_role) || run.manager?.id === me.user.id);
  const names = photographers(captures);

  let outcomeLine: React.ReactNode = null;
  if (run.completion === 'NOT_DONE') {
    outcomeLine = <Text>{t('spot.closed-none')}</Text>;
  } else if (ownOnly) {
    outcomeLine = null;
  } else if (tally.pending > 0 || results.length === 0) {
    outcomeLine = <Text>{t('spot.assessing')}</Text>;
  } else {
    const parts: React.ReactNode[] = [
      <Text key="passed" className="text-success-soft-foreground">
        {format(t('spot.n-passed'), { n: String(tally.passed) })}
      </Text>,
      <Text key="failed" className="text-destructive-soft-foreground">
        {format(t('spot.badge-failed'), { n: String(tally.failed) })}
      </Text>,
    ];
    if (tally.review > 0) {
      parts.push(
        <Text key="review" className="text-review-soft-foreground">
          {format(t('spot.badge-review'), { n: String(tally.review) })}
        </Text>,
      );
    }
    outcomeLine = parts.flatMap((part, index) =>
      index === 0 ? [part] : [<Text key={`dot-${index}`}>{' · '}</Text>, part],
    );
  }

  const whoLine = [
    subjectLine(run, t),
    format(t('spot.closed-at'), { time: time(run.window_close) }),
  ]
    .filter(Boolean)
    .join(' · ');
  const photosLine = [
    names.length > 0
      ? format(t('spot.photos-by'), { names: names.join(', ') })
      : '',
    run.completion === 'PARTIAL'
      ? format(t('spot.photos-of'), {
          n: String(sent),
          total: String(captures.length),
        })
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <PushedScreen
      title={run.spot_check_name}
      eyebrow={format(t('spot.result-day'), {
        day: dayLabel(closedDay(run.window_close)),
      })}
      {...frame}
    >
      {retry}

      <View className="shadow-card border-border bg-card mx-4 mb-4 flex-row items-center gap-4 rounded-3xl border p-4">
        {ownOnly ? null : <ScoreRing score={run.score} />}
        <View className="min-w-0 flex-1 gap-1">
          {outcomeLine ? (
            <Text className="font-sans-semibold text-[15px] leading-snug">
              {outcomeLine}
            </Text>
          ) : null}
          <Text className="text-muted-foreground text-[13px] leading-snug">
            {whoLine}
          </Text>
          {photosLine ? (
            <Text className="text-muted-foreground text-[13px] leading-snug">
              {photosLine}
            </Text>
          ) : null}
        </View>
      </View>

      {captures.length > 0 ? (
        <>
          <Text className="font-sans-semibold mx-5 mb-2 text-[13px] leading-snug">
            {t('spot.photos')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2 px-4 pb-4"
          >
            {captures.flatMap((capture) => captureTiles(capture, t, time))}
          </ScrollView>
        </>
      ) : null}

      {ownOnly ? (
        <View className="mx-4 mb-3">
          <Banner tone="notice" message={t('spot.own-only')} />
        </View>
      ) : results.length > 0 ? (
        <View className="mx-4 mb-4">
          <Text className="font-sans-semibold px-1 pb-2 text-[13px] leading-snug">
            {t('spot.judged')}
          </Text>
          <View className="shadow-card border-border bg-card overflow-hidden rounded-3xl border">
            {results.map((result, index) => (
              <ResultRow
                key={result.id}
                result={result}
                first={index === 0}
                onOpen={
                  canOverride && result.outcome !== 'PENDING_JUDGEMENT'
                    ? () => setOpening(result)
                    : undefined
                }
              />
            ))}
          </View>
        </View>
      ) : null}

      <OverrideSheet
        key={opening?.id ?? 'none'}
        runId={run.id}
        result={opening}
        onClose={() => setOpening(null)}
      />
    </PushedScreen>
  );
}
