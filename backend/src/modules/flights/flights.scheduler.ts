import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model } from 'mongoose';
import { JobLeaseService } from '../../common/leases/job-lease.service';
import { Flight, FlightDocument } from '../../database/schemas/flight-catalog.schema';

/**
 * FLT-30: a Scheduled flight becomes Departed once its departure has passed.
 * One lease per run (PLAN.md 8.7) so several servers produce a single sweep.
 */
@Injectable()
export class FlightStatusScheduler {
  private readonly logger = new Logger(FlightStatusScheduler.name);
  private static readonly JOB = 'flights_mark_departed';

  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<FlightDocument>,
    private readonly leases: JobLeaseService,
    private readonly config: ConfigService,
  ) {}

  /** Also called directly by the e2e suite; returns how many rows moved. */
  async sweep(now: Date = new Date()): Promise<number> {
    const result = await this.flights.updateMany(
      { status: 'scheduled', departureUtc: { $lte: now } },
      { $set: { status: 'departed' } },
    );
    return result.modifiedCount;
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async run(): Promise<void> {
    if (this.config.get<string>('ENABLE_SCHEDULER') !== 'true') return;

    await this.leases.runIfAcquired(FlightStatusScheduler.JOB, 55_000, async () => {
      const swept = await this.sweep();
      if (swept > 0) this.logger.log(`Marked ${swept} flight(s) Departed.`);
    });
  }
}
