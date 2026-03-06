/**
 * Briefed - Shared Types and Interfaces
 *
 * All shared types, interfaces, and enums for the Briefed application.
 * This file serves as the single source of truth for type definitions.
 */

// ============================================================================
// ENUMS
// ============================================================================

/**
 * API Key Status - tracks the health state of each API key
 */
export type KeyStatus = 'active' | 'rate_limited' | 'exhausted' | 'error' | 'cooldown';

/**
 * API Provider - supported AI service providers
 */
export type Provider = 'openai' | 'anthropic' | 'deepgram' | 'google' | 'assemblyai';

/**
 * Service Type - categorizes the type of AI service
 */
export type ServiceType = 'transcription' | 'extraction';

/**
 * Task Priority levels
 */
export type Priority = 'high' | 'medium' | 'low';

/**
 * Task Category types
 */
export type Category = 'client' | 'dev' | 'meeting' | 'review' | 'urgent' | 'general';

/**
 * Session Input Type
 */
export type InputType = 'audio' | 'text' | 'file';

/**
 * Offline Queue Job Status
 */
export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

/**
 * Offline Queue Job Type
 */
export type JobType = 'transcription' | 'extraction';

// ============================================================================
// API KEY INTERFACES
// ============================================================================

/**
 * API Key - represents a single API key in the rotation pool
 * Per TRD Section 4.1
 */
export interface APIKey {
  /** Unique identifier for the key */
  id: string;
  /** API provider (openai, anthropic, deepgram, google) */
  provider: Provider;
  /** Service type (transcription or extraction) */
  service: ServiceType;
  /** Encrypted key value stored in SecureStore */
  key: string;
  /** Current status of the key */
  status: KeyStatus;
  /** Total requests made with this key */
  usageCount: number;
  /** Consecutive errors with this key */
  errorCount: number;
  /** Daily usage count (resets at midnight) */
  dailyUsage: number;
  /** Soft cap before switching keys */
  dailyLimit: number;
  /** Cooldown timer for rate-limited keys */
  cooldownUntil: Date | null;
  /** Priority within the key pool (1 = highest) */
  priority: number;
}

/**
 * API Key Record - persisted version in WatermelonDB
 * Per TRD Section 7.1
 */
export interface APIKeyRecord {
  id: string;
  provider: Provider;
  service: ServiceType;
  /** SecureStore key reference, NOT the raw key */
  keyRef: string;
  status: KeyStatus;
  priority: number;
  dailyUsage: number;
  dailyLimit: number;
  errorCount: number;
  cooldownUntil: number | null;
}

// ============================================================================
// TASK INTERFACES
// ============================================================================

/**
 * Task - represents a single extracted task
 * Per TRD Section 7.1
 */
export interface Task {
  /** Unique identifier */
  id: string;
  /** Foreign key to session */
  sessionId: string;
  /** Action-oriented title (max 8 words, capped at 60 chars) */
  title: string;
  /** Priority level */
  priority: Priority;
  /** Category classification */
  category: Category;
  /** Deadline phrase from input or 'none' */
  deadline: string;
  /** Person assigned, or 'Me' */
  assignee: string;
  /** Completion status */
  isDone: boolean;
  /** AI confidence score (0.0-1.0) */
  confidence: number;
  /** Creation timestamp (Unix) */
  createdAt: number;
  /** Last update timestamp (Unix) */
  updatedAt: number;
}

/**
 * Task Input - raw task object from AI extraction
 * Per TRD Section 6.1
 */
export interface TaskInput {
  task: string;
  priority: string;
  category: string;
  deadline: string;
  assignee: string;
  confidence: number;
}

// ============================================================================
// SESSION INTERFACES
// ============================================================================

/**
 * Session - represents a single capture session
 * Per TRD Section 7.1
 */
