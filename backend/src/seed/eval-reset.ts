import { NestFactory } from '@nestjs/core';
import { EvalSeedModule } from './eval/eval.module';
import { EvalSeedService } from './eval/eval-seed.service';
import { parseEvalArgs } from './eval/eval-support';

/**
 * `npm run seed:reset -- --date YYYY-MM-DD [--reapply-only]`
 * Full reset restores "Yes - restore" rows and deletes "Yes - remove" live
 * entities; --reapply-only just refreshes U4, HOLD-F5, FB7, HB3 and S1.
 */
async function main(): Promise<void> {
  const args = parseEvalArgs(process.argv.slice(2));
  const app = await NestFactory.createApplicationContext(EvalSeedModule);
  try {
    await app.get(EvalSeedService).reset(args);
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  console.error(`Eval reset failed: ${error.message}`);
  process.exit(1);
});
