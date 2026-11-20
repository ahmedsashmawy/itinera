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