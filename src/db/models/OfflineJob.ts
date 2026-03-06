/**
 * Briefed - Offline Job Model
 *
 * WatermelonDB model for offline queue jobs.
 * Per TRD Section 7.1
 */

import { Model } from '@nozbe/watermelondb';
import { field, readonly, date } from '@nozbe/watermelondb/decorators';
import type { JobType, JobStatus } from '@/types';

/**
 * Offline Job Model
 *
 * Represents a job in the offline processing queue.
 */
export class OfflineJob extends Model {
  static table = 'offline_queue';

  // Fields
  @field('job_type') jobType!: JobType;
  @field('payload') payload!: string;
  @field('attempts') attempts!: number;
  @field('status') status!: JobStatus;
  @field('session_id') sessionId!: string;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}

/**
 * Offline job factory
 */
export const createOfflineJobData = (
  jobType: JobType,
  payload: string,
  sessionId: string
) => ({
  job_type: jobType,
  payload,
  attempts: 0,
  status: 'pending' as JobStatus,
  session_id: sessionId,
  created_at: Date.now(),
  updated_at: Date.now(),
});
