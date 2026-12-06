import { FoldList } from '@/features/home/fold-list';
import { RunRow, type RunRowVariant } from '@/features/home/run-row';
import { RunSection, RunSectionSkeleton } from '@/features/home/run-section';
import { dayKey } from '@/features/home/run-time';
import type { Run } from '@/shared/api/types';
import { EmptyState } from '@/shared/components/empty-state';
import { format, useT } from '@/shared/i18n';
import { useClockTime } from '@/shared/lib/use-clock-format';
import { useRouter } from 'expo-router';
import { CircleCheck, CirclePlay, Clock, Eye } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

/** Runs that have not closed yet, by the platform's clock. */
export function liveRuns(runs: readonly Run[] | undefined, now: number): Run[] {
  return (runs ?? []).filter(
    (run) => now < new Date(run.window_close).getTime(),
  );
}

type RunGroupsProps = {
  /** Runs still open or still to open, already narrowed by any filter. */
  runs: readonly Run[];
  now: number;
  /**
   * With nothing open: say "Nothing open right now" (and what opens next) above
   * Upcoming. Home's member view does; the admin's overview does not.
   */
  showNothingOpen: boolean;
};

/**
 * The caller's own runs, as Home has always shown them (FE Spec §3.2): Open now
 * (to answer), Overseeing (to watch) and Upcoming. Shared by a member's Home and
 * an admin's overview.
 */
export function RunGroups({ runs, now, showNothingOpen }: RunGroupsProps) {
  const t = useT();
  const clockTime = useClockTime();
  const router = useRouter();

  const opened = (run: Run) => new Date(run.window_open).getTime() <= now;
  const done = (run: Run) => run.answered_count >= run.total_tasks;
  const byUrgency = (a: Run, b: Run) =>
    Number(done(a)) - Number(done(b)) ||
    new Date(a.window_close).getTime() - new Date(b.window_close).getTime();

  const openNow = runs
    .filter((run) => opened(run) && run.my_role === 'CL_IMP')
    .sort(byUrgency);
  const overseeing = runs
    .filter((run) => opened(run) && run.my_role === 'CL_ADMIN')
    .sort(byUrgency);
  const upcoming = runs
    .filter((run) => !opened(run))
    .sort(
      (a, b) =>
        new Date(a.window_open).getTime() - new Date(b.window_open).getTime(),
    );

  function renderRow(run: Run, index: number, variant: RunRowVariant) {
    const key =
      variant === 'upcoming'
        ? dayKey(run.window_open, now, 'home.opens', 'home.opens-tomorrow')
        : dayKey(run.window_close, now, 'home.closes', 'home.closes-tomorrow');
    const at = variant === 'upcoming' ? run.window_open : run.window_close;
    return (
      <RunRow
        key={run.id}
        runId={run.id}
        first={index === 0}
        variant={variant}
        name={run.checklist_name}
        outlet={run.outlet_name}
        time={format(t(key), { time: clockTime(at) })}
        progress={{ value: run.answered_count, total: run.total_tasks }}
        progressLabel={format(t('home.progress'), {
          n: String(run.answered_count),
          total: String(run.total_tasks),
        })}
        isComplete={done(run)}
        completeLabel={t('home.complete')}
        watchLabel={t('home.watch-only')}
        onPress={() =>
          router.push({
            pathname: '/runs/[id]',
            params: {
              id: run.id,
              name: run.checklist_name,
              outlet: run.outlet_name,
            },
          })
        }
      />
    );
  }

  const nextRun = upcoming[0];

  return (
    <>
      {showNothingOpen && openNow.length === 0 && overseeing.length === 0 ? (
        <View className="mb-4">
          <EmptyState
            icon={CircleCheck}
            title={t('home.nothing-open')}
            body={
              nextRun
                ? format(
                    t(
                      dayKey(
                        nextRun.window_open,
                        now,
                        'home.next',
                        'home.next-tomorrow',
                      ),
                    ),
                    {
                      name: nextRun.checklist_name,
                      time: clockTime(nextRun.window_open),
                    },
                  )
                : undefined
            }
          />
        </View>
      ) : null}
      {openNow.length > 0 ? (
        <RunSection icon={CirclePlay} title={t('home.open-now')}>
          <FoldList
            items={openNow}
            renderItem={(run, i) => renderRow(run, i, 'open')}
          />
        </RunSection>
      ) : null}
      {overseeing.length > 0 ? (
        <RunSection icon={Eye} title={t('home.overseeing')}>
          <FoldList
            items={overseeing}
            renderItem={(run, i) => renderRow(run, i, 'overseeing')}
          />
        </RunSection>
      ) : null}
      {upcoming.length > 0 ? (
        <RunSection icon={Clock} title={t('home.upcoming')} muted>
          <FoldList
            items={upcoming}
            renderItem={(run, i) => renderRow(run, i, 'upcoming')}
          />
        </RunSection>
      ) : null}
    </>
  );
}

/** First-load placeholder for the run groups. */
export function RunGroupsSkeleton() {
  return (
    <>
      <RunSectionSkeleton rows={3} />
      <RunSectionSkeleton rows={1} />
      <RunSectionSkeleton rows={2} />
    </>
  );
}
