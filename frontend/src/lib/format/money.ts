/** Single currency used by platform prices, payments and refunds (PAY-04). */
export const PLATFORM_CURRENCY = (
  process.env.NEXT_PUBLIC_PLATFORM_CURRENCY || 'EGP'
).toUpperCase();

/**
 * PAY-04 / ITN-18: Integer minor-unit currency formatting.
 * JPY carries exponent 0; standard ISO currencies carry exponent 2.
 */
const ZERO_DECIMAL_CURRENCIES = new Set([
  'JPY',
  'KRW',
  'VND',
  'CLP',
  'ISK',
  'UGX',
  'RWF',
  'BIF',
  'DJF',
  'GNF',
  'KMF',
  'MGA',
  'PYG',
  'VUV',
  'XAF',
  'XOF',
  'XPF',
]);

export function currencyExponent(currency: string): number {
  const code = currency.trim().toUpperCase();
  if (!code) return 2;
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
  try {
    const digits = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
    }).resolvedOptions().maximumFractionDigits;
    if (typeof digits === 'number' && Number.isInteger(digits) && digits >= 0) {
      return digits;
    }
  } catch {
    // Unknown ISO codes fall back to 2 decimals.
  }
  return 2;
}

export function formatMoney(
  amountMinor: number,
  currency = PLATFORM_CURRENCY,
  locale = 'en-US',
): string {
  const code = currency.trim().toUpperCase() || PLATFORM_CURRENCY;
  const exponent = currencyExponent(code);
  const divisor = 10 ** exponent;
  const majorValue = amountMinor / divisor;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(majorValue);
}

export function toMinorUnits(majorAmount: number, currency = PLATFORM_CURRENCY): number {
  const exponent = currencyExponent(currency);
  return Math.round(majorAmount * 10 ** exponent);
}
