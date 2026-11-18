import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JobLease, JobLeaseSchema } from '../database/schemas/job-lease.schema';
import { JobLeaseService } from './leases/job-lease.service';
import { SessionTokensService } from './auth/session-tokens.service';
import { TimezoneService } from './timezone/timezone.service';
import { TransactionRunner } from './transactions/transaction-runner.service';

/**
 * The shared primitives, one instance each (docs/PLAN.md 2.1):
 * TransactionRunner, Pagination (pure helpers), Timezone, NotificationWriter,
 * AuditWriter, plus the session-token service they all sit on.
 * Global so no module has an excuse to copy one.
 */
@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: JobLease.name, schema: JobLeaseSchema }])],
  providers: [SessionTokensService, TransactionRunner, TimezoneService, JobLeaseService],
  exports: [SessionTokensService, TransactionRunner, TimezoneService, JobLeaseService],
})
export class CommonModule {}