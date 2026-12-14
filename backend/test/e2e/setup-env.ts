import { config } from 'dotenv';

// Load backend/.env once, then force the values the suite depends on.
config({ path: '.env' });

// The shared database is never a test target (PLAN.md 4.1).
process.env.MONGODB_DB = 'travel_e2e';
process.env.NODE_ENV = 'test';
process.env.ENABLE_SCHEDULER = 'false';
process.env.EMAIL_VERIFICATION_REQUIRED = 'false';
process.env.SEED_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@travel.local';
process.env.SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin1234';

// Never inherit the local demo's currency/URL or its live mail and Stripe
// configuration. The suite always prices in USD against the local app, and a
// spec that needs mail or Stripe opts in locally (see payments.e2e-spec.ts).
process.env.PLATFORM_CURRENCY = 'USD';
process.env.APP_BASE_URL = 'http://localhost:3000';
delete process.env.MAIL_HOST;
delete process.env.STRIPE_SECRET_KEY;
delete process.env.STRIPE_WEBHOOK_SECRET;