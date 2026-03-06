/**
 * Briefed - Configuration Constants
 *
 * Contains all application configuration values, limits, and timeouts.
 * Per TRD Sections 5.2, 6.3, 11
 */

// ============================================================================
// AUDIO CONFIGURATION
// ============================================================================

/**
 * Audio chunking configuration
 * Per TRD Section 5.2
 */
export const AUDIO_CONFIG = {
  /** Maximum chunk duration in milliseconds (10 minutes) */
  CHUNK_MAX_MS: 10 * 60 * 1000,
  /** Overlap between chunks in milliseconds (5 seconds) */
  CHUNK_OVERLAP: 5 * 1000,
  /** Maximum chunk file size in bytes (24MB, under Whisper's 25MB limit) */
  CHUNK_MAX_SIZE: 24 * 1024 * 1024,
  /** Sample rate for recording (16kHz optimal for Whisper) */
  SAMPLE_RATE: 16000,
  /** Number of channels (mono for voice) */
  CHANNELS: 1,
  /** Bit rate for encoding */
  BIT_RATE: 128000,
} as const;

/**
 * Noise filtering configuration
 * Per TRD Section 5.4
 */
export const NOISE_CONFIG = {
  /** Lower frequency bound for voice bandpass filter */
  VOICE_FREQ_LOW: 300,
  /** Upper frequency bound for voice bandpass filter */
  VOICE_FREQ_HIGH: 3400,
  /** Minimum non-silent audio duration in seconds */
  MIN_SILENCE_SKIP: 2,
  /** Minimum word count to consider chunk valid */
  MIN_WORD_COUNT: 3,
  /** Paragraph break at silence gaps longer than this (seconds) */
  PARAGRAPH_BREAK_GAP: 2,
} as const;

// ============================================================================
// API CONFIGURATION
// ============================================================================

/**
 * API client configuration
 * Per TRD Section 5.5
 */
export const API_CONFIG = {
  /** Request timeout in milliseconds */
  REQUEST_TIMEOUT: 60000,
  /** Extraction-specific timeout (shorter) */
  EXTRACTION_TIMEOUT: 20000,
  /** Maximum retry attempts */
  MAX_RETRIES: 3,
  /** Base delay for exponential backoff in milliseconds */
  BASE_BACKOFF_MS: 1000,
} as const;

/**
 * API Key management configuration
 * Per TRD Section 4.2
 */
export const KEY_CONFIG = {
  /** Maximum consecutive errors before marking key as error */
  MAX_ERROR_COUNT: 5,
  /** Default cooldown duration for rate-limited keys (60 seconds) */
  RATE_LIMIT_COOLDOWN_MS: 60 * 1000,
  /** Provider outage retry delay (5 minutes) */
  OUTAGE_RETRY_MS: 5 * 60 * 1000,
  /** Timeout retry delay (30 seconds) */
  TIMEOUT_RETRY_MS: 30 * 1000,
  /** Default daily limit per key */
  DEFAULT_DAILY_LIMIT: 100,
} as const;

// ============================================================================
// EXTRACTION CONFIGURATION
// ============================================================================

/**
 * Task extraction configuration
 * Per TRD Section 6.2, 6.3
 */
export const EXTRACTION_CONFIG = {
  /** Maximum title length in characters */
  MAX_TITLE_LENGTH: 60,
  /** Minimum confidence threshold (filter below this) */
  MIN_CONFIDENCE: 0.4,
  /** Model parameters */
  MAX_TOKENS: 1000,
  TEMPERATURE: 0.1,
} as const;

// ============================================================================
// OFFLINE QUEUE CONFIGURATION
// ============================================================================

/**
 * Offline queue configuration
 * Per TRD Section 10.1
 */
export const QUEUE_CONFIG = {
  /** Maximum attempts before marking job as failed */
  MAX_ATTEMPTS: 3,
  /** Background fetch interval in minutes */
  BACKGROUND_FETCH_INTERVAL: 15,
} as const;

// ============================================================================
// PERFORMANCE TARGETS
// ============================================================================

/**
 * Performance targets
 * Per TRD Section 11
 */
export const PERFORMANCE_CONFIG = {
  /** App cold start target (ms) */
  COLD_START_P50: 1500,
  COLD_START_P95: 2500,
  /** App warm start target (ms) */
  WARM_START_P50: 500,
  WARM_START_P95: 1000,
  /** Task board render target (ms) */
  BOARD_RENDER_P50: 100,
  BOARD_RENDER_P95: 200,
  /** Audio recording start target (ms) */
  RECORD_START_P50: 200,
  RECORD_START_P95: 400,
  /** Transcription target for 1 min audio (ms) */
  TRANSCRIPTION_P50: 6000,
  TRANSCRIPTION_P95: 12000,
  /** Extraction target (ms) */
  EXTRACTION_P50: 4000,
  EXTRACTION_P95: 8000,
  /** Key selection target (ms) */
  KEY_SELECTION_P50: 5,
  KEY_SELECTION_P95: 10,
  /** SQLite query target (ms) */
  DB_QUERY_P50: 30,
  DB_QUERY_P95: 60,
} as const;

// ============================================================================
// STORAGE CONFIGURATION
// ============================================================================

/**
 * Storage configuration
 */
export const STORAGE_CONFIG = {
  /** Audio file auto-delete after successful transcription (hours) */
  AUDIO_DELETE_AFTER_HOURS: 24,
  /** Maximum sessions to keep in history */
  MAX_SESSION_HISTORY: 100,
  /** Session history prune threshold (days) */
  HISTORY_PRUNE_DAYS: 30,
} as const;

// ============================================================================
// UI CONFIGURATION
// ============================================================================

/**
 * UI configuration
 */
export const UI_CONFIG = {
  /** Auto-submit after silence (milliseconds) - configurable */
  SILENCE_AUTO_SUBMIT_MS: 3000,
  /** Maximum recording length (milliseconds) */
  MAX_RECORDING_MS: 10 * 60 * 1000,
  /** Toast duration (milliseconds) */
  TOAST_DURATION_MS: 3000,
  /** Animation duration (milliseconds) */
  ANIMATION_DURATION_MS: 200,
  /** Debounce delay for search/filter (milliseconds) */
  DEBOUNCE_MS: 300,
} as const;

// ============================================================================
// BRAND IDENTITY
// ============================================================================

/**
 * Brand identity
 */
export const BRAND = {
  /** Primary brand color */
  PRIMARY_COLOR: '#1A56DB',
  /** App name */
  APP_NAME: 'Briefed',
  /** Tagline */
  TAGLINE: 'Turn verbal chaos into structured tasks — instantly.',
} as const;
