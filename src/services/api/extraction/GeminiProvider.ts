/**
 * Briefed - Gemini Provider (Google) - Fallback 2
 *
 * Final fallback task extraction provider using Google's Gemini API.
 * Per TRD Section 3.4, 6.1
 *
 * Features:
 * - Uses gemini-2.5-pro model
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

const log = createLogger('GeminiProvider');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Gemini API request body
 */
interface GeminiAPIRequest {
  contents: Array<{
    parts: Array<{
      text: string;
    }>;
  }>;
  systemInstruction?: {
    parts: Array<{
      text: string;
    }>;
  };
  generationConfig: {
    maxOutputTokens: number;
    temperature: number;
    responseMimeType?: string;
  };
}

/**
 * Gemini API response
 */
interface GeminiAPIResponse {
  candidates: Array<{
    content: {
      parts: Array<{
        text: string;
      }>;
      role: string;
    };
    finishReason: string;
    safetyRatings: Array<{
      category: string;
      probability: string;
    }>;
  }>;
  usageMetadata: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}

// ============================================================================
// GEMINI PROVIDER
// ============================================================================

/**
 * GeminiProvider
 *
 * Handles task extraction using Google's Gemini API as final fallback.
 */
export class GeminiProvider {
  private client: APIClient;
  private readonly provider: Provider = 'google';
  private readonly service: 'extraction' = 'extraction';
  private readonly baseURL = 'https://generativelanguage.googleapis.com/v1beta';
  private readonly model = 'gemini-2.5-pro';

  constructor() {
    this.client = new APIClient({
      baseURL: this.baseURL,
      timeout: API_CONFIG.EXTRACTION_TIMEOUT,
    });

    log.info('GeminiProvider initialized', { model: this.model });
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
        'No Google API key available for extraction',
        undefined,
        this.provider,
        undefined,
        false
      );
    }

    log.info(`Extracting tasks with Gemini key ${key.id}`, {
      transcriptLength: transcript.length,
    });

    try {
      // Gemini uses API key in URL query parameter
      const requestBody: GeminiAPIRequest = {
        contents: [
          {
            parts: [{ text: transcript }],
          },
        ],
        systemInstruction: {
          parts: [{ text: FULL_SYSTEM_PROMPT }],
        },
        generationConfig: {
          maxOutputTokens: PROMPT_CONFIG.maxTokens,
          temperature: PROMPT_CONFIG.temperature,
          responseMimeType: 'application/json',
        },
      };

      // Make request with API key in URL
      const response = await this.client.post<GeminiAPIResponse>(
        `/models/${this.model}:generateContent?key=${key.key}`,
        requestBody
      );

      apiKeyManager.recordSuccess(key.id);

      const latency = Date.now() - startTime;
      const responseText =
        response.candidates[0]?.content.parts
          .map((p) => p.text)
          .join('') ?? '';
      const tasks = this.parseTasksFromResponse(responseText);

      log.info(`Gemini extraction complete`, {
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

      if (Array.isArray(parsed)) {
        return parsed;
      }

      if (parsed.tasks && Array.isArray(parsed.tasks)) {
        return parsed.tasks;
      }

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

      log.warn('Could not parse tasks from Gemini response');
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
        'No Google API key available',
        undefined,
        this.provider,
        undefined,
        false
      );
    }

    log.info(`Retrying extraction with strict prompt`, { keyId: key.id });

    try {
      const requestBody: GeminiAPIRequest = {
        contents: [
          {
            parts: [{ text: transcript }],
          },
        ],
        systemInstruction: {
          parts: [{ text: `${FULL_SYSTEM_PROMPT}\n\n${STRICT_JSON_PROMPT}` }],
        },
        generationConfig: {
          maxOutputTokens: PROMPT_CONFIG.maxTokens,
          temperature: 0,
          responseMimeType: 'application/json',
        },
      };

      const response = await this.client.post<GeminiAPIResponse>(
        `/models/${this.model}:generateContent?key=${key.key}`,
        requestBody
      );

      apiKeyManager.recordSuccess(key.id);

      const latency = Date.now() - startTime;
      const responseText =
        response.candidates[0]?.content.parts
          .map((p) => p.text)
          .join('') ?? '';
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

    log.error('Gemini extraction error', {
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
      return 'Gemini request timed out.';
    }

    switch (httpStatus) {
      case 401:
        return 'Invalid Google API key.';
      case 402:
        return 'Google API quota exhausted.';
      case 429:
        return 'Gemini rate limited.';
      case 500:
      case 503:
        return 'Gemini service unavailable.';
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
export const geminiProvider = new GeminiProvider();

export default GeminiProvider;
