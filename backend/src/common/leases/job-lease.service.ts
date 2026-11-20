import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { hostname } from 'os';
import { Model } from 'mongoose';
import { JobLease, JobLeaseDocument } from '../../database/schemas/job-lease.schema';
import { isDuplicateKeyError } from '../errors/mongo-errors';

/**
 * docs/PLAN.md 8.7. Every background job takes one of these leases first; a
 * duplicate-key error from the upsert means another machine holds it.
 */
@Injectable()
export class JobLeaseService {
  private readonly logger = new Logger(JobLeaseService.name);
  private readonly owner = `${hostname()}:${process.pid}:${randomUUID().slice(0, 8)}`;
  private readonly activeLocal = new Set<string>();

  constructor(@InjectModel(JobLease.name) private readonly leases: Model<JobLeaseDocument>) {}

  /**
   * Runs `job` only when the lease is free or already held by this process and
   * not already active locally. Returns false when another caller owns it.
   */
  async runIfAcquired(job: string, ttlMs: number, fn: () => Promise<void>): Promise<boolean> {
    if (this.activeLocal.has(job)) {
      this.logger.debug(`Lease "${job}" is already running in this process; skipping.`);
      return false;
    }

    const now = new Date();
    const leaseUntil = new Date(now.getTime() + ttlMs);
    this.activeLocal.add(job);

    try {
      try {
        await this.leases.findOneAndUpdate(
          { _id: job, $or: [{ leaseUntil: { $lt: now } }, { owner: this.owner }] },
          { $set: { leaseUntil, owner: this.owner } },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          this.logger.debug(`Lease "${job}" is held by another machine; skipping.`);
          return false;
        }
        throw error;
      }

      try {
        await fn();
        return true;
      } finally {
        await this.leases
          .updateOne({ _id: job, owner: this.owner }, { $set: { leaseUntil: new Date(0) } })
          .exec();
      }
    } finally {
      this.activeLocal.delete(job);
    }
  }
}
