/** 13 digits, still a safe integer. */
export const MAX_AMOUNT = 9_999_999_999_999;

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '000' | 'back' | 'clear';

/** Next amount after a key press. Keys that would overflow are ignored. */
export function applyKey(amount: number, key: KeypadKey): number {
  if (key === 'clear') return 0;
  if (key === 'back') return Math.floor(amount / 10);
  const next = Number(`${amount}${key}`);
  return next > MAX_AMOUNT ? amount : next;
}
