/**
 * Briefed - Claude Provider (Anthropic)
 *
 * Primary task extraction provider using Anthropic's Claude API.
 * Per TRD Section 3.4, 6.1, 6.3
 *
 * Features:
 * - Uses claude-sonnet-4-5 model
 * - max_tokens: 1000, temperature: 0.1
 * - Uses APIKeyManager.selectKey('extraction')
 * - Returns validated Task[] array
 */

import { APIClient } from '../APIClient';
import { apiKeyManager } from '../APIKeyManager';
import { createLogger } from '@/utils/logger';
import { TaskInput, Provider } from '@/types';
import { FULL_SYSTEM_PROMPT, STRICT_JSON_PROMPT, PROMPT_CONFIG } from '@/constants/prompts';
import { EXTRACTION_CONFIG, API_CONFIG } from '@/constants/config';

const log = createLogger('ClaudeProvider');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Claude API request body
 */
interface ClaudeAPIRequest {
  model: string;
  max_tokens: number;
  temperature: number;
  system: string;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
}

/**
 * Claude API response
 */
interface ClaudeAPIResponse {
  id: string;
  type: string;
  role: string;
  content: Array<{
    type: string;
    text: string;
  }>;
  model: string;
  stop_reason: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}

/**
 * Extraction result with metadata
 */
export interface ExtractionResult {
  /** Extracted task inputs */
  tasks: TaskInput[];
  /** Provider that handled the extraction */
  provider: Provider;
  /** Key ID used for the request */
  keyId: string;
  /** Duration of the API call in ms */
  latency: number;
  /** Whether a fallback was used */
  wasFallback: boolean;
  /** Raw response text for debugging */
  rawResponse?: string;
}

/**
 * Extraction error with context
 */
export class ExtractionError extends Error {
  constructor(
    message: string,
    public readonly httpStatus?: number,
    public readonly provider?: Provider,
    public readonly keyId?: string,
    public readonly isRecoverable: boolean = true
  ) {
    super(message);
    this.name = 'ExtractionError';
  }
}

// ============================================================================
// CLAUDE PROVIDER
// ============================================================================

/**
 * ClaudeProvider
 *
 * Handles task extraction using Anthropic's Claude API.
 */
export class ClaudeProvider {
  private client: APIClient;
  private readonly provider: Provider = 'anthropic';
  private readonly service: 'extraction' = 'extraction';
  private readonly baseURL = 'https://api.anthropic.com/v1';
  private readonly model = 'claude-sonnet-4-5';

  constructor() {
    this.client = new APIClient({
      baseURL: this.baseURL,
      timeout: API_CONFIG.EXTRACTION_TIMEOUT,
    });

    log.info('ClaudeProvider initialized', { model: this.model });
  }

  /**
   * Extract tasks from a transcript
   *
   * @param transcript - The text to extract tasks from
   * @returns Extraction result with tasks and metadata
   */
  async extract(transcript: string): Promise<ExtractionResult> {
    const startTime = Date.now();

    // Get API key from key manager
    const key = apiKeyManager.selectKey(this.service);

    if (!key) {
      throw new ExtractionError(
        'No API key available for extraction',
        undefined,
        this.provider,
        undefined,
        false
      );
    }

    log.info(`Extracting tasks with key ${key.id}`, {
      transcriptLength: transcript.length,
    });

    try {
      // Set auth header for Claude
      this.client.setAuthHeader(key.key, 'api-key');
      this.client.setHeader('anthropic-version', '2023-06-01');

      // Build request
      const requestBody: ClaudeAPIRequest = {
        model: this.model,
        max_tokens: PROMPT_CONFIG.maxTokens,
        temperature: PROMPT_CONFIG.temperature,
        system: FULL_SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: transcript,
          },
        ],
      };

      // Make the API request
      const response = await this.client.post<ClaudeAPIResponse>(
        '/messages',
        requestBody
      );

      // Record success
      apiKeyManager.recordSuccess(key.id);

      const latency = Date.now() - startTime;

      // Extract text from response
      const responseText = response.content
        .filter((c) => c.type === 'text')
        .map((c) => c.text)
        .join('');

      // Parse JSON from response
      const tasks = this.parseTasksFromResponse(responseText);

      log.info(`Extraction complete`, {
        keyId: key.id,
        latency,
        taskCount: tasks.length,
      });

