import type { HomeSpotCheckDay } from '@/shared/api/types';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { formatDayWithWeekday, fromDay } from '@/shared/lib/date-range';
import { cn } from '@/shared/lib/utils';
import { useLanguageStore } from '@/shared/stores/language-store';
import * as React from 'react';
import { Pressable, View } from 'react-native';

import { useDayLabel } from './closed-day';

/** The tallest a bar can be, and the most one check is allowed to stand for. */
const BAR_HEIGHT = 76;
const MAX_UNIT = 17;

const LOCALE = { EN: 'en-IN', HI: 'hi-IN', ML: 'ml-IN', KN: 'kn-IN' } as const;

function total(day: HomeSpotCheckDay) {
  return day.passed + day.failed + day.review + day.not_done;
}

/** One check in a sentence: "1 check", "5 checks". */
function useCheckCount() {
  const t = useT();
  return (n: number) =>
    n === 1
      ? t('spot.n-checks-one')
      : format(t('spot.n-checks'), { n: String(n) });
}

/**
 * The Last 7 days chart: one stacked bar per day (passed at the bottom, then failed,
 * needs review and not done on top), under a line that totals the week. Tapping a day
 * shows that day's numbers in the same line, and the other days dim; tapping it again
 * puts the week back. Each day says its numbers aloud, so the chart is not colour alone.
 */
export function WeekChart({ days }: { days: readonly HomeSpotCheckDay[] }) {
  const t = useT();
  const language = useLanguageStore((state) => state.language);
  const dayLabel = useDayLabel();
  const checkCount = useCheckCount();
  const [picked, setPicked] = React.useState<string | null>(null);

  const shown = picked ? days.find((day) => day.date === picked) : undefined;
  const sums = shown
    ? shown
    : days.reduce<HomeSpotCheckDay>(
        (sum, day) => ({
          date: sum.date,
          passed: sum.passed + day.passed,
          failed: sum.failed + day.failed,
          review: sum.review + day.review,
          not_done: sum.not_done + day.not_done,
        }),
        { date: '', passed: 0, failed: 0, review: 0, not_done: 0 },
      );

  const tallest = Math.max(1, ...days.map(total));
  const unit = Math.min(MAX_UNIT, BAR_HEIGHT / tallest);

  function letter(date: string) {
    try {
      return new Intl.DateTimeFormat(LOCALE[language], {
        weekday: 'narrow',
      }).format(fromDay(date));
    } catch {
      return formatDayWithWeekday(fromDay(date), language).slice(0, 1);
    }
  }

  const legend: { label: string; box: string }[] = [
    { label: t('spot.passed'), box: 'bg-success-soft-foreground' },
    { label: t('spot.failed'), box: 'bg-destructive-soft-foreground' },
    { label: t('spot.review'), box: 'bg-review-soft-foreground' },
    { label: t('spot.not-done'), box: 'bg-muted border border-input-edge' },
  ];

  return (
    <View>
      <Text
        accessibilityLiveRegion="polite"
        className="font-sans-semibold text-[15px] leading-snug"
      >
        {shown ? (
          <Text className="text-muted-foreground font-sans-semibold text-[15px]">
            {dayLabel(shown.date)}
            {' · '}
          </Text>
        ) : null}
        {checkCount(total(sums))}
        {' · '}
        <Text className="text-success-soft-foreground font-sans-semibold text-[15px]">
          {format(t('spot.n-passed'), { n: String(sums.passed) })}
        </Text>
        {' · '}
        <Text className="text-destructive-soft-foreground font-sans-semibold text-[15px]">
          {format(t('spot.badge-failed'), { n: String(sums.failed) })}
        </Text>
      </Text>

      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('spot.week-aria')}
        className="mt-4 flex-row gap-1.5"
      >
        {days.map((day, index) => {
          const on = picked === day.date;
          const today = index === days.length - 1;
          const bars: { key: string; count: number; box: string }[] = [
            {
              key: 'not_done',
              count: day.not_done,
              box: 'bg-muted border border-input-edge',
            },
            {
              key: 'review',
              count: day.review,
              box: 'bg-review-soft-foreground',
            },
            {
              key: 'failed',
              count: day.failed,
              box: 'bg-destructive-soft-foreground',
            },
            {
              key: 'passed',
              count: day.passed,
              box: 'bg-success-soft-foreground',
            },
          ];
          return (
            <Pressable
              key={day.date}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={format(t('spot.day-aria'), {
                day: dayLabel(day.date),
                total: checkCount(total(day)),
                passed: String(day.passed),
                failed: String(day.failed),
              })}
              onPress={() => setPicked(on ? null : day.date)}
              className={cn(
                'min-w-0 flex-1 items-center gap-1.5 rounded-[10px] px-0.5 py-1',
                on && 'bg-secondary',
                picked !== null && !on && 'opacity-40',
              )}
            >
              <View
                style={{ height: BAR_HEIGHT }}
                className="w-full justify-end gap-0.5"
              >
                {bars
                  .filter((bar) => bar.count > 0)
                  .map((bar) => (
                    <View
                      key={bar.key}
                      style={{ height: bar.count * unit }}
                      className={cn('rounded', bar.box)}
                    />
                  ))}
              </View>
              <Text
                className={cn(
                  'text-[12px]',
                  today || on
                    ? 'font-sans-bold'
                    : 'text-muted-foreground font-sans-medium',
                )}
              >
                {letter(day.date)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="mt-3 flex-row flex-wrap gap-x-3.5 gap-y-1.5">
        {legend.map((item) => (
          <View key={item.label} className="flex-row items-center gap-1.5">
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              className={cn('size-2.5 rounded-[3px]', item.box)}
            />
            <Text className="text-muted-foreground font-sans-semibold text-[12px]">
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
