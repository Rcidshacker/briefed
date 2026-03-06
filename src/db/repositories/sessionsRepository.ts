/**
 * Briefed - Sessions Repository
 *
 * Repository for session-related database operations.
 * Per TRD Section 7.1
 */

import { database, sessionsCollection, Q } from '@/db';
import { Session } from '@/db/models/Session';
import { Task } from '@/db/models/Task';
import { tasksCollection } from '@/db';
import { createLogger } from '@/utils/logger';
import type { Session as SessionType, InputType } from '@/types';
import { deleteTasksBySession } from './tasksRepository';

const log = createLogger('SessionsRepository');

/**
 * Session with tasks metadata
 */
export interface SessionWithTasks extends SessionType {
  tasks?: Task[];
  taskCount: number;
}

/**
 * Create a new session
 */
export async function createSession(
  inputType: InputType,
  rawInput: string,
  audioPath?: string
): Promise<Session> {
  try {
    const record = await database.write(async () => {
      return await sessionsCollection.create((s: Session) => {
        s.inputType = inputType;
        s.rawInput = rawInput;
        s.audioPath = audioPath || '';
        s.taskCount = 0;
        s.isProcessed = false;
      });
    });

    log.info(`Created session: ${record.id}`);
    return record;
  } catch (error) {
    log.error('Failed to create session', error);
    throw error;
  }
}

/**
 * Get session by ID
 */
export async function getSessionById(sessionId: string): Promise<Session | null> {
  try {
    const session = await sessionsCollection.find(sessionId);
    return session;
  } catch (error) {
    log.warn(`Session not found: ${sessionId}`);
    return null;
  }
}

/**
 * Get all sessions
 */
export async function getAllSessions(): Promise<Session[]> {
  try {
    const sessions = await sessionsCollection
      .query(Q.sortBy('created_at', Q.desc))
      .fetch();

    return sessions;
  } catch (error) {
    log.error('Failed to fetch all sessions', error);
    return [];
  }
}

/**
 * Get recent sessions (limited)
 */
export async function getRecentSessions(limit: number = 10): Promise<Session[]> {
  try {
    const sessions = await sessionsCollection
      .query(Q.sortBy('created_at', Q.desc), Q.take(limit))
      .fetch();

    return sessions;
  } catch (error) {
    log.error('Failed to fetch recent sessions', error);
    return [];
  }
}

/**
 * Update session raw input
 */
export async function updateSessionRawInput(
  sessionId: string,
  rawInput: string
): Promise<void> {
  try {
    const session = await sessionsCollection.find(sessionId);

    await database.write(async () => {
      await session.update((s: Session) => {
        s.rawInput = rawInput;
      });
    });

    log.debug(`Updated raw input for session ${sessionId}`);
  } catch (error) {
    log.error('Failed to update session raw input', error);
    throw error;
  }
}

/**
 * Mark session as processed
 */
export async function markSessionProcessed(
  sessionId: string,
  taskCount: number
): Promise<void> {
  try {
    const session = await sessionsCollection.find(sessionId);

    await database.write(async () => {
      await session.update((s: Session) => {
        s.isProcessed = true;
        s.taskCount = taskCount;
      });
    });

    log.info(`Session ${sessionId} marked as processed with ${taskCount} tasks`);
  } catch (error) {
    log.error('Failed to mark session processed', error);
    throw error;
  }
}

/**
 * Update task count for session
 */
export async function updateSessionTaskCount(
  sessionId: string,
  taskCount: number
): Promise<void> {
  try {
    const session = await sessionsCollection.find(sessionId);

    await database.write(async () => {
      await session.update((s: Session) => {
        s.taskCount = taskCount;
      });
    });

    log.debug(`Updated task count for session ${sessionId} to ${taskCount}`);
  } catch (error) {
    log.error('Failed to update session task count', error);
    throw error;
  }
}

/**
 * Delete a session (and its tasks)
 */
export async function deleteSession(sessionId: string): Promise<void> {
  try {
    const session = await sessionsCollection.find(sessionId);

    // Delete associated tasks first
    await deleteTasksBySession(sessionId);

    // Delete session
    await database.write(async () => {
      await session.destroyPermanently();
    });

    log.info(`Deleted session ${sessionId}`);
  } catch (error) {
    log.error('Failed to delete session', error);
    throw error;
  }
}

/**
 * Delete old sessions (before a certain date)
 */
export async function deleteOldSessions(olderThanDays: number): Promise<number> {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
    const cutoffTimestamp = cutoffDate.getTime();

    const sessions = await sessionsCollection
      .query(Q.where('created_at', cutoffTimestamp))
      .fetch();

    await database.write(async () => {
      for (const session of sessions) {
        // Delete associated tasks
        await deleteTasksBySession(session.id);
        // Delete session
        await session.destroyPermanently();
      }
    });

    log.info(`Deleted ${sessions.length} old sessions (older than ${olderThanDays} days)`);
    return sessions.length;
  } catch (error) {
    log.error('Failed to delete old sessions', error);
    return 0;
  }
}

/**
 * Get sessions count
 */
export async function getSessionsCount(): Promise<number> {
  try {
    return await sessionsCollection.query().fetchCount();
  } catch (error) {
    log.error('Failed to count sessions', error);
    return 0;
  }
}

/**
 * Get processed sessions count
 */
export async function getProcessedSessionsCount(): Promise<number> {
  try {
    return await sessionsCollection
      .query(Q.where('is_processed', true))
      .fetchCount();
  } catch (error) {
    log.error('Failed to count processed sessions', error);
    return 0;
  }
}

/**
 * Convert Session model to plain object
 */
export function sessionToObject(session: Session): SessionType {
  return {
    id: session.id,
    inputType: session.inputType as InputType,
    rawInput: session.rawInput,
    audioPath: session.audioPath || null,
    taskCount: session.taskCount,
    isProcessed: session.isProcessed,
    createdAt: new Date(session.createdAt).getTime(),
  };
}

/**
 * Convert array of Session models to plain objects
 */
export function sessionsToObjects(sessions: Session[]): SessionType[] {
  return sessions.map(sessionToObject);
}

/**
 * Get session with tasks
 */
export async function getSessionWithTasks(sessionId: string): Promise<SessionWithTasks | null> {
  try {
    const session = await sessionsCollection.find(sessionId);
    const tasks = await tasksCollection
      .query(Q.where('session_id', sessionId))
      .fetch();

    return {
      ...sessionToObject(session),
      tasks,
      taskCount: tasks.length,
    };
  } catch (error) {
    log.warn(`Session not found: ${sessionId}`);
    return null;
  }
}

/**
 * Get all sessions with task counts
 */
export async function getAllSessionsWithTasks(): Promise<SessionWithTasks[]> {
  try {
    const sessions = await sessionsCollection
      .query(Q.sortBy('created_at', Q.desc))
      .fetch();

    const sessionsWithTasks: SessionWithTasks[] = [];

    for (const session of sessions) {
      const taskCount = await tasksCollection
        .query(Q.where('session_id', session.id))
        .fetchCount();

      sessionsWithTasks.push({
        ...sessionToObject(session),
        taskCount,
      });
    }

    return sessionsWithTasks;
  } catch (error) {
    log.error('Failed to fetch sessions with tasks', error);
    return [];
  }
}
