import { createHash, randomBytes, randomInt } from 'crypto';

/** Opaque token for email verification and password reset links. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** Only hashes are stored: email_verifications and password_reset_tokens hold no plaintext. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const TEMP_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const DIGITS = '23456789';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/**
 * ACC-07a temporary password: 12 characters, always at least one letter and one
 * digit so the generated value passes the same rule the user must meet.
 */
export function generateTemporaryPassword(length = 12): string {
  const characters = [DIGITS[randomInt(DIGITS.length)], LETTERS[randomInt(LETTERS.length)]];
  while (characters.length < length) {
    characters.push(TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)]);
  }
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swap = randomInt(index + 1);
    [characters[index], characters[swap]] = [characters[swap], characters[index]];
  }
  return characters.join('');
}