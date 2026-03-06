/**
 * Briefed - Offline Queue Hooks
 *
 * React hooks for offline queue operations.
 * Per TRD Section 10.1
 */

import { useState, useEffect, useCallback } from 'react';
import {
  enqueueJob,
  getPendingJobs,
  getProcessingJobs,
  getFailedJobs,
  getAllQueuedJobs,
  getPendingJobsCount,
  markJobProcessing,
  markJobCompleted,
  recordJobAttempt,
  markJobFailed,
  retryJob,
  deleteJob,
  clearFailedJobs,
  clearAllJobs,
  parseTranscriptionPayload,
  parseExtractionPayload,
} from '../offlineQueueRepository';
import { OfflineJob } from '@/db/models/OfflineJob';
import { createLogger } from '@/utils/logger';
import type { JobType, TranscriptionPayload, ExtractionPayload } from '@/types';

const log = createLogger('OfflineQueueHooks');

/**
 * Job status interface for UI
 */
export interface JobStatusInfo {
  id: string;
  jobType: JobType;
  status: 'pending' | 'processing' | 'failed';
  attempts: number;
  createdAt: number;
  payload: TranscriptionPayload | ExtractionPayload | null;
}

/**
 * Convert OfflineJob to JobStatusInfo
 */
function jobToStatusInfo(job: OfflineJob): JobStatusInfo {
  const payload = job.jobType === 'transcription'
    ? parseTranscriptionPayload(job)
    : parseExtractionPayload(job);

  return {
    id: job.id,
    jobType: job.jobType as JobType,
    status: job.status as 'pending' | 'processing' | 'failed',
    attempts: job.attempts,
    createdAt: new Date(job.createdAt).getTime(),
    payload,
  };
}

/**
 * Hook to get pending jobs
 * Per Agent Prompt Phase 3 requirement
 */
export function usePendingQueue(): {
  jobs: JobStatusInfo[];
  isLoading: boolean;
  error: Error | null;
  count: number;
  refresh: () => Promise<void>;
} {
  const [jobs, setJobs] = useState<JobStatusInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [count, setCount] = useState(0);

  const fetchJobs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const results = await getPendingJobs();
      setJobs(results.map(jobToStatusInfo));
      setCount(results.length);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch pending jobs'));
      log.error('usePendingQueue error', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  return {
    jobs,
    isLoading,
    error,
    count,
    refresh: fetchJobs,
  };
}

/**
 * Hook to get all queued jobs (pending + processing)
 */
export function useAllQueuedJobs(): {
  jobs: JobStatusInfo[];
  isLoading: boolean;
  error: Error | null;
  pendingCount: number;
  processingCount: number;
  failedCount: number;
} {
  const [jobs, setJobs] = useState<JobStatusInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const results = await getAllQueuedJobs();
        setJobs(results.map(jobToStatusInfo));
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch queued jobs'));
        log.error('useAllQueuedJobs error', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetch();
  }, []);

  const pendingCount = jobs.filter((j) => j.status === 'pending').length;
  const processingCount = jobs.filter((j) => j.status === 'processing').length;
  const failedCount = jobs.filter((j) => j.status === 'failed').length;

  return {
    jobs,
    isLoading,
    error,
    pendingCount,
    processingCount,
    failedCount,
  };
}

/**
 * Hook to get failed jobs
 */
export function useFailedJobs(): {
  jobs: JobStatusInfo[];
  isLoading: boolean;
  error: Error | null;
} {
  const [jobs, setJobs] = useState<JobStatusInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const results = await getFailedJobs();
        setJobs(results.map(jobToStatusInfo));
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch failed jobs'));
        log.error('useFailedJobs error', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetch();
  }, []);

  return { jobs, isLoading, error };
}

/**
 * Hook for offline queue actions
 */
export function useOfflineQueueActions(): {
  enqueue: (jobType: JobType, payload: TranscriptionPayload | ExtractionPayload, sessionId: string) => Promise<JobStatusInfo>;
  startProcessing: (jobId: string) => Promise<void>;
  complete: (jobId: string) => Promise<void>;
  recordAttempt: (jobId: string) => Promise<boolean>;
  fail: (jobId: string) => Promise<void>;
  retry: (jobId: string) => Promise<void>;
  remove: (jobId: string) => Promise<void>;
  clearFailed: () => Promise<number>;
  clearAll: () => Promise<number>;
} {
  const enqueue = useCallback(async (
    jobType: JobType,
    payload: TranscriptionPayload | ExtractionPayload,
    sessionId: string
  ): Promise<JobStatusInfo> => {
    const job = await enqueueJob(jobType, payload, sessionId);
    return jobToStatusInfo(job);
  }, []);

  const startProcessing = useCallback(async (jobId: string) => {
    await markJobProcessing(jobId);
  }, []);

  const complete = useCallback(async (jobId: string) => {
    await markJobCompleted(jobId);
  }, []);

  const recordAttempt = useCallback(async (jobId: string): Promise<boolean> => {
    return recordJobAttempt(jobId);
  }, []);

  const fail = useCallback(async (jobId: string) => {
    await markJobFailed(jobId);
  }, []);

  const retry = useCallback(async (jobId: string) => {
    await retryJob(jobId);
  }, []);

  const remove = useCallback(async (jobId: string) => {
    await deleteJob(jobId);
  }, []);

  const clearFailed = useCallback(async (): Promise<number> => {
    return clearFailedJobs();
  }, []);

  const clearAll = useCallback(async (): Promise<number> => {
    return clearAllJobs();
  }, []);

  return {
    enqueue,
    startProcessing,
    complete,
    recordAttempt,
    fail,
    retry,
    remove,
    clearFailed,
    clearAll,
  };
}

/**
 * Hook to check if there are pending jobs
 */
export function useHasPendingJobs(): {
  hasPendingJobs: boolean;
  count: number;
  isLoading: boolean;
} {
  const [count, setCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      setIsLoading(true);
      try {
        const result = await getPendingJobsCount();
        setCount(result);
      } catch (err) {
        log.error('useHasPendingJobs error', err);
        setCount(0);
      } finally {
        setIsLoading(false);
      }
    };

    fetch();

    // Poll every 30 seconds for updates
    const interval = setInterval(fetch, 30000);

    return () => clearInterval(interval);
  }, []);

  return {
    hasPendingJobs: count > 0,
    count,
    isLoading,
  };
}
