import { addDays, addMonths, format, getDaysInMonth, startOfWeek } from 'date-fns';
import { id as localeID } from 'date-fns/locale';

// Asia/Jakarta is UTC+7 all year (no DST), so a fixed offset is exact and
// does not depend on the JS engine shipping time zone data.
export const JAKARTA_OFFSET_MINUTES = 7 * 60;

export const jakartaToday = (now: Date = new Date()) =>
  new Date(now.getTime() + JAKARTA_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);

/** Calendar date <-> Date object (local noon, so no zone can shift the day). */
export function toDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export const toDateString = (date: Date) => format(date, 'yyyy-MM-dd');

export function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && toDateString(toDate(date)) === date;
}

export const periodOf = (date: string) => date.slice(0, 7);
export const currentPeriod = () => periodOf(jakartaToday());

const periodDate = (period: string) => toDate(`${period}-01`);

export const addPeriods = (period: string, n: number) => format(addMonths(periodDate(period), n), 'yyyy-MM');
export const addDaysTo = (date: string, n: number) => toDateString(addDays(toDate(date), n));
export const daysInPeriod = (period: string) => getDaysInMonth(periodDate(period));

/** Days left in the period including today. */
export function daysLeft(period: string, today: string): number {
  const now = periodOf(today);
  if (period < now) return 0;
  if (period > now) return daysInPeriod(period);
  return daysInPeriod(period) - Number(today.slice(8)) + 1;
}

/** Days of the period that have started, including today. */
export function daysElapsed(period: string, today: string): number {
  const now = periodOf(today);
  if (period > now) return 0;
  if (period < now) return daysInPeriod(period);
  return Number(today.slice(8));
}

export function weekRange(date: string): { from: string; to: string } {
  const from = toDateString(startOfWeek(toDate(date), { weekStartsOn: 1 }));
  return { from, to: addDaysTo(from, 6) };
}

export const formatDate = (date: string, pattern = 'd MMM yyyy') =>
  format(toDate(date), pattern, { locale: localeID });
export const formatPeriod = (period: string, pattern = 'MMMM yyyy') =>
  format(periodDate(period), pattern, { locale: localeID });
