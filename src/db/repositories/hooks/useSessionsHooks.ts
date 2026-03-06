/**
 * Briefed - Sessions Hooks
 *
 * React hooks for reactive session queries.
 * Per TRD Section 7.1
 */

import { useState, useEffect, useCallback } from 'react';
import {
  createSession as createSessionRepo,
  getAllSessions,
  getRecentSessions,
  getSessionById,
  markSessionProcessed,
  updateSessionRawInput,
  deleteSession,
  deleteOldSessions,
  sessionToObject,
} from '../sessionsRepository';
import { createLogger } from '@/utils/logger';
import type { Session as SessionType, InputType } from '@/types';

const log = createLogger('SessionHooks');

/**
 * Hook to get all sessions reactively
 */
export function useAllSessions(): {
  sessions: SessionType[];
  isLoading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
} {
  const [sessions, setSessions] = useState<SessionType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchSessions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const results = await getAllSessions();
      setSessions(results.map(sessionToObject));
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch sessions'));
      log.error('useAllSessions error', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  return {
    sessions,
    isLoading,
    error,
    refresh: fetchSessions,
  };
}

/**
 * Hook to get recent sessions
 */
export function useRecentSessions(limit: number = 5): {
  sessions: SessionType[];
  isLoading: boolean;
  error: Error | null;
} {
  const [sessions, setSessions] = useState<SessionType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const results = await getRecentSessions(limit);
        setSessions(results.map(sessionToObject));
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch recent sessions'));
        log.error('useRecentSessions error', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetch();
  }, [limit]);

  return { sessions, isLoading, error };
}

/**
 * Hook to get a single session by ID
 */
export function useSession(sessionId: string | null): {
  session: SessionType | null;
  isLoading: boolean;
  error: Error | null;
} {
  const [session, setSession] = useState<SessionType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setSession(null);
      setIsLoading(false);
      return;
    }

    const fetch = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await getSessionById(sessionId);
        setSession(result ? sessionToObject(result) : null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch session'));
        log.error('useSession error', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetch();
  }, [sessionId]);

  return { session, isLoading, error };
}

/**
 * Hook for session actions
 */
export function useSessionActions(): {
  create: (inputType: InputType, rawInput: string, audioPath?: string | null) => Promise<SessionType>;
  markProcessed: (sessionId: string, taskCount: number) => Promise<void>;
  updateRawInput: (sessionId: string, newInput: string) => Promise<void>;
  remove: (sessionId: string) => Promise<void>;
  cleanupOld: (days: number) => Promise<number>;
} {
  const create = useCallback(async (
    inputType: InputType,
    rawInput: string,
    audioPath?: string | null
  ): Promise<SessionType> => {
    const session = await createSessionRepo(inputType, rawInput, audioPath ?? undefined);
    return sessionToObject(session);
  }, []);

  const markProcessed = useCallback(async (sessionId: string, taskCount: number) => {
    await markSessionProcessed(sessionId, taskCount);
  }, []);

  const updateRawInput = useCallback(async (sessionId: string, newInput: string) => {
    await updateSessionRawInput(sessionId, newInput);
  }, []);

  const remove = useCallback(async (sessionId: string) => {
    await deleteSession(sessionId);
  }, []);

  const cleanupOld = useCallback(async (days: number) => {
    return deleteOldSessions(days);
  }, []);

  return {
    create,
    markProcessed,
    updateRawInput,
    remove,
    cleanupOld,
  };
}
