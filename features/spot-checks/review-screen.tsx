import { saveFailedText } from '@/shared/api/failure-text';
import { useMe } from '@/features/auth/use-me';
import { useModulesNotice } from '@/features/shell/modules-notice';
import { PushedScreen } from '@/features/shell/pushed-screen';
import { ApiError } from '@/shared/api/client';
import type { SpotCheckResult } from '@/shared/api/types';
import { RetryBanner } from '@/shared/components/retry-banner';
import { SkeletonRows } from '@/shared/components/skeleton';
import { Banner } from '@/shared/components/ui/banner';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { isoToClock } from '@/shared/lib/time';
import { useFormatClock } from '@/shared/lib/use-clock-format';
import { usePullToRefresh } from '@/shared/lib/use-pull-to-refresh';
import { cn } from '@/shared/lib/utils';
import { useRouter } from 'expo-router';
import { Check, CircleCheck, Flag } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { OutcomeBadge } from './outcome-badge';
import { OverrideNote } from './result-row';
import { classifyOverrideError, overrideMessage } from './results-errors';
import {
  canOverrideRun,
  captureTiles,
  photographers,
  subjectLine,
} from './run-summary';
import { isReviewItem } from './spot-outcome';
import {
  useOverrideSpotCheckResult,
  useSpotCheckRun,
} from './use-spot-check-runs';

type Decision = 'PASS' | 'FAIL';

const CHOICES: {
  value: Decision;
  label: 'spot.passed' | 'spot.failed';
  icon: typeof Check;
  on: string;
  ink: string;
}[] = [
  {
    value: 'PASS',
    label: 'spot.passed',
    icon: Check,
    on: 'bg-success-soft border-success-soft-foreground',
    ink: 'text-success-soft-foreground',
  },
  {
    value: 'FAIL',
    label: 'spot.failed',
    icon: Flag,
    on: 'bg-destructive-soft border-destructive-soft-foreground',
    ink: 'text-destructive-soft-foreground',
  },
];

type DecisionCardProps = {
  runId: number;
  result: SpotCheckResult;
  /** "2 of 3": where this item sits among the run's review items. */
  counter: string;
  /** Whether another item is still waiting after this one. */
  more: boolean;
  onSaved: () => void;
};

/**
 * One review item, decided inline. Keyed by the caller on the result's id, so the
 * next item starts with a fresh pick and note; a failed save keeps both.
 */
