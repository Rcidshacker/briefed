/**
 * Briefed - Database Models Index
 *
 * Exports all WatermelonDB model classes.
 * Per TRD Section 7.1
 */

import { Session } from './Session';
import { Task } from './Task';
import { APIKeyRecord } from './APIKeyRecord';
import { OfflineJob } from './OfflineJob';

/**
 * Array of all model classes for WatermelonDB
 */
export const modelClasses = [
  Session,
  Task,
  APIKeyRecord,
  OfflineJob,
];

// Re-export all model classes
export { Session } from './Session';
export { Task } from './Task';
export { APIKeyRecord } from './APIKeyRecord';
export { OfflineJob } from './OfflineJob';

// Re-export factory functions
export { createSessionData } from './Session';
export { createTaskData } from './Task';
export { createAPIKeyRecordData } from './APIKeyRecord';
export { createOfflineJobData } from './OfflineJob';
