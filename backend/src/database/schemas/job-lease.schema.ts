import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

/**
 * job_leases - docs/PLAN.md 8.7. One row per background job name; the
 * findOneAndUpdate in JobLeaseService decides which machine runs the job.
 */
@Schema({ collection: 'job_leases', versionKey: false })
export class JobLease {
  @Prop({ required: true })
  _id: string;

  @Prop({ required: true, type: Date })
  leaseUntil: Date;

  @Prop({ required: true })
  owner: string;
}

export type JobLeaseDocument = HydratedDocument<JobLease>;

export const JobLeaseSchema = SchemaFactory.createForClass(JobLease);