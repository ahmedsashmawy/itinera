/** ACC-05 lockout policy constants and success reset, kept pure so they can be unit-tested. */
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;

/** A successful login resets both the counter and any expired lock. */
export function recordSuccess(): { failedLoginAttempts: number; lockedUntil: null } {
  return { failedLoginAttempts: 0, lockedUntil: null };
}
