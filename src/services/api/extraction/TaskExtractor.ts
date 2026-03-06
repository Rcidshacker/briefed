/**
 * Briefed - Task Extractor Service
 *
 * Orchestrates the extraction fallback chain across multiple providers.
 * Per TRD Section 4.4: Claude → OpenAI → Gemini → OfflineQueue
 * Per TRD Section 6.2: Response validation and normalization
 *
 * Features:
 * - Tries providers in order: Claude → OpenAI → Gemini
 * - Validates and normalizes extracted tasks
 * - Filters low-confidence tasks (< 0.4)
 * - Queues failed jobs for offline processing
 */

import { createLogger } from '@/utils/logger';
import {
  Task,
  TaskInput,
  Provider,
  Priority,
  Category,
  ExtractionPayload,
} from '@/types';
import {
  ClaudeProvider,
  ExtractionResult,
  ExtractionError,
} from './ClaudeProvider';
import { OpenAIExtractionProvider } from './OpenAIExtractionProvider';
import { GeminiProvider } from './GeminiProvider';
import { enqueueJob } from '@/db/repositories/offlineQueueRepository';
import { EXTRACTION_CONFIG } from '@/constants/config';
import { generateUUID } from '@/utils/helpers';

const log = createLogger('TaskExtractor');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Extraction provider interface
 */
export interface ExtractionProvider {
  extract(transcript: string): Promise<ExtractionResult>;
  retryWithStrictPrompt(transcript: string): Promise<ExtractionResult>;
  hasAvailableKeys(): boolean;
  getProviderName(): Provider;
}

/**
 * Full extraction result with all metadata
 */
export interface FullExtractionResult {
  /** Validated and normalized tasks */
  tasks: Task[];
  /** Session ID for reference */
  sessionId: string;
  /** Provider that handled the extraction */
  provider: Provider;
  /** Total processing time in ms */
  totalLatency: number;
  /** Whether fallback was used */
  usedFallback: boolean;
  /** Number of tasks filtered out */
  filteredCount: number;
  /** Whether retry with strict prompt was used */
  usedRetry: boolean;
}

/**
 * Extraction options
 */
export interface ExtractionOptions {
  /** Session ID to associate with this extraction */
  sessionId: string;
  /** Force specific provider (for testing) */
  forceProvider?: Provider;
  /** Queue to offline if all providers fail (default: true) */
  queueOffline?: boolean;
  /** Skip validation (for testing) */
  skipValidation?: boolean;
}

/**
 * Provider attempt record
 */
interface ProviderAttempt {
  provider: Provider;
  success: boolean;
  latency?: number;
  error?: string;
  taskCount?: number;
}

// ============================================================================
// TASK EXTRACTOR SERVICE
// ============================================================================

/**
 * TaskExtractor
 *
 * Main service for extracting tasks from transcripts with fallback chain.
 */
export class TaskExtractor {
  private claudeProvider: ClaudeProvider;
  private openAIProvider: OpenAIExtractionProvider;
  private geminiProvider: GeminiProvider;

  /** Provider chain in fallback order */
  private readonly providerChain: Array<{
    name: Provider;
    provider: ExtractionProvider;
  }>;

  constructor() {
    this.claudeProvider = new ClaudeProvider();
    this.openAIProvider = new OpenAIExtractionProvider();
    this.geminiProvider = new GeminiProvider();

    // Define fallback chain per TRD Section 4.4
    this.providerChain = [
      { name: 'anthropic', provider: this.claudeProvider },
      { name: 'openai', provider: this.openAIProvider },
      { name: 'google', provider: this.geminiProvider },
    ];

    log.info('TaskExtractor initialized with fallback chain');
  }

