/**
 * Briefed - Offline Queue Repository
 *
 * Repository for offline job queue operations.
 * Per TRD Section 7.1
 */

import { database, offlineQueueCollection, Q } from '@/db';
import { OfflineJob } from '@/db/models/OfflineJob';
import { createLogger } from '@/utils/logger';
import type { JobType, JobStatus, TranscriptionPayload, ExtractionPayload } from '@/types';

const log = createLogger('OfflineQueueRepository');

/**
 * Enqueue a new job
 */
export async function enqueueJob(
  jobType: JobType,
  payload: TranscriptionPayload | ExtractionPayload,
  sessionId: string
): Promise<OfflineJob> {
  try {
    const record = await database.write(async () => {
      return await offlineQueueCollection.create((job: OfflineJob) => {
        job.jobType = jobType;
        job.payload = JSON.stringify(payload);
        job.attempts = 0;
        job.status = 'pending';
        job.sessionId = sessionId;
      });
    });

    log.info(`Enqueued ${jobType} job: ${record.id}`);
    return record;
  } catch (error) {
    log.error('Failed to enqueue job', error);
    throw error;
  }
}

/**
 * Get job by ID
 */
export async function getJobById(jobId: string): Promise<OfflineJob | null> {
  try {
    const job = await offlineQueueCollection.find(jobId);
    return job;
  } catch (error) {
    log.warn(`Job not found: ${jobId}`);
    return null;
  }
}

/**
 * Get all pending jobs
 */
export async function getPendingJobs(): Promise<OfflineJob[]> {
  try {
    const jobs = await offlineQueueCollection
      .query(
        Q.where('status', 'pending'),
        Q.sortBy('created_at', Q.asc)
      )
      .fetch();

    return jobs;
  } catch (error) {
    log.error('Failed to fetch pending jobs', error);
    return [];
  }
}

/**
 * Get all processing jobs
 */
export async function getProcessingJobs(): Promise<OfflineJob[]> {
  try {
    const jobs = await offlineQueueCollection
      .query(
        Q.where('status', 'processing'),
        Q.sortBy('created_at', Q.asc)
      )
      .fetch();

    return jobs;
  } catch (error) {
    log.error('Failed to fetch processing jobs', error);
    return [];
  }
}

/**
 * Get all failed jobs
 */
export async function getFailedJobs(): Promise<OfflineJob[]> {
  try {
    const jobs = await offlineQueueCollection
      .query(
        Q.where('status', 'failed'),
        Q.sortBy('created_at', Q.desc)
      )
      .fetch();

    return jobs;
  } catch (error) {
    log.error('Failed to fetch failed jobs', error);
    return [];
  }
}

/**
 * Get all queued jobs
 */
export async function getAllQueuedJobs(): Promise<OfflineJob[]> {
  try {
    const jobs = await offlineQueueCollection
      .query(Q.sortBy('created_at', Q.asc))
      .fetch();

    return jobs;
  } catch (error) {
    log.error('Failed to fetch all queued jobs', error);
    return [];
  }
}

/**
 * Get pending jobs count
 */
export async function getPendingJobsCount(): Promise<number> {
  try {
    return await offlineQueueCollection
      .query(Q.where('status', 'pending'))
      .fetchCount();
  } catch (error) {
    log.error('Failed to count pending jobs', error);
    return 0;
  }
}

/**
 * Get failed jobs count
 */
export async function getFailedJobsCount(): Promise<number> {
  try {
    return await offlineQueueCollection
      .query(Q.where('status', 'failed'))
      .fetchCount();
  } catch (error) {
    log.error('Failed to count failed jobs', error);
    return 0;
  }
}

/**
 * Mark job as processing
 */
export async function markJobProcessing(jobId: string): Promise<void> {
  try {
    const job = await offlineQueueCollection.find(jobId);

    await database.write(async () => {
      await job.update((j: OfflineJob) => {
        j.status = 'processing';
      });
    });

    log.debug(`Job ${jobId} marked as processing`);
  } catch (error) {
    log.error('Failed to mark job processing', error);
    throw error;
  }
}

/**
 * Mark job as completed
 */
export async function markJobCompleted(jobId: string): Promise<void> {
  try {
    const job = await offlineQueueCollection.find(jobId);

    await database.write(async () => {
      await job.update((j: OfflineJob) => {
        j.status = 'completed';
      });
    });

    log.info(`Job ${jobId} completed`);
  } catch (error) {
    log.error('Failed to mark job completed', error);
    throw error;
  }
}

/**
 * Record job attempt
 */
