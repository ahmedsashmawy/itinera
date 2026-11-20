/** ACC-05 lockout arithmetic, kept pure so it can be unit-tested. */
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;

export interface LockState {
  failedLoginAttempts: number;
  lockedUntil?: Date | null;
}

export interface FailureResult {
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  locked: boolean;
}

export function isLocked(state: LockState, now: Date): boolean {
  return Boolean(state.lockedUntil && state.lockedUntil.getTime() > now.getTime());
}

/**
 * Five consecutive failures lock the account for 15 minutes. The counter is
 * cleared when the lock is set, so the window after it expires starts fresh.
 */
export function recordFailure(state: LockState, now: Date): FailureResult {
  if (isLocked(state, now)) {
    return {
      failedLoginAttempts: state.failedLoginAttempts,
      lockedUntil: state.lockedUntil ?? null,
      locked: true,
    };
  }

  const attempts = (state.failedLoginAttempts ?? 0) + 1;
  if (attempts >= MAX_FAILED_ATTEMPTS) {
    return {
      failedLoginAttempts: 0,
      lockedUntil: new Date(now.getTime() + LOCKOUT_MS),
      locked: true,
    };
  }

  return { failedLoginAttempts: attempts, lockedUntil: null, locked: false };
}

/** A successful login resets both the counter and any expired lock. */
export function recordSuccess(): { failedLoginAttempts: number; lockedUntil: null } {
  return { failedLoginAttempts: 0, lockedUntil: null };
}