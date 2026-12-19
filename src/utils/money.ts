const group = (n: number) => String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const formatDigits = (n: number) => group(n);

export const formatIDR = (n: number) => `${Math.round(n) < 0 ? '-' : ''}Rp${group(n)}`;

const short = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Short form for chart axes: 1,5jt / 50rb. */
export function formatCompact(n: number): string {
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(n);
  if (a >= 1_000_000_000) return `${sign}${short(a / 1_000_000_000)}M`;
  if (a >= 1_000_000) return `${sign}${short(a / 1_000_000)}jt`;
  if (a >= 1_000) return `${sign}${short(a / 1_000)}rb`;
  return `${sign}${Math.round(a)}`;
}

export const formatPercent = (p: number) => `${short(p)}%`;

/** Digits only, capped so the value stays a safe integer. */
export const parseAmount = (text: string) => Number(text.replace(/\D/g, '').slice(0, 13) || 0);
