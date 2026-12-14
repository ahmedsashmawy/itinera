import 'reflect-metadata';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { MongoMemoryServer } from 'mongodb-memory-server';

async function main(): Promise<void> {
  const server = await MongoMemoryServer.create();
  let app: Awaited<ReturnType<typeof NestFactory.create>> | undefined;

  try {
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = server.getUri();
    process.env.MONGODB_DB = 'openapi_export';
    process.env.JWT_ACCESS_SECRET = 'openapi_export_access_secret_32chars_min';
    process.env.JWT_REFRESH_SECRET = 'openapi_export_refresh_secret_32chars_min';
    process.env.PLATFORM_CURRENCY = 'USD';
    process.env.ENABLE_SCHEDULER = 'false';
    process.env.ENABLE_PAYMENT_RECONCILE = 'false';

    const [{ AppModule }, { configureApp }] = await Promise.all([
      import('../src/app.module'),
      import('../src/app.setup'),
    ]);

    app = await NestFactory.create(AppModule, { logger: ['error'] });
    const document = configureApp(app);

    const outPath = resolve(__dirname, '..', '..', 'docs', 'api', 'openapi.json');
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
    console.log(`Exported OpenAPI document (${Object.keys(document.paths).length} paths) to ${outPath}`);
  } finally {
    await app?.close();
    await server.stop();
  }
}

void main();
