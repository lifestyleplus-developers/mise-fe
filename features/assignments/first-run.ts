import { nextOpening } from '@/features/attendance/next-opening';
import type { Checklist } from '@/shared/api/types';
import { parseClock, toClockString } from '@/shared/lib/time';

/** What the first run is worked out from: a checklist's schedule. */
export type Schedule = Pick<
  Checklist,
  | 'recurrence'
  | 'st_time'
  | 'weekdays'
  | 'day_of_month'
  | 'interval_hours'
  | 'last_run_time'
>;

/**
 * When a checklist's next run opens, worked out on the phone from its schedule: the
 * first window that opens after `now`, never the one open at this moment. A stand-in
 * until the platform returns a `next_window_open` on each assignment (TODO #18).
 * Null when the schedule cannot say (an hourly one with no last run chosen).
 */
export function firstRunOf(
  checklist: Schedule,
  now: Date = new Date(),
): Date | null {
  const { recurrence } = checklist;
  if (recurrence !== 'HOURLY') {
    return nextOpening({ ...checklist, recurrence }, now);
  }

  const { interval_hours: every, last_run_time: last } = checklist;
  if (!every || !last) return null;
  const first = parseClock(checklist.st_time);
  const end = parseClock(last);

  for (let day = 0; day <= 1; day++) {
    for (let hour = first.hour; hour <= end.hour; hour += every) {
      const clock = toClockString({ hour, minute: first.minute });
      const at = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + day,
        hour,
        first.minute,
      );
      if (clock <= last && at.getTime() > now.getTime()) return at;
    }
  }
  return null;
}
