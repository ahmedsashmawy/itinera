import { randomInt } from 'node:crypto';

/**
 * Crockford base32: uppercase, and no I, L, O or U, so a reference read aloud
 * or typed from a screen cannot confuse 0/O or 1/I/L.
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const LENGTH = 8;
export const HOTEL_REFERENCE_PATTERN = /^HB-[0-9A-HJKMNP-TV-Z]{8}$/;

/**
 * HTL-17: the user-facing booking reference, issued at confirmation
 * (`api-conventions.md` 3: uppercase, unique). 32^8 ≈ 10^12 values make a
 * collision unlikely, not impossible: uniqueness is the partial unique index
 * on `reference`, and the confirm path generates a new one on a duplicate key.
 */
export function generateHotelReference(random: (max: number) => number = randomInt): string {
  let body = '';
  for (let i = 0; i < LENGTH; i++) body += ALPHABET[random(ALPHABET.length)];
  return `HB-${body}`;
}
