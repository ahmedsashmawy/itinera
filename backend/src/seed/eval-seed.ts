import { NestFactory } from '@nestjs/core';
import { EvalSeedModule } from './eval/eval.module';
import { EvalSeedService } from './eval/eval-seed.service';
import { parseEvalArgs } from './eval/eval-support';

/**
 * `npm run seed:eval -- --date YYYY-MM-DD`
 * Defaults to 2026-12-14 (or EVAL_DATE). See eval-reset.ts for the reset path.
 */
async function main(): Promise<void> {
  const args = parseEvalArgs(process.argv.slice(2));
  const app = await NestFactory.createApplicationContext(EvalSeedModule);
  try {
    await app.get(EvalSeedService).seed(args);
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  // Never print a key, URI or password: an Atlas/Stripe error already names its host.
  console.error(`Eval seed failed: ${error.message}`);
  process.exit(1);
});
