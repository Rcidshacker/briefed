/**
 * Briefed - Database Initialization
 *
 * Sets up the WatermelonDB database with SQLite adapter.
 * Per TRD Section 7.1
 */

import { Database, Q } from '@nozbe/watermelondb';
import SQLiteAdapter from '@nozbe/watermelondb/adapters/sqlite';
import { schema } from './schema';
import { modelClasses } from './models';
import { Session } from './models/Session';
import { Task } from './models/Task';
import { APIKeyRecord } from './models/APIKeyRecord';
import { OfflineJob } from './models/OfflineJob';
import { createLogger } from '@/utils/logger';

const log = createLogger('Database');

/**
 * SQLite adapter configuration
 */
const adapter = new SQLiteAdapter({
  schema,
  dbName: 'briefed_db',
  jsi: true,
  onSetUpError: (error) => {
    log.error('Database setup failed', error);
  },
});

/**
 * WatermelonDB database instance
 */
export const database = new Database({
  adapter,
  modelClasses,
});

/**
 * Typed collection getters
 */
export const sessionsCollection = database.get<Session>('sessions');
export const tasksCollection = database.get<Task>('tasks');
export const apiKeysCollection = database.get<APIKeyRecord>('api_keys');
export const offlineQueueCollection = database.get<OfflineJob>('offline_queue');

// Re-export model classes for type usage
export { Session, Task, APIKeyRecord, OfflineJob };

/**
 * Initialize the database
 */
export async function initializeDatabase(): Promise<void> {
  try {
    log.info('Initializing database...');
    // Database is automatically initialized when first accessed
    log.info('Database initialized successfully');
  } catch (error) {
    log.error('Failed to initialize database', error);
    throw error;
  }
}

/**
 * Clear all data from the database
 */
export async function clearDatabase(): Promise<void> {
  try {
    await database.write(async () => {
      await database.unsafeResetDatabase();
    });
    log.info('Database cleared successfully');
  } catch (error) {
    log.error('Failed to clear database', error);
    throw error;
  }
}

export { schema } from './schema';
export { TABLE_NAMES, COLUMN_NAMES } from './schema';
export { Q };
