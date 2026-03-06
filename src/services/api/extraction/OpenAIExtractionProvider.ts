/**
 * Briefed - OpenAI Extraction Provider (Fallback 1)
 *
 * Fallback task extraction provider using OpenAI's GPT-4o.
 * Per TRD Section 3.4, 6.1
 *
 * Features:
 * - Uses gpt-4o model
 * - Same interface as ClaudeProvider
 * - max_tokens: 1000, temperature: 0.1
 */

import { APIClient } from '../APIClient';
import { apiKeyManager } from '../APIKeyManager';
import { createLogger } from '@/utils/logger';
import { TaskInput, Provider } from '@/types';
import { FULL_SYSTEM_PROMPT, STRICT_JSON_PROMPT, PROMPT_CONFIG } from '@/constants/prompts';
import { API_CONFIG } from '@/constants/config';
import { ExtractionResult, ExtractionError } from './ClaudeProvider';

const log = createLogger('OpenAIExtractionProvider');

// ============================================================================
// TYPES
// ============================================================================

/**
 * OpenAI API request body
 */
interface OpenAIAPIRequest {
  model: string;
  max_tokens: number;
  temperature: number;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  response_format?: {
    type: string;
  };
}

/**
 * OpenAI API response
 */
interface OpenAIAPIResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// ============================================================================
// OPENAI EXTRACTION PROVIDER
// ============================================================================

/**
 * OpenAIExtractionProvider
 *
 * Handles task extraction using OpenAI's GPT-4o as fallback.
 */
export class OpenAIExtractionProvider {
  private client: APIClient;
  private readonly provider: Provider = 'openai';
  private readonly service: 'extraction' = 'extraction';
  private readonly baseURL = 'https://api.openai.com/v1';
  private readonly model = 'gpt-4o';

  constructor() {
    this.client = new APIClient({
      baseURL: this.baseURL,
      timeout: API_CONFIG.EXTRACTION_TIMEOUT,
    });

    log.info('OpenAIExtractionProvider initialized', { model: this.model });
  }

  /**
   * Extract tasks from a transcript
   *
   * @param transcript - The text to extract tasks from
   * @returns Extraction result with tasks and metadata
   */
  async extract(transcript: string): Promise<ExtractionResult> {
    const startTime = Date.now();

    const key = apiKeyManager.selectKey(this.service);

    if (!key) {
      throw new ExtractionError(
        'No OpenAI API key available for extraction',
        undefined,
        this.provider,
        undefined,
        false
      );
    }

    log.info(`Extracting tasks with OpenAI key ${key.id}`, {
      transcriptLength: transcript.length,
    });

    try {
      this.client.setAuthHeader(key.key, 'bearer');

      const requestBody: OpenAIAPIRequest = {
        model: this.model,
        max_tokens: PROMPT_CONFIG.maxTokens,
        temperature: PROMPT_CONFIG.temperature,
        messages: [
          {
            role: 'system',
            content: FULL_SYSTEM_PROMPT,
          },
          {
            role: 'user',
            content: transcript,
          },
        ],
        response_format: { type: 'json_object' },
      };

      const response = await this.client.post<OpenAIAPIResponse>(
        '/chat/completions',
        requestBody
      );

      apiKeyManager.recordSuccess(key.id);

      const latency = Date.now() - startTime;
      const responseText = response.choices[0]?.message.content ?? '';
      const tasks = this.parseTasksFromResponse(responseText);

      log.info(`OpenAI extraction complete`, {
        keyId: key.id,
        latency,
        taskCount: tasks.length,
      });

      return {
        tasks,
        provider: this.provider,
        keyId: key.id,
        latency,
        wasFallback: true,
        rawResponse: responseText,
      };
    } catch (error) {
      return this.handleError(error, key, startTime);
    }
  }

  /**
   * Parse tasks from API response text
   */
  private parseTasksFromResponse(responseText: string): TaskInput[] {
    try {
      const parsed = JSON.parse(responseText);

      // Handle both array and object with tasks key
      if (Array.isArray(parsed)) {
        return parsed;
      }

      if (parsed.tasks && Array.isArray(parsed.tasks)) {
        return parsed.tasks;
      }

      // If it's a single task object, wrap in array
      if (parsed.task && typeof parsed.task === 'string') {
        return [parsed];
      }

      return [];
    } catch {
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        try {
          return JSON.parse(jsonMatch[0]);
        } catch {
          log.warn('Failed to parse extracted JSON array');
        }
      }

      log.warn('Could not parse tasks from OpenAI response');
      return [];
    }
  }

  /**
   * Retry with strict prompt
   */
  async retryWithStrictPrompt(transcript: string): Promise<ExtractionResult> {
    const startTime = Date.now();

    const key = apiKeyManager.selectKey(this.service);
    if (!key) {
      throw new ExtractionError(
        'No OpenAI API key available',
        undefined,
        this.provider,
        undefined,
        false
      );
    }

    log.info(`Retrying extraction with strict prompt`, { keyId: key.id });

    try {
      this.client.setAuthHeader(key.key, 'bearer');

      const requestBody: OpenAIAPIRequest = {
        model: this.model,
        max_tokens: PROMPT_CONFIG.maxTokens,
        temperature: 0,
        messages: [
          {
            role: 'system',
            content: `${FULL_SYSTEM_PROMPT}\n\n${STRICT_JSON_PROMPT}`,
          },
          {
            role: 'user',
            content: transcript,
          },
        ],
        response_format: { type: 'json_object' },
      };

      const response = await this.client.post<OpenAIAPIResponse>(
        '/chat/completions',
        requestBody
      );

      apiKeyManager.recordSuccess(key.id);

      const latency = Date.now() - startTime;
      const responseText = response.choices[0]?.message.content ?? '';
      const tasks = this.parseTasksFromResponse(responseText);

      return {
        tasks,
        provider: this.provider,
        keyId: key.id,
        latency,
        wasFallback: true,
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

    log.error('OpenAI extraction error', {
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
      return 'OpenAI request timed out.';
    }

    switch (httpStatus) {
      case 401:
        return 'Invalid OpenAI API key.';
      case 402:
        return 'OpenAI API quota exhausted.';
      case 429:
        return 'OpenAI rate limited.';
      case 500:
      case 503:
        return 'OpenAI service unavailable.';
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
export const openAIExtractionProvider = new OpenAIExtractionProvider();

export default OpenAIExtractionProvider;