  /**
   * Extract tasks from a transcript with full fallback chain
   *
   * @param transcript - The text to extract tasks from
   * @param options - Extraction options
   * @returns Full extraction result with validated tasks
   */
  async extract(
    transcript: string,
    options: ExtractionOptions
  ): Promise<FullExtractionResult> {
    const startTime = Date.now();
    const attempts: ProviderAttempt[] = [];

    log.info('Starting task extraction', {
      sessionId: options.sessionId,
      transcriptLength: transcript.length,
      forceProvider: options.forceProvider,
    });

    try {
      // Extract with fallback chain
      const result = await this.extractWithFallback(transcript, options, attempts);

      // Validate and normalize tasks
      let validation: { tasks: Task[]; filteredCount: number };
      if (options.skipValidation) {
        // Even when skipping validation, we need to convert TaskInput[] to Task[]
        validation = this.validateAndNormalize(result.tasks, options.sessionId);
        validation.filteredCount = 0; // Reset filtered count since we're skipping validation
      } else {
        validation = this.validateAndNormalize(result.tasks, options.sessionId);
      }

      const totalLatency = Date.now() - startTime;

      // Find which provider succeeded
      const successAttempt = attempts.find((a) => a.success);

      log.info('Task extraction complete', {
        sessionId: options.sessionId,
        provider: successAttempt?.provider,
        totalLatency,
        taskCount: validation.tasks.length,
        filteredCount: validation.filteredCount,
        attempts: attempts.length,
      });

      return {
        tasks: validation.tasks,
        sessionId: options.sessionId,
        provider: successAttempt?.provider ?? 'anthropic',
        totalLatency,
        usedFallback: successAttempt?.provider !== 'anthropic',
        filteredCount: validation.filteredCount,
        usedRetry: false,
      };
    } catch (error) {
      // All providers failed - queue for offline
      if (options.queueOffline !== false) {
        await this.queueForOffline(transcript, options.sessionId);
      }

      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('All extraction providers failed', {
        sessionId: options.sessionId,
        attempts,
        error: errorMessage,
      });

      throw new ExtractionError(
        `Task extraction failed after ${attempts.length} attempts. Job queued for offline processing.`,
        undefined,
        undefined,
        undefined,
        false
      );
    }
  }

  /**
   * Extract with fallback chain
   */
  private async extractWithFallback(
    transcript: string,
    options: ExtractionOptions,
    attempts: ProviderAttempt[]
  ): Promise<{ tasks: TaskInput[] }> {
    const providers = options.forceProvider
      ? this.providerChain.filter((p) => p.name === options.forceProvider)
      : this.providerChain;

    let lastError: Error | null = null;

    for (const { name, provider } of providers) {
      if (!provider.hasAvailableKeys()) {
        log.debug(`Skipping ${name}: no keys available`);
        attempts.push({
          provider: name,
          success: false,
          error: 'No keys available',
        });
        continue;
      }

      try {
        log.debug(`Trying provider: ${name}`);
        const startTime = Date.now();

        const result = await provider.extract(transcript);

        attempts.push({
          provider: name,
          success: true,
          latency: Date.now() - startTime,
          taskCount: result.tasks.length,
        });

        // If parsing failed (empty array but transcript has content), try retry
        if (
          result.tasks.length === 0 &&
          transcript.trim().length > 50 &&
          !options.forceProvider
        ) {
          log.info('Empty result, trying strict prompt retry');
          try {
            const retryResult = await provider.retryWithStrictPrompt(transcript);
            if (retryResult.tasks.length > 0) {
              return { tasks: retryResult.tasks };
            }
          } catch (retryError) {
            log.warn('Retry with strict prompt failed', {
              error: retryError instanceof Error ? retryError.message : 'Unknown',
            });
          }
        }

        return { tasks: result.tasks };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const extractionError = error as ExtractionError;

        lastError = error instanceof Error ? error : new Error(errorMessage);

        attempts.push({
          provider: name,
          success: false,
          error: errorMessage,
        });

        log.warn(`Provider ${name} failed`, {
          error: errorMessage,
          httpStatus: extractionError.httpStatus,
          recoverable: extractionError.isRecoverable,
        });

        if (extractionError.isRecoverable === false) {
          log.error(`Non-recoverable error from ${name}, stopping fallback chain`);
          break;
        }
      }
    }

    throw lastError ?? new Error('All providers failed');
  }