export async function recordJobAttempt(
  jobId: string,
  maxAttempts: number = 3
): Promise<boolean> {
  try {
    const job = await offlineQueueCollection.find(jobId);
    const newAttempts = job.attempts + 1;

    await database.write(async () => {
      await job.update((j: OfflineJob) => {
        j.attempts = newAttempts;
        if (newAttempts >= maxAttempts) {
          j.status = 'failed';
        }
      });
    });

    log.debug(`Job ${jobId} attempt ${newAttempts}/${maxAttempts}`);
    return newAttempts < maxAttempts;
  } catch (error) {
    log.error('Failed to record job attempt', error);
    throw error;
  }
}

/**
 * Mark job as failed
 */
export async function markJobFailed(jobId: string): Promise<void> {
  try {
    const job = await offlineQueueCollection.find(jobId);

    await database.write(async () => {
      await job.update((j: OfflineJob) => {
        j.status = 'failed';
      });
    });

    log.warn(`Job ${jobId} marked as failed`);
  } catch (error) {
    log.error('Failed to mark job failed', error);
    throw error;
  }
}

/**
 * Retry a failed job
 */
export async function retryJob(jobId: string): Promise<void> {
  try {
    const job = await offlineQueueCollection.find(jobId);

    await database.write(async () => {
      await job.update((j: OfflineJob) => {
        j.status = 'pending';
        j.attempts = 0;
      });
    });

    log.info(`Job ${jobId} queued for retry`);
  } catch (error) {
    log.error('Failed to retry job', error);
    throw error;
  }
}

/**
 * Delete a job
 */
export async function deleteJob(jobId: string): Promise<void> {
  try {
    const job = await offlineQueueCollection.find(jobId);

    await database.write(async () => {
      await job.destroyPermanently();
    });

    log.info(`Deleted job ${jobId}`);
  } catch (error) {
    log.error('Failed to delete job', error);
    throw error;
  }
}

/**
 * Clear all failed jobs
 */
export async function clearFailedJobs(): Promise<number> {
  try {
    const jobs = await offlineQueueCollection
      .query(Q.where('status', 'failed'))
      .fetch();

    await database.write(async () => {
      for (const job of jobs) {
        await job.destroyPermanently();
      }
    });

    log.info(`Cleared ${jobs.length} failed jobs`);
    return jobs.length;
  } catch (error) {
    log.error('Failed to clear failed jobs', error);
    return 0;
  }
}

/**
 * Clear all jobs
 */
export async function clearAllJobs(): Promise<number> {
  try {
    const jobs = await offlineQueueCollection.query().fetch();

    await database.write(async () => {
      for (const job of jobs) {
        await job.destroyPermanently();
      }
    });

    log.info(`Cleared ${jobs.length} jobs`);
    return jobs.length;
  } catch (error) {
    log.error('Failed to clear all jobs', error);
    return 0;
  }
}

/**
 * Parse transcription payload from job
 */
export function parseTranscriptionPayload(job: OfflineJob): TranscriptionPayload | null {
  try {
    return JSON.parse(job.payload) as TranscriptionPayload;
  } catch (error) {
    log.error(`Failed to parse transcription payload for job ${job.id}`, error);
    return null;
  }
}

/**
 * Parse extraction payload from job
 */
export function parseExtractionPayload(job: OfflineJob): ExtractionPayload | null {
  try {
    return JSON.parse(job.payload) as ExtractionPayload;
  } catch (error) {
    log.error(`Failed to parse extraction payload for job ${job.id}`, error);
    return null;
  }
}

/**
 * Convert OfflineJob model to plain object
 */
export function jobToObject(job: OfflineJob): {
  id: string;
  jobType: JobType;
  payload: string;
  attempts: number;
  status: JobStatus;
  sessionId: string;
  createdAt: number;
  updatedAt: number;
} {
  return {
    id: job.id,
    jobType: job.jobType,
    payload: job.payload,
    attempts: job.attempts,
    status: job.status,
    sessionId: job.sessionId,
    createdAt: job.createdAt.getTime(),
    updatedAt: job.updatedAt.getTime(),
  };
}

/**
 * Get jobs by session ID
 */
export async function getJobsBySessionId(sessionId: string): Promise<OfflineJob[]> {
  try {
    const jobs = await offlineQueueCollection
      .query(
        Q.where('session_id', sessionId),
        Q.sortBy('created_at', Q.asc)
      )
      .fetch();

    return jobs;
  } catch (error) {
    log.error('Failed to fetch jobs by session', error);
    return [];
  }
}

/**
 * Delete jobs by session ID
 */
export async function deleteJobsBySessionId(sessionId: string): Promise<number> {
  try {
    const jobs = await offlineQueueCollection
      .query(Q.where('session_id', sessionId))
      .fetch();

    await database.write(async () => {
      for (const job of jobs) {
        await job.destroyPermanently();
      }
    });

    log.info(`Deleted ${jobs.length} jobs for session ${sessionId}`);
    return jobs.length;
  } catch (error) {
    log.error('Failed to delete jobs by session', error);
    return 0;
  }
}
