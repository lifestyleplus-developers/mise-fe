import { firstRunOf } from '@/features/assignments/first-run';
import type { Checklist } from '@/shared/api/types';
import { format, useT, type MessageKey } from '@/shared/i18n';
import { useFormatClock } from '@/shared/lib/use-clock-format';

/**
 * "first run Tue 6:00 AM": when an outlet added now has its first run, worked
 * out from the checklist's schedule. Null while the checklist loads, or when
 * its schedule cannot say.
 */
export function useFirstRunText(
  checklist: Checklist | undefined,
  key: MessageKey = 'out.first-run',
): string | null {
  const t = useT();
  const formatClock = useFormatClock();
  const opens = checklist ? firstRunOf(checklist) : null;
  if (!opens) return null;
  return format(t(key), {
    when: `${opens.toLocaleDateString(undefined, { weekday: 'short' })} ${formatClock(`${opens.getHours()}:${opens.getMinutes()}`)}`,
  });
}
