import { businessDay, daysBefore } from '@/features/home/home-period';
import { useT } from '@/shared/i18n';
import { formatDayWithWeekday, fromDay } from '@/shared/lib/date-range';
import { useNow } from '@/shared/lib/use-now';
import { useLanguageStore } from '@/shared/stores/language-store';

/** The business's day a run closed on, as `YYYY-MM-DD`; empty for a run with no close time. */
export function closedDay(windowClose: string | null): string {
  return windowClose ? businessDay(new Date(windowClose).getTime()) : '';
}

/** Names a business day the way Results heads it: "Today", "Yesterday" or "Mon, 7 Dec". */
export function useDayLabel() {
  const t = useT();
  const language = useLanguageStore((state) => state.language);
  const today = businessDay(useNow());
  return (day: string) => {
    if (!day) return '';
    if (day === today) return t('home.today');
    if (day === daysBefore(today, 1)) return t('home.yesterday');
    return formatDayWithWeekday(fromDay(day), language);
  };
}
