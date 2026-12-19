import { dailySeries, weeklySeries } from '@/domain/reports';

const list = [
  { type: 'expense' as const, amount: 10, categoryId: 'a', date: '2026-12-13', direction: null },
  { type: 'expense' as const, amount: 20, categoryId: 'a', date: '2026-12-14', direction: null },
  { type: 'income' as const, amount: 99, categoryId: 'b', date: '2026-12-14', direction: null },
];

describe('report series', () => {
  it('fills every day including empty ones', () => {
    expect(dailySeries(list, '2026-12-12', '2026-12-14').map((p) => p.value)).toEqual([0, 10, 20]);
  });
  it('groups by Monday based week, clipped to the range', () => {
    const weeks = weeklySeries(list, '2026-12-12', '2026-12-16');
    expect(weeks.map((p) => p.value)).toEqual([10, 20]);
    expect(weeks.map((p) => p.key)).toEqual(['2026-12-12', '2026-12-14']);
  });
  it('is empty for a reversed range', () => {
    expect(dailySeries(list, '2026-12-14', '2026-12-12')).toEqual([]);
  });
});
