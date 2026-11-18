import {
  convertMinorUnits,
  exponentOf,
  formatMinor,
  fromMinor,
  minorFactor,
  toMinor,
} from '../../src/modules/reference/currency.math';

describe('per-currency minor units (PLAN.md section 7)', () => {
  it('gives JPY exponent 0 and every other supported code 2', () => {
    expect(exponentOf('JPY')).toBe(0);
    expect(exponentOf('jpy')).toBe(0);
    expect(exponentOf('USD')).toBe(2);
    expect(exponentOf('EGP')).toBe(2);
    expect(minorFactor('JPY')).toBe(1);
    expect(minorFactor('USD')).toBe(100);
  });

  it('converts decimal strings to integer minor units and formats back without floats', () => {
    expect(toMinor('10.5', 'USD')).toBe(1050);
    expect(toMinor('1000', 'JPY')).toBe(1000);
    expect(toMinor('-25.05', 'EGP')).toBe(-2505);

    expect(fromMinor(1050, 'USD')).toBe('10.50');
    expect(fromMinor(1000, 'JPY')).toBe('1000');
    expect(fromMinor(-5, 'USD')).toBe('-0.05');
    expect(formatMinor(1999, 'USD')).toBe('USD 19.99');
    expect(formatMinor(1000, 'JPY')).toBe('JPY 1000');
  });

  it('rejects malformed amounts or extra decimal places for a currency', () => {
    expect(() => toMinor('10.5', 'JPY')).toThrow(/decimal places/);
    expect(() => toMinor('10.555', 'USD')).toThrow(/decimal places/);
    expect(() => toMinor('abc', 'USD')).toThrow(/decimal number/);
  });

  it('converts a JPY amount without the fixed x100 error', () => {
    // 1000 JPY at 150 JPY per USD is about 6.67 USD = 667 minor units.
    expect(convertMinorUnits(1000, 'JPY', 'USD', 1 / 150)).toBe(667);
  });

  it('converts USD minor units to JPY minor units', () => {
    // 19.99 USD at 150 JPY per USD = 2998.5 JPY, rounded to whole yen.
    expect(convertMinorUnits(1999, 'USD', 'JPY', 150)).toBe(2999);
  });

  it('leaves same-currency amounts untouched', () => {
    expect(convertMinorUnits(1234, 'USD', 'USD', 1)).toBe(1234);
  });
});
