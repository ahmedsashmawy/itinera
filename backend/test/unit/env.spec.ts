import { platformCurrency, validateEnv } from '../../src/config/env';

const VALID_ENV = {
  MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/?retryWrites=true',
  MONGODB_DB: 'travel',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  PLATFORM_CURRENCY: 'usd',
};

describe('validateEnv', () => {
  it('normalises defaults and parses boolean and numeric flags', () => {
    const env = validateEnv({
      ...VALID_ENV,
      PORT: '4000',
      ENABLE_SCHEDULER: 'true',
      MAX_UPLOAD_MB: '10',
    });

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.PLATFORM_CURRENCY).toBe('USD');
    expect(env.ENABLE_SCHEDULER).toBe(true);
    expect(env.EMAIL_VERIFICATION_REQUIRED).toBe(false);
    expect(env.DEMO_MODE).toBe(false);
    expect(env.MAX_UPLOAD_MB).toBe(10);

    const demoEnv = validateEnv({ ...VALID_ENV, DEMO_MODE: 'true' });
    expect(demoEnv.DEMO_MODE).toBe(true);
  });

  it('fails fast with every problem listed when required values or secrets are invalid', () => {
    expect(() =>
      validateEnv({
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'short',
        CORS_ORIGIN: '*',
        PORT: '0',
      }),
    ).toThrow(/MONGODB_URI is required/);

    expect(() =>
      validateEnv({
        ...VALID_ENV,
        JWT_REFRESH_SECRET: VALID_ENV.JWT_ACCESS_SECRET,
        CORS_ORIGIN: '*',
      }),
    ).toThrow(/JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ/);

    expect(() =>
      validateEnv({
        ...VALID_ENV,
        CORS_ORIGIN: 'http://localhost:3000, *',
      }),
    ).toThrow(/CORS_ORIGIN cannot contain wildcard/);
  });
});

describe('platformCurrency', () => {
  it('uppercases configured values, trims whitespace, and defaults to USD when unset or blank', () => {
    const configWith = (value: string | undefined) => ({
      get: () => value,
    });

    expect(platformCurrency(configWith('egp'))).toBe('EGP');
    expect(platformCurrency(configWith(' eur '))).toBe('EUR');
    expect(platformCurrency(configWith(''))).toBe('USD');
    expect(platformCurrency(configWith('   '))).toBe('USD');
    expect(platformCurrency(configWith(undefined))).toBe('USD');
  });
});
