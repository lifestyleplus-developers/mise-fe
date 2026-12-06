import type { InterfaceLanguage } from '@/shared/constants/languages';
import { formatDay, fromDay } from '@/shared/lib/date-range';

import { businessDay, daysBefore } from './home-period';

/** A share from 0 to 1 as a whole percentage; "—" when there is none. */
export function pct(share: number | null): string {
  return share === null ? '—' : `${Math.round(share * 100)}%`;
}

/** `text` ("6 of 7"), or "—" when nothing was counted. */
export function orDash(total: number, text: string): string {
  return total === 0 ? '—' : text;
}

/** When something closed, in the business's days: Today, Yesterday or "5 Dec". */
export function whenLabel(
  iso: string,
  nowMs: number,
  language: InterfaceLanguage,
  words: { today: string; yesterday: string },
): string {
  const day = businessDay(new Date(iso).getTime());
  const today = businessDay(nowMs);
  if (day === today) return words.today;
  if (day === daysBefore(today, 1)) return words.yesterday;
  return formatDay(day, language);
}

/** The days of a span, oldest first, as YYYY-MM-DD. */
export function daysOf(from: string, to: string): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = daysBefore(day, -1)) days.push(day);
  return days;
}

/** "Sat": a day's short weekday name, in the person's language. */
export function weekdayShort(day: string, language: InterfaceLanguage): string {
  const LOCALE: Record<InterfaceLanguage, string> = {
    EN: 'en-IN',
    HI: 'hi-IN',
    ML: 'ml-IN',
    KN: 'kn-IN',
  };
  try {
    return new Intl.DateTimeFormat(LOCALE[language], {
      weekday: 'short',
    }).format(fromDay(day));
  } catch {
    return '';
  }
}
