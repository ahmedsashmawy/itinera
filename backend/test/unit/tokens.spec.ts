import { generateTemporaryPassword, hashToken, randomToken } from '../../src/common/security/tokens';
import { passwordMeetsRule } from '../../src/common/security/password.rules';

describe('security tokens', () => {
  it('generates a 12-character temporary password that meets the rule (ACC-07a)', () => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const password = generateTemporaryPassword();
      expect(password).toHaveLength(12);
      expect(passwordMeetsRule(password)).toBe(true);
    }
  });

  it('does not repeat tokens', () => {
    expect(randomToken()).not.toBe(randomToken());
  });

  it('stores only a stable sha256 hash', () => {
    const token = randomToken();
    expect(hashToken(token)).toHaveLength(64);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toContain(token);
  });
});