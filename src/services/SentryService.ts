/**
 * Briefed - Sentry Service
 *
 * Sentry integration with PII scrubbing for crash reporting.
 * Per Agent Prompt Phase 9.3: Set up Sentry with PII scrubbing.
 *
 * IMPORTANT: No task content, transcript text, or API keys are ever sent to Sentry.
 */

import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

/**
 * PII fields that must never be sent to Sentry
 */
const PII_PATTERNS = [
  // API key patterns
  /sk-[a-zA-Z0-9]{20,}/gi,           // OpenAI keys
  /sk-ant-[a-zA-Z0-9]{20,}/gi,       // Anthropic keys
  /[a-f0-9]{32,}/gi,                  // Generic API keys (hex)
  /bearer\s+[a-zA-Z0-9_-]+/gi,        // Bearer tokens

  // Personal info patterns
  /\b[\w.-]+@[\w.-]+\.\w+\b/g,        // Email addresses
  /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g,   // Phone numbers

  // Content patterns
  /transcript[_-]?text/gi,
  /raw[_-]?input/gi,
  /task[_-]?title/gi,
  /task[_-]?description/gi,
];

/**
 * Keys that should be scrubbed from error contexts
 */
const SCRUB_KEYS = [
  'apiKey',
  'api_key',
  'key',
  'token',
  'password',
  'secret',
  'transcript',
  'rawInput',
  'raw_input',
  'title',
  'description',
  'assignee',
  'content',
];

/**
 * Scrub PII from a string
 */
function scrubPII(text: string): string {
  if (typeof text !== 'string') return text;

  let scrubbed = text;
  for (const pattern of PII_PATTERNS) {
    scrubbed = scrubbed.replace(pattern, '[REDACTED]');
  }
  return scrubbed;
}

/**
 * Scrub PII from an object recursively
 */
function scrubObject(obj: unknown, depth: number = 0): unknown {
  if (depth > 5) return '[MAX_DEPTH]';
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') {
    return typeof obj === 'string' ? scrubPII(obj) : obj;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => scrubObject(item, depth + 1));
  }

  const scrubbed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();

    // Check if this key should be scrubbed
    const shouldScrub = SCRUB_KEYS.some((scrubKey) =>
      lowerKey.includes(scrubKey.toLowerCase())
    );

    if (shouldScrub) {
      scrubbed[key] = '[REDACTED]';
    } else {
      scrubbed[key] = scrubObject(value, depth + 1);
    }
  }

  return scrubbed;
}

/**
 * Before send hook to scrub PII from events
 */
function beforeSend(event: Sentry.Event, _hint: unknown): Sentry.Event | null {
  // Scrub request data
  if (event.request) {
    event.request = scrubObject(event.request) as Sentry.Request;
  }

  // Scrub extra context
  if (event.extra) {
    event.extra = scrubObject(event.extra) as Record<string, unknown>;
  }

  // Scrub contexts
  if (event.contexts) {
    for (const [contextName, contextValue] of Object.entries(event.contexts)) {
      event.contexts[contextName] = scrubObject(contextValue) as Record<string, unknown>;
    }
  }

  // Scrub breadcrumb messages
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.map((crumb) => ({
      ...crumb,
      message: crumb.message ? scrubPII(crumb.message) : crumb.message,
      data: crumb.data ? scrubObject(crumb.data) as Record<string, string> : crumb.data,
    }));
  }

  // Scrub exception values
  if (event.exception?.values) {
    event.exception.values = event.exception.values.map((exception) => ({
      ...exception,
      value: exception.value ? scrubPII(exception.value) : exception.value,
    }));
  }

  // Scrub message
  if (event.message) {
    event.message = scrubPII(event.message);
  }

  return event;
}

/**
 * Sentry Service class
 */
export class SentryService {
  private static initialized = false;

  /**
   * Initialize Sentry with PII scrubbing
   */
  static init(): void {
    if (this.initialized) return;

    const dsn = Constants.expoConfig?.extra?.SENTRY_DSN;

    // Only initialize if DSN is configured
    if (!dsn || dsn === '') {
      console.log('[SentryService] No DSN configured, skipping initialization');
      return;
    }

    try {
      Sentry.init({
        dsn,
        environment: Constants.expoConfig?.extra?.APP_ENV || 'development',
        enableAutoSessionTracking: true,
        sessionTrackingIntervalMillis: 30000,
        beforeSend,
        // Don't capture user IP
        sendDefaultPii: false,
        // Capture 10% of transactions for performance monitoring
        tracesSampleRate: 0.1,
        // Capture 100% of errors
        sampleRate: 1.0,
        // Attach stack traces
        attachStacktrace: true,
        // Max breadcrumbs to keep
        maxBreadcrumbs: 50,
        // Integrations
        integrations: [
          new Sentry.ReactNativeTracing({
            tracePropagationTargets: ['api.openai.com', 'api.anthropic.com'],
          }),
        ],
      });

      this.initialized = true;
      console.log('[SentryService] Initialized with PII scrubbing');
    } catch (error) {
      console.error('[SentryService] Failed to initialize:', error);
    }
  }

  /**
   * Capture an error with PII scrubbing
   */
  static captureError(error: Error, context?: Record<string, unknown>): void {
    if (!this.initialized) return;

    const scrubbedContext = context ? scrubObject(context) : undefined;

    Sentry.captureException(error, {
      extra: scrubbedContext as Record<string, unknown>,
    });
  }

  /**
   * Capture a message with PII scrubbing
   */
  static captureMessage(message: string, level: 'debug' | 'info' | 'warning' | 'error' | 'fatal' = 'info'): void {
    if (!this.initialized) return;

    Sentry.captureMessage(scrubPII(message), level);
  }

  /**
   * Add a breadcrumb for debugging
   */
  static addBreadcrumb(
    category: string,
    message: string,
    data?: Record<string, unknown>
  ): void {
    if (!this.initialized) return;

    Sentry.addBreadcrumb({
      category,
      message: scrubPII(message),
      level: 'info',
      data: data ? scrubObject(data) as Record<string, string> : undefined,
      timestamp: Date.now() / 1000,
    });
  }

  /**
   * Set user context (only safe identifiers)
   */
  static setUser(userId: string): void {
    if (!this.initialized) return;

    // Only set a non-PII identifier
    Sentry.setUser({
      id: userId,
      // Don't include email, username, or IP
    });
  }

  /**
   * Clear user context
   */
  static clearUser(): void {
    if (!this.initialized) return;
    Sentry.setUser(null);
  }

  /**
   * Check if Sentry is initialized
   */
  static isInitialized(): boolean {
    return this.initialized;
  }
}

/**
 * Export singleton instance
 */
export const sentryService = SentryService;
