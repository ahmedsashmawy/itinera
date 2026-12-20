export interface Env {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  APP_BASE_URL: string;
  CORS_ORIGIN: string;
  MONGODB_URI: string;
  MONGODB_DB: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_PUBLISHABLE_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  PLATFORM_CURRENCY: string;
  FX_API_KEY?: string;
  FX_API_BASE: string;
  MAIL_HOST?: string;
  MAIL_PORT?: number;
  MAIL_USER?: string;
  MAIL_PASS?: string;
  MAIL_FROM?: string;
  EMAIL_VERIFICATION_REQUIRED: boolean;
  ENABLE_SCHEDULER: boolean;
  ENABLE_PAYMENT_RECONCILE: boolean;
  DEMO_MODE: boolean;
  UPLOAD_DIR: string;
  MAX_UPLOAD_MB: number;
  SEED_ADMIN_EMAIL?: string;
  SEED_ADMIN_PASSWORD?: string;
}

const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;

export const DEFAULT_PLATFORM_CURRENCY = 'USD';

/** Reads the uppercased platform currency (PAY-04) from Nest ConfigService. */
export function platformCurrency(config: {
  get(propertyPath: 'PLATFORM_CURRENCY'): string | undefined;
}): string {
  return (config.get('PLATFORM_CURRENCY')?.trim() || DEFAULT_PLATFORM_CURRENCY).toUpperCase();
}

/**
 * Validates the 26 variables from PLAN.md section 7 at startup so missing or
 * invalid configuration fails fast with all issues listed together.
 */
export function validateEnv(raw: Record<string, unknown>): Env {
  const errors: string[] = [];

  const nodeEnv = readNodeEnv(raw.NODE_ENV, errors);
  const port = readPositiveInt(raw.PORT, 3000, 'PORT', errors);
  const appBaseUrl = readString(raw.APP_BASE_URL) ?? 'http://localhost:3000';
  const corsOrigin = readString(raw.CORS_ORIGIN) ?? appBaseUrl;
  const mongodbUri = requireString(raw.MONGODB_URI, 'MONGODB_URI', errors);
  const mongodbDb = requireString(raw.MONGODB_DB, 'MONGODB_DB', errors);
  const jwtAccessSecret = requireSecret(raw.JWT_ACCESS_SECRET, 'JWT_ACCESS_SECRET', errors);
  const jwtRefreshSecret = requireSecret(raw.JWT_REFRESH_SECRET, 'JWT_REFRESH_SECRET', errors);
  const platformCurrencyRaw = requireString(raw.PLATFORM_CURRENCY, 'PLATFORM_CURRENCY', errors).toUpperCase();
  const fxApiBase = readString(raw.FX_API_BASE) ?? 'https://api.fxratesapi.com';
  const uploadDir = readString(raw.UPLOAD_DIR) ?? './uploads';
  const maxUploadMb = readPositiveNumber(raw.MAX_UPLOAD_MB, 5, 'MAX_UPLOAD_MB', errors);
  const mailPort = readOptionalPositiveInt(raw.MAIL_PORT, 'MAIL_PORT', errors);

  if (jwtAccessSecret && jwtRefreshSecret && jwtAccessSecret === jwtRefreshSecret) {
    errors.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ');
  }

  if (
    corsOrigin
      .split(',')
      .map((origin) => origin.trim())
      .includes('*')
  ) {
    errors.push('CORS_ORIGIN cannot contain wildcard "*" when cookie credentials are enabled');
  }

  if (platformCurrencyRaw && !CURRENCY_CODE_PATTERN.test(platformCurrencyRaw)) {
    errors.push('PLATFORM_CURRENCY must be a 3-letter ISO currency code');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment:\n- ${errors.join('\n- ')}`);
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    APP_BASE_URL: appBaseUrl,
    CORS_ORIGIN: corsOrigin,
    MONGODB_URI: mongodbUri,
    MONGODB_DB: mongodbDb,
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    STRIPE_SECRET_KEY: readString(raw.STRIPE_SECRET_KEY),
    STRIPE_PUBLISHABLE_KEY: readString(raw.STRIPE_PUBLISHABLE_KEY),
    STRIPE_WEBHOOK_SECRET: readString(raw.STRIPE_WEBHOOK_SECRET),
    PLATFORM_CURRENCY: platformCurrencyRaw,
    FX_API_KEY: readString(raw.FX_API_KEY),
    FX_API_BASE: fxApiBase,
    MAIL_HOST: readString(raw.MAIL_HOST),
    MAIL_PORT: mailPort,
    MAIL_USER: readString(raw.MAIL_USER),
    MAIL_PASS: readString(raw.MAIL_PASS),
    MAIL_FROM: readString(raw.MAIL_FROM),
    EMAIL_VERIFICATION_REQUIRED: readBool(raw.EMAIL_VERIFICATION_REQUIRED, false),
    ENABLE_SCHEDULER: readBool(raw.ENABLE_SCHEDULER, false),
    ENABLE_PAYMENT_RECONCILE: readBool(raw.ENABLE_PAYMENT_RECONCILE, false),
    DEMO_MODE: readBool(raw.DEMO_MODE, false),
    UPLOAD_DIR: uploadDir,
    MAX_UPLOAD_MB: maxUploadMb,
    SEED_ADMIN_EMAIL: readString(raw.SEED_ADMIN_EMAIL),
    SEED_ADMIN_PASSWORD: readString(raw.SEED_ADMIN_PASSWORD),
  };
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function requireString(value: unknown, key: string, errors: string[]): string {
  const text = readString(value);
  if (!text) {
    errors.push(`${key} is required`);
    return '';
  }
  return text;
}

function requireSecret(value: unknown, key: string, errors: string[]): string {
  const text = requireString(value, key, errors);
  if (text && text.length < 32) {
    errors.push(`${key} must be at least 32 characters`);
  }
  return text;
}

function readNodeEnv(value: unknown, errors: string[]): Env['NODE_ENV'] {
  if (value === undefined || value === '') return 'development';
  if (value === 'development' || value === 'test' || value === 'production') {
    return value;
  }
  errors.push('NODE_ENV must be development, test or production');
  return 'development';
}

function readPositiveInt(value: unknown, fallback: number, key: string, errors: string[]): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    errors.push(`${key} must be a positive integer`);
    return fallback;
  }
  return parsed;
}

function readOptionalPositiveInt(value: unknown, key: string, errors: string[]): number | undefined {
  if (value === undefined || value === '') return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    errors.push(`${key} must be a positive integer`);
    return undefined;
  }
  return parsed;
}

function readPositiveNumber(value: unknown, fallback: number, key: string, errors: string[]): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    errors.push(`${key} must be a positive number`);
    return fallback;
  }
  return parsed;
}

function readBool(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string' && typeof value !== 'number') return fallback;
  const text = String(value).trim().toLowerCase();
  if (['true', '1', 'yes'].includes(text)) return true;
  if (['false', '0', 'no'].includes(text)) return false;
  return fallback;
}
