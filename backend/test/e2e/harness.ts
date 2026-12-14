import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection, Types } from 'mongoose';
import request from 'supertest';

export interface Harness {
  app: INestApplication;
  server: ReturnType<INestApplication['getHttpServer']>;
  connection: Connection;
  /** Closes the app, the Mongoose connection and the in-memory replica set. */
  close(): Promise<void>;
}

export type Agent = ReturnType<typeof request.agent>;

/**
 * Boots the real application against a disposable travel_e2e database.
 * Default target is an in-memory single-node replica set, which supports
 * withTransaction and never touches the shared cluster; set E2E_MONGODB_URI to
 * point the suite at a dedicated cluster instead.
 */
export async function createHarness(): Promise<Harness> {
  const memoryServer = await startDatabase();

  // Imported after the database URI is fixed: ConfigModule captures the
  // environment when AppModule is loaded, so a static import would pin the
  // suite to whatever .env held.
  const [{ AppModule }, { configureApp }] = await Promise.all([
    import('../../src/app.module'),
    import('../../src/app.setup'),
  ]);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ rawBody: true });
  configureApp(app);

  const connection = app.get<Connection>(getConnectionToken());
  if (!connection.name.endsWith('_e2e')) {
    await app.close();
    await memoryServer?.stop();
    throw new Error(`Refusing to run tests against "${connection.name}": the database name must end in _e2e.`);
  }

  await app.init();
  try {
    await clearCollections(connection);
  } catch (error) {
    await app.close();
    await memoryServer?.stop();
    throw new Error(
      `Could not reset "${connection.name}". Set E2E_MONGODB_URI to a disposable cluster, ` +
        `or grant the Atlas user readWrite on that database. Original: ${(error as Error).message}`,
      { cause: error },
    );
  }
  await connection.syncIndexes();

  return {
    app,
    server: app.getHttpServer(),
    connection,
    async close() {
      await app.close();
      await memoryServer?.stop();
    },
  };
}

async function startDatabase(): Promise<MongoMemoryReplSet | undefined> {
  const explicit = process.env.E2E_MONGODB_URI?.trim();
  if (explicit) {
    process.env.MONGODB_URI = explicit;
    return undefined;
  }

  const server = await MongoMemoryReplSet.create({
    // The library defaults each instance's launchTimeout to 10s, which flakes
    // when mongod starts cold on a busy machine (users.e2e-spec.ts hit this).
    instanceOpts: [{ launchTimeout: 60_000 }],
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  process.env.MONGODB_URI = server.getUri();
  return server;
}

/**
 * Clears every non-system collection with deleteMany so readWrite-only Atlas
 * users on travel_e2e work without needing dropDatabase / dbAdmin privileges.
 */
export async function clearCollections(connection: Connection): Promise<void> {
  const collections = await connection.db?.collections();
  for (const collection of collections ?? []) {
    if (collection.collectionName.startsWith('system.')) continue;
    await collection.deleteMany({});
  }
}

export const TEST_PASSWORD = 'Password1';

export const REFERENCE_ROWS = {
  countries: [
    { _id: 'EG', name: 'Egypt', currency: 'EGP' },
    { _id: 'JP', name: 'Japan', currency: 'JPY' },
    { _id: 'US', name: 'United States', currency: 'USD' },
  ],
  cities: [
    { _id: 'cairo', name: 'Cairo', countryCode: 'EG' },
    { _id: 'new_york', name: 'New York', countryCode: 'US' },
  ],
};

export async function seedReference(connection: Connection): Promise<void> {
  await connection
    .collection<{ _id: string; name: string; currency: string }>('countries')
    .insertMany(REFERENCE_ROWS.countries);
  await connection
    .collection<{ _id: string; name: string; countryCode: string }>('cities')
    .insertMany(REFERENCE_ROWS.cities);
}

export function newAgent(harness: Harness): Agent {
  return request.agent(harness.server);
}

export interface RegisteredUser {
  id: string;
  email: string;
  password: string;
  agent: Agent;
}

export async function registerUser(
  harness: Harness,
  overrides: { email?: string; name?: string; password?: string } = {},
): Promise<RegisteredUser> {
  const email = overrides.email ?? `user-${new Types.ObjectId().toHexString()}@example.com`;
  const password = overrides.password ?? TEST_PASSWORD;
  const agent = newAgent(harness);

  const response = await agent
    .post('/api/auth/register')
    .send({
      name: overrides.name ?? 'Test User',
      email,
      password,
      consentAccepted: true,
    })
    .expect(201);

  return { id: response.body.id, email, password, agent };
}

export async function createAdmin(harness: Harness, email = 'admin@travel.local'): Promise<Agent> {
  const passwordHash = await hash('AdminPass1');
  const now = new Date();
  await harness.connection.collection('users').insertOne({
    name: 'Admin',
    email,
    passwordHash,
    preferredCurrency: 'USD',
    role: 'admin',
    status: 'active',
    mustChangePassword: false,
    consentAcceptedAt: now,
    emailVerifiedAt: now,
    failedLoginAttempts: 0,
    createdAt: now,
    updatedAt: now,
  });

  const agent = newAgent(harness);
  await agent.post('/api/auth/login').send({ email, password: 'AdminPass1' }).expect(200);
  return agent;
}

export async function login(
  harness: Harness,
  email: string,
  password: string,
): Promise<{ agent: Agent; body: Record<string, unknown> }> {
  const agent = newAgent(harness);
  const response = await agent.post('/api/auth/login').send({ email, password });
  return { agent, body: response.body as Record<string, unknown> };
}

export function sessionCookie(response: request.Response, name: 'access' | 'refresh'): string | undefined {
  const header = response.headers['set-cookie'];
  const cookies = Array.isArray(header) ? header : header ? [header] : [];
  const match = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  return match?.split(';')[0].split('=')[1];
}

/** Fresh data per test without rebuilding the indexes the suite depends on. */
export async function resetDatabase(connection: Connection): Promise<void> {
  await clearCollections(connection);
  await seedReference(connection);
}
