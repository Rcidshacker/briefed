/**
 * Briefed - Logger Utility
 *
 * Production-safe logger that strips logs in production builds.
 * Integrates with Sentry for error tracking.
 * Per Agent Prompt Rule #7: Never use console.log in production code.
 */

import { sentryService } from '@/services/SentryService';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  data?: unknown;
}

/**
 * Check if we're in development mode
 */
const isDev = __DEV__;

/**
 * Logger class with production-safe logging and Sentry integration
 */
class Logger {
  private readonly context: string;
  private static logs: LogEntry[] = [];
  private static readonly MAX_LOGS = 100;

  constructor(context: string) {
    this.context = context;
  }

  /**
   * Log debug message (dev only)
   */
  debug(message: string, data?: unknown): void {
    if (isDev) {
      this.log('debug', message, data);
    }
  }

  /**
   * Log info message (dev only)
   */
  info(message: string, data?: unknown): void {
    if (isDev) {
      this.log('info', message, data);
    }

    // Add breadcrumb to Sentry for important info
    sentryService.addBreadcrumb(this.context, message, data as Record<string, unknown>);
  }

  /**
   * Log warning message (always logged)
   */
  warn(message: string, data?: unknown): void {
    this.log('warn', message, data);

    // Add breadcrumb to Sentry
    sentryService.addBreadcrumb(this.context, `[WARN] ${message}`, data as Record<string, unknown>);
  }

  /**
   * Log error message (always logged)
   */
  error(message: string, error?: unknown): void {
    this.log('error', message, error);

    // Send to Sentry with context
    if (error instanceof Error) {
      sentryService.captureError(error, {
        context: this.context,
        message,
      });
    } else if (typeof error === 'string') {
      sentryService.captureMessage(`[${this.context}] ${message}: ${error}`, 'error');
    } else {
      sentryService.captureMessage(`[${this.context}] ${message}`, 'error');
    }
  }

  /**
   * Internal log method
   */
  private log(level: LogLevel, message: string, data?: unknown): void {
    const entry: LogEntry = {
      level,
      message: `[${this.context}] ${message}`,
      timestamp: new Date().toISOString(),
      data,
    };

    // Store in memory for debugging
    Logger.logs.push(entry);
    if (Logger.logs.length > Logger.MAX_LOGS) {
      Logger.logs.shift();
    }

    // Output based on level (only in dev for debug/info)
    if (!isDev && (level === 'debug' || level === 'info')) {
      return;
    }

    const formattedMessage = `${entry.timestamp} [${level.toUpperCase()}] ${entry.message}`;

    switch (level) {
      case 'debug':
        console.log(formattedMessage, data ?? '');
        break;
      case 'info':
        console.info(formattedMessage, data ?? '');
        break;
      case 'warn':
        console.warn(formattedMessage, data ?? '');
        break;
      case 'error':
        console.error(formattedMessage, data ?? '');
        break;
    }
  }

  /**
   * Get all stored logs
   */
  static getLogs(): LogEntry[] {
    return [...this.logs];
  }

  /**
   * Clear all stored logs
   */
  static clearLogs(): void {
    this.logs = [];
  }

  /**
   * Get logs as formatted string (for debugging)
   */
  static getLogsAsString(): string {
    return this.logs
      .map((entry) => {
        const dataStr = entry.data ? ` ${JSON.stringify(entry.data)}` : '';
        return `${entry.timestamp} [${entry.level.toUpperCase()}] ${entry.message}${dataStr}`;
      })
      .join('\n');
  }
}

/**
 * Create a logger instance for a specific context
 */
export function createLogger(context: string): Logger {
  return new Logger(context);
}

/**
 * Default logger instance
 */
export const logger = new Logger('App');