function DecisionCard({
  runId,
  result,
  counter,
  more,
  onSaved,
}: DecisionCardProps) {
  const t = useT();
  const override = useOverrideSpotCheckResult(runId);
  const [pick, setPick] = React.useState<Decision | null>(() =>
    result.overridden_to === 'PASS' || result.overridden_to === 'FAIL'
      ? result.overridden_to
      : null,
  );
  const [note, setNote] = React.useState(() => result.override_note ?? '');
  const ready = pick !== null && note.trim().length > 0 && !override.isPending;
  const failure = override.error ? classifyOverrideError(override.error) : null;

  function save() {
    if (pick === null || note.trim().length === 0) return;
    override.mutate(
      {
        resultId: result.id,
        request: { overridden_to: pick, override_note: note.trim() },
      },
      { onSuccess: onSaved },
    );
  }

  return (
    <View className="mx-4 mb-5">
      <View className="flex-row justify-between gap-2 px-1 pb-2">
        <Text className="font-sans-semibold text-[13px]">
          {t('spot.your-decision')}
        </Text>
        <Text className="text-muted-foreground font-sans-semibold text-[13px]">
          {counter}
        </Text>
      </View>
      <View className="shadow-card border-review-soft-foreground/40 bg-card gap-3 rounded-3xl border p-4">
        <View className="items-start">
          <OutcomeBadge outcome="NEEDS_REVIEW" size="sm" />
        </View>
        <View className="gap-1">
          <Text className="font-sans-semibold text-[16px] leading-snug">
            {result.assertion_text}
          </Text>
          <Text className="text-muted-foreground text-[13px] leading-snug">
            {result.confidence === null
              ? t('spot.unsure')
              : format(t('spot.unsure-at'), {
                  confidence: `${Math.round(result.confidence * 100)}%`,
                })}
          </Text>
        </View>

        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t('spot.override-to')}
          className="flex-row gap-2"
        >
          {CHOICES.map((choice) => {
            const on = pick === choice.value;
            const Icon = choice.icon;
            return (
              <Pressable
                key={choice.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  setPick(choice.value);
                  override.reset();
                }}
                className={cn(
                  'min-h-12 flex-1 flex-row items-center justify-center gap-1.5 rounded-full border',
                  on ? choice.on : 'border-input-edge bg-card',
                )}
              >
                <Icon
                  className={cn(
                    'size-[18px]',
                    on ? choice.ink : 'text-foreground',
                  )}
                />
                <Text
                  className={cn(
                    'font-sans-semibold text-[15px]',
                    on ? choice.ink : 'text-foreground',
                  )}
                >
                  {t(choice.label)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[13px]">
            {t('spot.note-required')}
          </Text>
          <Input
            multiline
            numberOfLines={3}
            value={note}
            editable={!override.isPending}
            placeholder={t('spot.decide-placeholder')}
            onChangeText={(value) => {
              setNote(value);
              override.reset();
            }}
          />
        </View>

        {failure === 'note-missing' ? (
          <Banner tone="error" message={t('spot.note-missing')} />
        ) : failure === 'refused' || failure === 'rejected' ? (
          <Banner
            tone="error"
            message={overrideMessage(override.error) ?? ''}
          />
        ) : failure === 'failed' ? (
          <Banner tone="error" message={saveFailedText(override.error, t)} />
        ) : null}

        <Button disabled={!ready} onPress={save}>
          <Text>{more ? t('spot.save-next') : t('spot.save-decision')}</Text>
        </Button>
      </View>
    </View>
  );
}

type ReviewScreenProps = {
  runId: number;
};

/**
 * Review (SPT-03): the items the assessment wasn't sure of, one at a time. Each is
 * decided Passed or Failed with a note, through the same override as Result. A decided
 * item moves to Other items, with the decision under its original and "Change
 * decision" to reopen it. 🔒 The original outcome never changes.
 */
export function ReviewScreen({ runId }: ReviewScreenProps) {
  const t = useT();
  const router = useRouter();
  const formatClock = useFormatClock();
  const query = useSpotCheckRun(runId);
  const setModulesNotice = useModulesNotice((state) => state.setNotice);
  const { data: me } = useMe();
  const pull = usePullToRefresh(() => void query.refetch());
  // A decided item reopened with "Change decision"; otherwise the next one waiting.
  const [changingId, setChangingId] = React.useState<number | null>(null);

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
    eyebrow: t('spot.needs-your-review'),
    backHref: '/spot-checks' as const,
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

  if (!run || !run.window_close) {
    return (
      <PushedScreen title={t('spot.review')} {...frame}>
        {query.isError && !moduleOff ? retry : <SkeletonRows count={4} />}
      </PushedScreen>
    );
  }

  const captures = run.captures ?? [];
  const results = [...(run.results ?? [])].sort(
    (a, b) => a.assertion_position - b.assertion_position,
  );
  const canDecide = run.results !== null && canOverrideRun(me, run);
  const reviewItems = results.filter((r) => r.outcome === 'NEEDS_REVIEW');
  const waiting = results.filter(isReviewItem);
  const current = canDecide
    ? (results.find((r) => r.id === changingId) ?? waiting[0] ?? null)
    : null;
  const others = results.filter((r) => r.id !== current?.id);
  const names = photographers(captures);
  const header = [
    subjectLine(run, t),
    format(t('spot.closed-at'), { time: time(run.window_close) }),
    names.length > 0
      ? format(t('spot.photos-by'), { names: names.join(', ') })
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <PushedScreen title={run.spot_check_name} {...frame}>
      <Text className="text-muted-foreground mx-5 -mt-1 mb-3 text-[14px] leading-snug">
        {header}
      </Text>

      {retry}

      {captures.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 px-4 pb-4"
        >
          {captures.flatMap((capture) => captureTiles(capture, t, time))}
        </ScrollView>
      ) : null}

      {!canDecide ? (
        <View className="mx-4 mb-4">
          <Banner tone="notice" message={t('spot.own-only')} />
        </View>
      ) : current ? (
        <DecisionCard
          key={current.id}
          runId={run.id}
          result={current}
          counter={format(t('home.progress'), {
            n: String(reviewItems.indexOf(current) + 1),
            total: String(reviewItems.length),
          })}
          more={waiting.some((r) => r.id !== current.id)}
          onSaved={() => setChangingId(null)}
        />
      ) : (
        <View className="mx-4 mb-5">
          <Text className="font-sans-semibold px-1 pb-2 text-[13px]">
            {t('spot.your-decision')}
          </Text>
          <View className="shadow-card border-border bg-card items-center gap-2 rounded-3xl border px-4 py-5">
            <View className="bg-success-soft size-10 items-center justify-center rounded-full">
              <CircleCheck className="text-success-soft-foreground size-5" />
            </View>
            <Text className="font-sans-semibold text-center text-[16px]">
              {t('spot.nothing-left')}
            </Text>
            <Text className="text-muted-foreground text-center text-[13px] leading-snug">
              {t('spot.nothing-left-body')}
            </Text>
          </View>
        </View>
      )}

      {canDecide && others.length > 0 ? (
        <View className="mx-4 mb-4">
          <Text className="font-sans-semibold px-1 pb-2 text-[13px]">
            {t('spot.other-items')}
          </Text>
          <View className="shadow-card border-border bg-card overflow-hidden rounded-3xl border">
            {others.map((result, index) => {
              const decided =
                result.outcome === 'NEEDS_REVIEW' &&
                result.overridden_to !== null;
              return (
                <View
                  key={result.id}
                  className={cn(
                    'px-4 py-3',
                    index > 0 && 'border-border border-t',
                  )}
                >
                  <View className="flex-row items-start gap-3">
                    <Text className="min-w-0 flex-1 text-[15px] leading-snug">
                      {result.assertion_text}
                    </Text>
                    <OutcomeBadge outcome={result.outcome} size="sm" />
                  </View>
                  <OverrideNote result={result} />
                  {decided ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setChangingId(result.id)}
                      className="mt-1 min-h-11 justify-center self-start px-1"
                    >
                      <Text className="font-sans-semibold text-[14px] underline">
                        {t('spot.change-decision')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </PushedScreen>
  );
}
