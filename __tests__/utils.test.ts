import { formatCompact, formatIDR, formatPercent, parseAmount } from '@/utils/money';
import {
  addPeriods, daysElapsed, daysInPeriod, daysLeft, jakartaToday, weekRange,
} from '@/utils/date';

describe('money', () => {
  it('formats rupiah', () => {
    expect(formatIDR(1_500_000)).toBe('Rp1.500.000');
    expect(formatIDR(-50_000)).toBe('-Rp50.000');
    expect(formatIDR(0)).toBe('Rp0');
    expect(formatCompact(1_500_000)).toBe('1,5jt');
    expect(formatCompact(50_000)).toBe('50rb');
    expect(formatPercent(37.5)).toBe('37,5%');
  });
  it('parses typed input', () => {
    expect(parseAmount('Rp 1.250.000')).toBe(1_250_000);
    expect(parseAmount('')).toBe(0);
  });
});

describe('Jakarta dates', () => {
  it('rolls over at 17:00 UTC', () => {
    expect(jakartaToday(new Date('2026-12-31T16:59:00Z'))).toBe('2026-12-31');
    expect(jakartaToday(new Date('2026-12-31T17:00:00Z'))).toBe('2027-01-01');
  });
  it('does month math', () => {
    expect(addPeriods('2026-12', 1)).toBe('2027-01');
    expect(addPeriods('2026-01', -1)).toBe('2025-12');
    expect(daysInPeriod('2028-02')).toBe(29);
    expect(daysLeft('2026-12', '2026-12-14')).toBe(18);
    expect(daysLeft('2026-11', '2026-12-14')).toBe(0);
    expect(daysLeft('2027-01', '2026-12-14')).toBe(31);
    expect(daysElapsed('2026-12', '2026-12-14')).toBe(14);
    expect(daysElapsed('2026-11', '2026-12-14')).toBe(30);
  });
  it('uses Monday based weeks', () => {
    expect(weekRange('2026-12-14')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(weekRange('2026-12-20')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
  });
});
