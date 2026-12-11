import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JobLeaseService } from '../../common/leases/job-lease.service';
import { Env } from '../../config/env';
import { RefundsService } from './refunds.service';

/**
 * PAY-03 recovery: resends refunds whose Stripe call failed, on the backoff in
 * `REFUND_RETRY_DELAYS_MS`. One lease per run (PLAN.md 8.7) so several servers
 * produce a single sweep.
 */
@Injectable()
export class RefundsRetryScheduler {
  private readonly logger = new Logger(RefundsRetryScheduler.name);
  private static readonly JOB = 'refunds_retry_failed';

  constructor(
    private readonly refunds: RefundsService,
    private readonly leases: JobLeaseService,
    private readonly config: ConfigService<Env>,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES, { name: RefundsRetryScheduler.JOB })
  async run(): Promise<void> {
    if (!this.config.get<boolean>('ENABLE_SCHEDULER')) return;

    try {
      await this.leases.runIfAcquired(RefundsRetryScheduler.JOB, 240_000, async () => {
        const settled = await this.refunds.retryFailedRefunds();
        if (settled > 0) this.logger.log(`Resent ${settled} failed refund(s).`);
      });
    } catch (error) {
      this.logger.warn(`Refund retry sweep failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
