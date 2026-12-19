import { applyKey, MAX_AMOUNT } from '@/domain/keypad';

describe('applyKey', () => {
  it('appends digits and zeros', () => {
    expect(applyKey(0, '5')).toBe(5);
    expect(applyKey(5, '0')).toBe(50);
    expect(applyKey(50, '000')).toBe(50_000);
    expect(applyKey(0, '000')).toBe(0);
  });
  it('deletes and clears', () => {
    expect(applyKey(1234, 'back')).toBe(123);
    expect(applyKey(0, 'back')).toBe(0);
    expect(applyKey(1234, 'clear')).toBe(0);
  });
  it('never exceeds the maximum', () => {
    expect(applyKey(MAX_AMOUNT, '9')).toBe(MAX_AMOUNT);
    expect(applyKey(999_999_999_999, '000')).toBe(999_999_999_999);
  });
});