      return {
        tasks,
        provider: this.provider,
        keyId: key.id,
        latency,
        wasFallback: false,
        rawResponse: responseText,
      };
    } catch (error) {
      return this.handleError(error, key, startTime);
    }
  }

  /**
   * Parse tasks from API response text
   *
   * Handles JSON extraction from various response formats.
   */
  private parseTasksFromResponse(responseText: string): TaskInput[] {
    try {
      // Try direct JSON parse first
      return JSON.parse(responseText);
    } catch {
      // Try to extract JSON array from text
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        try {
          return JSON.parse(jsonMatch[0]);
        } catch {
          log.warn('Failed to parse extracted JSON array');
        }
      }

      // Return empty array if parsing fails
      log.warn('Could not parse tasks from response', {
        responseLength: responseText.length,
      });
      return [];
    }
  }

  /**
   * Retry extraction with stricter prompt
   */
  async retryWithStrictPrompt(transcript: string): Promise<ExtractionResult> {
    const startTime = Date.now();

    const key = apiKeyManager.selectKey(this.service);
    if (!key) {
      throw new ExtractionError(
        'No API key available for extraction',
        undefined,
        this.provider,
        undefined,
        false
      );
    }

    log.info(`Retrying extraction with strict prompt`, { keyId: key.id });

    try {
      this.client.setAuthHeader(key.key, 'api-key');
      this.client.setHeader('anthropic-version', '2023-06-01');

      const requestBody: ClaudeAPIRequest = {
        model: this.model,
        max_tokens: PROMPT_CONFIG.maxTokens,
        temperature: 0, // Even lower temperature for retry
        system: `${FULL_SYSTEM_PROMPT}\n\n${STRICT_JSON_PROMPT}`,
        messages: [
          {
            role: 'user',
            content: transcript,
          },
        ],
      };

      const response = await this.client.post<ClaudeAPIResponse>(
        '/messages',
        requestBody
      );

      apiKeyManager.recordSuccess(key.id);

      const latency = Date.now() - startTime;
      const responseText = response.content
        .filter((c) => c.type === 'text')
        .map((c) => c.text)
        .join('');

      const tasks = this.parseTasksFromResponse(responseText);

      return {
        tasks,
        provider: this.provider,
        keyId: key.id,
        latency,
        wasFallback: false,
        rawResponse: responseText,
      };
    } catch (error) {
      return this.handleError(error, key, startTime);
    }
  }

  /**
   * Handle API errors
   */
  private handleError(
    error: unknown,
    key: { id: string },
    startTime: number
  ): never {
    const latency = Date.now() - startTime;

    if (error instanceof ExtractionError) {
      throw error;
    }

    const axiosError = error as { response?: { status?: number }; code?: string };
    const httpStatus = axiosError.response?.status;

    apiKeyManager.recordError(key.id, httpStatus);

    const isRecoverable = this.isRecoverableError(httpStatus, axiosError.code);

    log.error('Claude extraction error', {
      keyId: key.id,
      httpStatus,
      latency,
      isRecoverable,
    });

    throw new ExtractionError(
      this.getErrorMessage(httpStatus, axiosError.code),
      httpStatus,
      this.provider,
      key.id,
      isRecoverable
    );
  }

  /**
   * Determine if an error is recoverable
   */
  private isRecoverableError(httpStatus?: number, code?: string): boolean {
    if (httpStatus === 401) return false;
    if (httpStatus === 402) return false;
    if (httpStatus === 403) return false;

    if (httpStatus === 429) return true;
    if (httpStatus === 500 || httpStatus === 503) return true;
    if (code === 'ECONNABORTED') return true;

    return true;
  }

  /**
   * Get user-friendly error message
   */
  private getErrorMessage(httpStatus?: number, code?: string): string {
    if (code === 'ECONNABORTED') {
      return 'Claude request timed out.';
    }

    switch (httpStatus) {
      case 401:
        return 'Invalid Anthropic API key.';
      case 402:
        return 'Anthropic API quota exhausted.';
      case 429:
        return 'Anthropic rate limited.';
      case 500:
      case 503:
        return 'Anthropic service unavailable.';
      default:
        return 'Task extraction failed.';
    }
  }

  /**
   * Check if this provider has available keys
   */
  hasAvailableKeys(): boolean {
    const key = apiKeyManager.selectKey(this.service);
    return key !== null;
  }

  /**
   * Get provider name
   */
  getProviderName(): Provider {
    return this.provider;
  }
}

// Export singleton instance
export const claudeProvider = new ClaudeProvider();

export default ClaudeProvider;