export interface Session {
  /** Unique identifier */
  id: string;
  /** Input type: audio, text, or file upload */
  inputType: InputType;
  /** Original text or transcript */
  rawInput: string;
  /** Path to audio file (if audio input) */
  audioPath: string | null;
  /** Number of tasks extracted */
  taskCount: number;
  /** Creation timestamp (Unix) */
  createdAt: number;
  /** Whether processing is complete */
  isProcessed: boolean;
}

// ============================================================================
// OFFLINE QUEUE INTERFACES
// ============================================================================

/**
 * Offline Job - represents a pending AI job
 * Per TRD Section 7.1 and 10.1
 */
export interface OfflineJob {
  /** Unique identifier */
  id: string;
  /** Job type: transcription or extraction */
  jobType: JobType;
  /** JSON encoded job data */
  payload: string;
  /** Number of attempts (max 3) */
  attempts: number;
  /** Creation timestamp (Unix) */
  createdAt: number;
  /** Current status */
  status: JobStatus;
}

/**
 * Transcription Job Payload
 * Per TRD Section 10.1
 */
export interface TranscriptionPayload {
  audioFilePath: string;
  sessionId: string;
}

/**
 * Extraction Job Payload
 * Per TRD Section 10.1
 */
export interface ExtractionPayload {
  transcript: string;
  sessionId: string;
}

// ============================================================================
// API RESPONSE INTERFACES
// ============================================================================

/**
 * Whisper API Response - verbose_json format with word timestamps
 */
export interface WhisperResponse {
  text: string;
  language: string;
  duration: number;
  words: WhisperWord[];
}

/**
 * Whisper Word - individual word with timestamp
 */
export interface WhisperWord {
  word: string;
  start: number;
  end: number;
  probability: number;
}

/**
 * Claude API Response for task extraction
 */
export interface ClaudeExtractionResponse {
  content: string;
  model: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}

// ============================================================================
// UI COMPONENT PROPS
// ============================================================================

/**
 * Base props for screen components
 */
export interface ScreenProps {
  /** Navigation route params */
  route?: {
    params?: Record<string, string>;
  };
  /** Navigation object */
  navigation?: {
    navigate: (screen: string, params?: Record<string, unknown>) => void;
    goBack: () => void;
    setOptions: (options: Record<string, unknown>) => void;
  };
}

/**
 * Task Card Props
 */
export interface TaskCardProps {
  task: Task;
  onPress: (taskId: string) => void;
  onToggleDone: (taskId: string) => void;
  onDelete: (taskId: string) => void;
}

/**
 * Key Item Props
 */
export interface KeyItemProps {
  apiKey: APIKeyRecord;
  onTest: (keyId: string) => void;
  onDelete: (keyId: string) => void;
}

// ============================================================================
// CATEGORY & PRIORITY MAPPINGS
// ============================================================================

/**
 * Category emoji mapping
 * Per PRD Section 9.1
 */
export const CATEGORY_EMOJI: Record<Category, string> = {
  client: '📁',
  dev: '💻',
  meeting: '📅',
  review: '👀',
  urgent: '⚡',
  general: '📌',
};

/**
 * Category display names
 */
export const CATEGORY_LABELS: Record<Category, string> = {
  client: 'Client',
  dev: 'Dev',
  meeting: 'Meeting',
  review: 'Review',
  urgent: 'Urgent',
  general: 'General',
};

/**
 * Priority display names
 */
export const PRIORITY_LABELS: Record<Priority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

/**
 * Provider display names
 */
export const PROVIDER_LABELS: Record<Provider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  deepgram: 'Deepgram',
  google: 'Google',
  assemblyai: 'AssemblyAI',
};

/**
 * Status display configurations
 */
export const STATUS_CONFIG: Record<KeyStatus, { label: string; color: string }> = {
  active: { label: 'Active', color: '#10B981' },
  rate_limited: { label: 'Rate Limited', color: '#F59E0B' },
  exhausted: { label: 'Exhausted', color: '#EF4444' },
  error: { label: 'Error', color: '#EF4444' },
  cooldown: { label: 'Cooldown', color: '#F59E0B' },
};
