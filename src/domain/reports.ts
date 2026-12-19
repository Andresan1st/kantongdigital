import { addDaysTo, formatDate, weekRange } from '@/utils/date';
import type { TxLike } from './types';

export interface Point {
  key: string;
  label: string;
  value: number;
}

function expenseByDate(list: TxLike[]) {
  const byDate: Record<string, number> = {};
  for (const t of list) {
    if (t.type === 'expense') byDate[t.date] = (byDate[t.date] ?? 0) + t.amount;
  }
  return byDate;
}

export function dailySeries(list: TxLike[], from: string, to: string): Point[] {
  const byDate = expenseByDate(list);
  const points: Point[] = [];
  for (let d = from; d <= to; d = addDaysTo(d, 1)) {
    points.push({ key: d, label: formatDate(d, 'd'), value: byDate[d] ?? 0 });
  }
  return points;
}

export function weeklySeries(list: TxLike[], from: string, to: string): Point[] {
  const points: Point[] = [];
  for (const day of dailySeries(list, from, to)) {
    const monday = weekRange(day.key).from;
    const key = monday < from ? from : monday;
    const last = points[points.length - 1];
    if (last?.key === key) last.value += day.value;
    else points.push({ key, label: formatDate(key, 'd/M'), value: day.value });
  }
  return points;
}
