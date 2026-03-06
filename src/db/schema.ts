/**
 * Briefed - WatermelonDB Schema
 *
 * Database schema for local-first storage.
 * Per TRD Section 7.1
 */

import { appSchema, tableSchema } from '@nozbe/watermelondb';

/**
 * WatermelonDB schema definition
 * Version: 1
 *
 * Tables:
 * - sessions: Capture sessions (audio, text, file inputs)
 * - tasks: Extracted tasks from sessions
 * - api_keys: API key metadata (actual keys in SecureStore)
 * - offline_queue: Pending AI jobs for offline sync
 */
export const schema = appSchema({
  version: 1,
  tables: [
    // Sessions table
    tableSchema({
      name: 'sessions',
      columns: [
        { name: 'input_type', type: 'string' }, // 'audio' | 'text' | 'file'
        { name: 'raw_input', type: 'string' }, // original text or transcript
        { name: 'audio_path', type: 'string', isOptional: true },
        { name: 'task_count', type: 'number' },
        { name: 'created_at', type: 'number' }, // Unix timestamp
        { name: 'is_processed', type: 'boolean' },
      ],
    }),

    // Tasks table
    tableSchema({
      name: 'tasks',
      columns: [
        { name: 'session_id', type: 'string' }, // FK → sessions
        { name: 'title', type: 'string' },
        { name: 'priority', type: 'string' }, // 'high' | 'medium' | 'low'
        { name: 'category', type: 'string' },
        { name: 'deadline', type: 'string' },
        { name: 'assignee', type: 'string' },
        { name: 'is_done', type: 'boolean' },
        { name: 'confidence', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // API Keys table
    tableSchema({
      name: 'api_keys',
      columns: [
        { name: 'provider', type: 'string' },
        { name: 'service', type: 'string' },
        { name: 'key_ref', type: 'string' }, // SecureStore key ID, NOT raw key
        { name: 'status', type: 'string' },
        { name: 'priority', type: 'number' },
        { name: 'daily_usage', type: 'number' },
        { name: 'daily_limit', type: 'number' },
        { name: 'error_count', type: 'number' },
        { name: 'cooldown_until', type: 'number', isOptional: true },
      ],
    }),

    // Offline Queue table
    tableSchema({
      name: 'offline_queue',
      columns: [
        { name: 'job_type', type: 'string' }, // 'transcription' | 'extraction'
        { name: 'payload', type: 'string' }, // JSON encoded job data
        { name: 'attempts', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'status', type: 'string' }, // 'pending' | 'processing' | 'failed'
      ],
    }),
  ],
});

/**
 * Table names for easy reference
 */
export const TABLE_NAMES = {
  SESSIONS: 'sessions',
  TASKS: 'tasks',
  API_KEYS: 'api_keys',
  OFFLINE_QUEUE: 'offline_queue',
} as const;

/**
 * Column names for each table
 */
export const COLUMN_NAMES = {
  SESSIONS: {
    INPUT_TYPE: 'input_type',
    RAW_INPUT: 'raw_input',
    AUDIO_PATH: 'audio_path',
    TASK_COUNT: 'task_count',
    CREATED_AT: 'created_at',
    IS_PROCESSED: 'is_processed',
  },
  TASKS: {
    SESSION_ID: 'session_id',
    TITLE: 'title',
    PRIORITY: 'priority',
    CATEGORY: 'category',
    DEADLINE: 'deadline',
    ASSIGNEE: 'assignee',
    IS_DONE: 'is_done',
    CONFIDENCE: 'confidence',
    CREATED_AT: 'created_at',
    UPDATED_AT: 'updated_at',
  },
  API_KEYS: {
    PROVIDER: 'provider',
    SERVICE: 'service',
    KEY_REF: 'key_ref',
    STATUS: 'status',
    PRIORITY: 'priority',
    DAILY_USAGE: 'daily_usage',
    DAILY_LIMIT: 'daily_limit',
    ERROR_COUNT: 'error_count',
    COOLDOWN_UNTIL: 'cooldown_until',
  },
  OFFLINE_QUEUE: {
    JOB_TYPE: 'job_type',
    PAYLOAD: 'payload',
    ATTEMPTS: 'attempts',
    CREATED_AT: 'created_at',
    STATUS: 'status',
  },
} as const;