  /**
   * Validate and normalize extracted tasks
   *
   * Per TRD Section 6.2:
   * 1. Validate all 5 required keys present
   * 2. Filter confidence < 0.4
   * 3. Normalize priority and category enums
   * 4. Cap title at 60 characters
   */
  private validateAndNormalize(
    rawTasks: TaskInput[],
    sessionId: string
  ): { tasks: Task[]; filteredCount: number } {
    const now = Date.now();
    const validTasks: Task[] = [];
    let filteredCount = 0;

    for (const raw of rawTasks) {
      // Check required keys
      if (!this.hasRequiredKeys(raw)) {
        log.debug('Task missing required keys, filtering', { raw });
        filteredCount++;
        continue;
      }

      // Filter low confidence
      const confidence = Number(raw.confidence) ?? 0;
      if (confidence < EXTRACTION_CONFIG.MIN_CONFIDENCE) {
        log.debug('Task confidence below threshold, filtering', {
          task: raw.task,
          confidence,
        });
        filteredCount++;
        continue;
      }

      // Create normalized task
      const task: Task = {
        id: generateUUID(),
        sessionId,
        title: this.normalizeTitle(raw.task),
        priority: this.normalizePriority(raw.priority),
        category: this.normalizeCategory(raw.category),
        deadline: raw.deadline || 'none',
        assignee: raw.assignee || 'Me',
        isDone: false,
        confidence,
        createdAt: now,
        updatedAt: now,
      };

      validTasks.push(task);
    }

    log.debug('Validation complete', {
      input: rawTasks.length,
      output: validTasks.length,
      filtered: filteredCount,
    });

    return { tasks: validTasks, filteredCount };
  }

  /**
   * Check if task input has all required keys
   */
  private hasRequiredKeys(input: Partial<TaskInput>): boolean {
    const requiredKeys: (keyof TaskInput)[] = [
      'task',
      'priority',
      'category',
      'deadline',
      'assignee',
      'confidence',
    ];

    return requiredKeys.every((key) => {
      const value = input[key];
      return value !== undefined && value !== null && value !== '';
    });
  }

  /**
   * Normalize task title
   *
   * Cap at 60 characters with ellipsis if over.
   */
  private normalizeTitle(title: string): string {
    const trimmed = title.trim();
    if (trimmed.length <= EXTRACTION_CONFIG.MAX_TITLE_LENGTH) {
      return trimmed;
    }
    return trimmed.substring(0, EXTRACTION_CONFIG.MAX_TITLE_LENGTH - 3) + '...';
  }

  /**
   * Normalize priority to valid enum
   *
   * Handles variations: 'HIGH', 'High', 'high' → 'high'
   */
  private normalizePriority(priority: string): Priority {
    const normalized = priority.toLowerCase().trim();
    if (normalized === 'high' || normalized === 'medium' || normalized === 'low') {
      return normalized;
    }
    // Default to medium for unknown values
    log.debug(`Unknown priority "${priority}", defaulting to medium`);
    return 'medium';
  }

  /**
   * Normalize category to valid enum
   *
   * Unmapped values default to 'general'
   */
  private normalizeCategory(category: string): Category {
    const normalized = category.toLowerCase().trim();
    const validCategories: Category[] = [
      'client',
      'dev',
      'meeting',
      'review',
      'urgent',
      'general',
    ];

    if (validCategories.includes(normalized as Category)) {
      return normalized as Category;
    }

    log.debug(`Unknown category "${category}", defaulting to general`);
    return 'general';
  }

  /**
   * Queue a failed extraction for offline processing
   */
  private async queueForOffline(
    transcript: string,
    sessionId: string
  ): Promise<void> {
    try {
      const payload: ExtractionPayload = {
        transcript,
        sessionId,
      };

      await enqueueJob('extraction', payload, sessionId);

      log.info('Extraction queued for offline processing', { sessionId });
    } catch (error) {
      log.error('Failed to queue extraction for offline', {
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Get available providers
   */
  getAvailableProviders(): Provider[] {
    return this.providerChain
      .filter(({ provider }) => provider.hasAvailableKeys())
      .map(({ name }) => name);
  }

  /**
   * Check if any provider is available
   */
  hasAvailableProvider(): boolean {
    return this.providerChain.some(({ provider }) => provider.hasAvailableKeys());
  }
}

// Export singleton instance
export const taskExtractor = new TaskExtractor();

export default TaskExtractor;
