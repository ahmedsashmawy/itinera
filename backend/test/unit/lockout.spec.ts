import { LOCKOUT_MS, MAX_FAILED_ATTEMPTS, recordSuccess } from '../../src/modules/auth/lockout';

describe('lockout policy (ACC-05)', () => {
  it('uses a five-attempt threshold and a 15-minute lockout', () => {
    expect(MAX_FAILED_ATTEMPTS).toBe(5);
    expect(LOCKOUT_MS).toBe(15 * 60 * 1000);
  });

  it('resets everything on success', () => {
    expect(recordSuccess()).toEqual({ failedLoginAttempts: 0, lockedUntil: null });
  });
});
