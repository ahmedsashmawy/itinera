import { assertPasswordRule, passwordMeetsRule } from '../../src/common/security/password.rules';

describe('password rule (ACC-01)', () => {
  it.each(['Password1', 'a1234567', '12345678a', 'Abcdefg1', 'x'.repeat(120) + '1a'])(
    'accepts %s',
    (password) => {
      expect(passwordMeetsRule(password)).toBe(true);
    },
  );

  it.each(['Password', '12345678', 'Short1', '', 'abcdefgh', '!!!!!!!!1'])(
    'rejects %s',
    (password) => {
      expect(passwordMeetsRule(password)).toBe(false);
    },
  );

  it('rejects a password over the maximum length', () => {
    expect(passwordMeetsRule('a'.repeat(128) + '1')).toBe(false);
  });

  it('raises VALIDATION_FAILED with the field name', () => {
    expect(() => assertPasswordRule('weak', 'newPassword')).toThrow(/does not meet/);
    try {
      assertPasswordRule('weak', 'newPassword');
    } catch (error) {
      expect(error).toMatchObject({
        code: 'VALIDATION_FAILED',
        details: [{ field: 'newPassword' }],
      });
    }
  });
});