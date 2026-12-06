import type { DaySpan } from '@/shared/api/types';
import type { InterfaceLanguage } from '@/shared/constants/languages';
import {
  formatDay,
  formatDayWithWeekday,
  fromDay,
} from '@/shared/lib/date-range';

/** The overview's time switch: Today, 7 days or 30 days. */
export type Period = 'today' | 'last7' | 'last30';

export const PERIODS: readonly Period[] = ['today', 'last7', 'last30'];

const DAYS: Record<Period, number> = { today: 1, last7: 7, last30: 30 };

/** The business's days are Asia/Kolkata's: +05:30 all year, no daylight saving. */
const BUSINESS_OFFSET_MS = (5 * 60 + 30) * 60_000;

const pad = (n: number) => String(n).padStart(2, '0');

/** The business's day of a moment, as YYYY-MM-DD, wherever the phone is. */
export function businessDay(nowMs: number): string {
  const shifted = new Date(nowMs + BUSINESS_OFFSET_MS);
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

/** A YYYY-MM-DD `count` days before `day`. */
export function daysBefore(day: string, count: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const moved = new Date(Date.UTC(year, month - 1, date - count));
  return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}-${pad(moved.getUTCDate())}`;
}

/** The period's days, ending today in the business's day. */
export function periodSpan(period: Period, nowMs: number): DaySpan {
  const to = businessDay(nowMs);
  return { from: daysBefore(to, DAYS[period] - 1), to };
}

/** "Sat 5 Dec" for one day, "29 Nov – 5 Dec" for more. */
export function spanLabel(span: DaySpan, language: InterfaceLanguage): string {
  if (span.from === span.to) {
    return formatDayWithWeekday(fromDay(span.from), language);
  }
  return `${formatDay(span.from, language)} – ${formatDay(span.to, language)}`;
}
