import type { Allocation } from './types';

const SPLIT: [string, number][] = [
  ['cat-makan', 40], ['cat-transport', 12], ['cat-kopi', 6], ['cat-belanja', 10],
  ['cat-rumah', 10], ['cat-tagihan', 12], ['cat-hiburan', 5], ['cat-kesehatan', 5],
];

/** A starting split for the first budget, rounded down to Rp10.000. */
export const suggestAllocations = (total: number): Allocation[] =>
  SPLIT.map(([categoryId, percent]) => ({ categoryId, amount: Math.floor((total * percent) / 100 / 10_000) * 10_000 }))
    .filter((a) => a.amount > 0);
