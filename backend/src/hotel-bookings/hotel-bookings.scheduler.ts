import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';

import { JobLeaseService } from '../common/leases/job-lease.service';
import { HotelBookingService } from './booking/hotel-booking.service';

/** `PLAN.md` 8.7: a job holds its lease for 45 s. */
const LEASE_TTL_MS = 45_000;

export const HOTEL_JOBS = {
  holdSweep: 'hotel_hold_sweep',
  completion: 'hotel_completion',
} as const;

/**
 * The hotel lane's background jobs (`PLAN.md` 8.7): the hold sweep every 30 s
 * (HTL-18) and Confirmed > Completed every minute (HTL-23). Each runs only when
 * ENABLE_SCHEDULER is true on this machine and only while it holds the job
 * lease, so a second machine is a no-op rather than a duplicate run.
 * The handlers only delegate; the rules live in HotelBookingService.
 */
@Injectable()
export class HotelBookingsScheduler {
  private readonly logger = new Logger(HotelBookingsScheduler.name);

  constructor(
    private readonly bookings: HotelBookingService,
    private readonly leases: JobLeaseService,
    private readonly config: ConfigService,
  ) {}

  @Cron(CronExpression.EVERY_30_SECONDS, { name: HOTEL_JOBS.holdSweep })
  async sweepLapsedHolds(): Promise<void> {
    await this.runJob(HOTEL_JOBS.holdSweep, () => this.bookings.expireLapsedHolds());
  }

  @Cron(CronExpression.EVERY_MINUTE, { name: HOTEL_JOBS.completion })
  async completeFinishedStays(): Promise<void> {
    await this.runJob(HOTEL_JOBS.completion, () => this.bookings.completeFinishedStays());
  }

  /** A failed run is logged and retried on the next tick; throwing would only kill this tick. */
  private async runJob(job: string, work: () => Promise<number>): Promise<void> {
    if (!this.config.get<boolean>('ENABLE_SCHEDULER')) return;
    try {
      await this.leases.runIfAcquired(job, LEASE_TTL_MS, async () => {
        const moved = await work();
        if (moved > 0) this.logger.log(`${job}: ${moved} booking(s) moved.`);
      });
    } catch (error) {
      this.logger.warn(`${job} failed: ${(error as Error).message}`);
    }
  }
}
