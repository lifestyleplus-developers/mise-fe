import type { SpotCheck } from '@/shared/api/types';
import { format, useT, type MessageKey } from '@/shared/i18n';
import { useFormatClock } from '@/shared/lib/use-clock-format';
import * as React from 'react';

/**
 * A check's list-row lines: "Staff · Daily · 2:00 PM · 20 min window" and
 * "3 photos · 5 check items". Archived prompts and items are not counted. Times follow
 * the phone's clock.
 */
export function useCheckText() {
  const t = useT();
  const formatClock = useFormatClock();
  return React.useMemo(
    () => ({
      line(check: SpotCheck) {
        return format(t('spot.row-line'), {
          subject: t(
            check.subject_type === 'STAFF' ? 'spot.staff' : 'spot.area',
          ),
          freq: t(`sched.freq.${check.recurrence}` as MessageKey),
          time: formatClock(check.st_time),
          n: String(check.reveal_window_minutes),
        });
      },
      /** "1 photo · 3 check items": each part singular or plural (TODO B12). */
      counts(check: SpotCheck) {
        const photos = check.captures.length;
        const items = check.assertions.filter(
          (item) => !item.is_archived,
        ).length;
        const photoText =
          photos === 1
            ? t('spot.count-photos.one')
            : format(t('spot.count-photos.many'), { n: String(photos) });
        const itemText =
          items === 1
            ? t('spot.count-items.one')
            : format(t('spot.count-items.many'), { n: String(items) });
        return `${photoText} · ${itemText}`;
      },
    }),
    [t, formatClock],
  );
}
