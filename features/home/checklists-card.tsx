import { daysOf, weekdayShort } from '@/features/home/home-format';
import {
  Badge,
  Badges,
  CardError,
  CardLabel,
  CardNote,
  CardRow,
  CardSkeleton,
  FoldToggle,
  ModuleCard,
  SplitBar,
  Stat,
  Stats,
} from '@/features/home/overview-ui';
import { useFold } from '@/features/home/home-scroll';
import {
  useHomeChecklists,
  useHomeLive,
} from '@/features/home/use-home-reports';
import type { DaySpan, HomeChecklists } from '@/shared/api/types';
import { Text } from '@/shared/components/ui/text';
import { format, useT } from '@/shared/i18n';
import { formatDayWithWeekday, fromDay } from '@/shared/lib/date-range';
import { cn } from '@/shared/lib/utils';
import { useLanguageStore } from '@/shared/stores/language-store';
import { ClipboardList } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, ScrollView, View } from 'react-native';

const CHART_HEIGHT = 84;
/** Up to a week the bars share the width; a month scrolls sideways. */
const SCROLL_FROM_DAYS = 8;
const BAR_WIDTH = 26;

/** Passed and failed per checklist, on one day or across the period. */
function byChecklist(data: HomeChecklists, day: string | null) {
  const tally = new Map<number, { name: string; passed: number; n: number }>();
  for (const row of data.by_day) {
    if (day !== null && row.date !== day) continue;
    const entry = tally.get(row.checklist.id) ?? {
      name: row.checklist.name,
      passed: 0,
      n: 0,
    };
    entry.passed += row.passed;
    entry.n += row.passed + row.failed;
    tally.set(row.checklist.id, entry);
  }
  return [...tally.entries()]
    .map(([id, entry]) => ({ id, ...entry }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
}

/**
 * The Checklists card: finished runs at every outlet in the period, as counts,
 * with today's open and upcoming runs. Its fold holds the runs-per-day chart and
 * By checklist; tapping a day narrows the list to it.
 */
export function ChecklistsCard({ span }: { span: DaySpan }) {
  const t = useT();
  const language = useLanguageStore((state) => state.language);
  const runs = useHomeChecklists(span);
  const live = useHomeLive();
  const { open, toggle, onLayout } = useFold();
  // The day picked belongs to its period: a new period starts with every day.
  const period = `${span.from}/${span.to}`;
  const [picked, setPicked] = React.useState<{
    period: string;
    day: string;
  } | null>(null);
  const day = picked?.period === period ? picked.day : null;
  const setDay = (next: string | null) =>
    setPicked(next === null ? null : { period, day: next });
  const chart = React.useRef<ScrollView>(null);

  const title = t('home.mod.checklists');
  if (runs.isPending) return <CardSkeleton rows={3} />;
  if (!runs.data) {
    return (
      <CardError
        title={title}
        retrying={runs.isRefetching}
        onRetry={() => void runs.refetch()}
      />
    );
  }

  const data = runs.data;
  const passedOf = format(t('home.ck.passed-of'), {
    n: String(data.passed),
    total: String(data.completed),
  });

  const days = daysOf(span.from, span.to);
  const perDay = new Map<string, { passed: number; failed: number }>();
  for (const row of data.by_day) {
    const entry = perDay.get(row.date) ?? { passed: 0, failed: 0 };
    entry.passed += row.passed;
    entry.failed += row.failed;
    perDay.set(row.date, entry);
  }
  const most = Math.max(
    1,
    ...[...perDay.values()].map((entry) => entry.passed + entry.failed),
  );
  const scrolls = days.length >= SCROLL_FROM_DAYS;
  const list = byChecklist(data, day);

  function bar(date: string) {
    const entry = perDay.get(date) ?? { passed: 0, failed: 0 };
    const on = day === date;
    const dimmed = day !== null && !on;
    const label = format(t('home.ck.day'), {
      day: formatDayWithWeekday(fromDay(date), language),
      passed: String(entry.passed),
      failed: String(entry.failed),
    });
    return (
      <Pressable
        key={date}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: on }}
        onPress={() => setDay(on ? null : date)}
        style={
          scrolls
            ? { width: BAR_WIDTH, opacity: dimmed ? 0.35 : 1 }
            : { flex: 1, opacity: dimmed ? 0.35 : 1 }
        }
      >
        <View
          className="border-border justify-end gap-0.5 border-b"
          style={{ height: CHART_HEIGHT }}
        >
          {entry.failed > 0 ? (
            <View
              className="bg-destructive rounded-t"
              style={{ height: (entry.failed / most) * (CHART_HEIGHT - 4) }}
            />
          ) : null}
          {entry.passed > 0 ? (
            <View
              className="bg-success rounded-t"
              style={{ height: (entry.passed / most) * (CHART_HEIGHT - 4) }}
            />
          ) : null}
        </View>
        <Text
          className={cn(
            'pt-1 text-center text-[10px] leading-3',
            on ? 'font-sans-bold' : 'text-muted-foreground',
          )}
        >
          {weekdayShort(date, language)}
        </Text>
        <Text
          className={cn(
            'text-center text-[10px] leading-3',
            on ? 'font-sans-bold' : 'text-muted-foreground',
          )}
        >
          {String(Number(date.slice(8)))}
        </Text>
      </Pressable>
    );
  }

  return (
    <ModuleCard icon={ClipboardList} title={title}>
      <Stats>
        <Stat value={String(data.completed)} label={t('home.ck.completed')} />
        <Stat
          value={String(data.passed)}
          label={t('home.ck.passed')}
          tone="ok"
        />
        <Stat
          value={String(data.failed)}
          label={t('home.ck.failed')}
          tone="bad"
        />
      </Stats>
      <View className="gap-3 px-4 pt-3.5">
        <SplitBar good={data.passed} total={data.completed} label={passedOf} />
        <Badges>
          {data.completed > 0 ? <Badge tone="ok">{passedOf}</Badge> : null}
          {live.data ? (
            <>
              <Badge tone="mut">
                {format(t('home.ck.open'), {
                  n: String(live.data.runs_open),
                })}
              </Badge>
              <Badge tone="mut">
                {format(t('home.ck.upcoming'), {
                  n: String(live.data.runs_upcoming),
                })}
              </Badge>
            </>
          ) : null}
        </Badges>
      </View>

      {open ? (
        <View onLayout={onLayout}>
          <>
            {days.length > 1 ? (
              <View className="px-4 pt-4">
                <CardLabel className="mb-2">{t('home.ck.per-day')}</CardLabel>
                {scrolls ? (
                  <ScrollView
                    ref={chart}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    onContentSizeChange={() =>
                      chart.current?.scrollToEnd({ animated: false })
                    }
                    contentContainerStyle={{ gap: 6 }}
                  >
                    {days.map(bar)}
                  </ScrollView>
                ) : (
                  <View className="flex-row gap-1.5">{days.map(bar)}</View>
                )}
                <View className="mt-2 flex-row gap-3.5">
                  <Legend tone="ok" label={t('home.ck.passed')} />
                  <Legend tone="bad" label={t('home.ck.failed')} />
                </View>
              </View>
            ) : null}
            <CardLabel className="px-4 pt-4 pb-1">
              {day === null
                ? t('home.ck.by-checklist')
                : format(t('home.ck.by-checklist-on'), {
                    day: formatDayWithWeekday(fromDay(day), language),
                  })}
            </CardLabel>
            {list.length === 0 ? (
              <CardNote>
                {t(day === null ? 'home.ck.none' : 'home.ck.none-on-day')}
              </CardNote>
            ) : (
              list.map((row, index) => (
                <CardRow key={row.id} first={index === 0}>
                  <Text className="font-sans-semibold min-w-0 flex-1 text-[15px] leading-snug">
                    {row.name}
                  </Text>
                  <Text className="font-sans-semibold text-[13px]">
                    {format(t('home.ck.passed-of'), {
                      n: String(row.passed),
                      total: String(row.n),
                    })}
                  </Text>
                </CardRow>
              ))
            )}
          </>
        </View>
      ) : null}
      <FoldToggle
        open={open}
        onPress={toggle}
        label={t(open ? 'home.ck.hide' : 'home.ck.show')}
      />
    </ModuleCard>
  );
}

function Legend({ tone, label }: { tone: 'ok' | 'bad'; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View
        className={cn(
          'size-2.5 rounded-[3px]',
          tone === 'ok' ? 'bg-success' : 'bg-destructive',
        )}
      />
      <Text className="text-[12px]">{label}</Text>
    </View>
  );
}
