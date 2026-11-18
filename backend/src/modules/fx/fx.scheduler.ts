import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { FxService } from './fx.service';

/**
 * The FX daily refresh. Registered only when ENABLE_SCHEDULER is true on this
 * machine (PLAN.md 8.7); the lease inside FxService protects the shared DB.
 */
@Injectable()
export class FxScheduler {
  private readonly logger = new Logger(FxScheduler.name);

  constructor(
    private readonly fx: FxService,
    private readonly config: ConfigService,
  ) {}

  @Cron('0 15 1 * * *', { name: 'fx_daily_refresh' })
  async refreshDaily(): Promise<void> {
    if (!this.config.get<boolean>('ENABLE_SCHEDULER')) return;
    try {
      await this.fx.refreshIfStale();
    } catch (error) {
      this.logger.warn(`FX daily refresh failed: ${(error as Error).message}`);
    }
  }
}