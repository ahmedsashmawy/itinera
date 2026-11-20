import {
  LOCKOUT_MS,
  MAX_FAILED_ATTEMPTS,
  isLocked,
  recordFailure,
  recordSuccess,
} from '../../src/modules/auth/lockout';

function at(minutesFromNow: number): Date {
  return new Date(Date.UTC(2026, 10, 18, 12, 0, 0) + minutesFromNow * 60_000);
}

describe('lockout arithmetic (ACC-05)', () => {
  it('does not lock before the fifth consecutive failure', () => {
    let state = { failedLoginAttempts: 0 };
    for (let attempt = 1; attempt < MAX_FAILED_ATTEMPTS; attempt += 1) {
      state = recordFailure(state, at(0));
      expect(state.failedLoginAttempts).toBe(attempt);
    }
    expect(isLocked({ ...state, lockedUntil: null }, at(0))).toBe(false);
  });

  it('locks for 15 minutes on the fifth failure and clears the counter', () => {
    const fourth = { failedLoginAttempts: 4 };
    const result = recordFailure(fourth, at(0));

    expect(result.locked).toBe(true);
    expect(result.failedLoginAttempts).toBe(0);
    expect(result.lockedUntil?.getTime()).toBe(at(0).getTime() + LOCKOUT_MS);
  });

  it('reports a live lock and ignores the password path', () => {
    const result = recordFailure({ failedLoginAttempts: 0, lockedUntil: at(10) }, at(0));
    expect(result.locked).toBe(true);
    expect(result.lockedUntil?.getTime()).toBe(at(10).getTime());
  });

  it('starts a fresh window once the lock has expired', () => {
    const result = recordFailure({ failedLoginAttempts: 0, lockedUntil: at(-1) }, at(0));
    expect(result.locked).toBe(false);
    expect(result.failedLoginAttempts).toBe(1);
  });

  it('resets everything on success', () => {
    expect(recordSuccess()).toEqual({ failedLoginAttempts: 0, lockedUntil: null });
  });
});