/**
 * Briefed - Whisper Provider (OpenAI)
 *
 * Primary transcription provider using OpenAI's Whisper API.
 * Per TRD Section 3.4, 5.5
 *
 * Features:
 * - Uses whisper-1 model
 * - verbose_json format with word-level timestamps
 * - Integrates with APIKeyManager for key selection
 * - Handles all error cases per TRD Section 4.3
 */

import { APIClient } from '../APIClient';
import { apiKeyManager } from '../APIKeyManager';
import { createLogger } from '@/utils/logger';
import { WhisperResponse, APIKey, Provider } from '@/types';
import { API_CONFIG } from '@/constants/config';
import * as FileSystem from 'expo-file-system';

const log = createLogger('WhisperProvider');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Whisper API transcription options
 */
export interface WhisperTranscriptionOptions {
  /** Language code (e.g., 'en', 'es', 'fr') */
  language?: string;
  /** Prompt to guide transcription style */
  prompt?: string;
  /** Temperature for sampling (0-1) */
  temperature?: number;
}

/**
 * Whisper API raw response
 */
interface WhisperAPIResponse {
  task: string;
  language: string;
  duration: number;
  text: string;
  words?: Array<{
    word: string;
    start: number;
    end: number;
    probability: number;
  }>;
  segments?: Array<{
    id: number;
    start: number;
    end: number;
    text: string;
    tokens: number[];
    temperature: number;
    avg_logprob: number;
    compression_ratio: number;
    no_speech_prob: number;
  }>;
}

/**
 * Transcription result with metadata
 */
export interface TranscriptionResult {
  /** Whisper response with transcript and words */
  response: WhisperResponse;
  /** Provider that handled the transcription */
  provider: Provider;
  /** Key ID used for the request */
  keyId: string;
  /** Duration of the API call in ms */
  latency: number;
  /** Whether a fallback was used */
  wasFallback: boolean;
}

/**
 * Transcription error with context
 */
export class TranscriptionError extends Error {
  constructor(
    message: string,
    public readonly httpStatus?: number,
    public readonly provider?: Provider,
    public readonly keyId?: string,
    public readonly isRecoverable: boolean = true
  ) {
    super(message);
    this.name = 'TranscriptionError';
  }
}

// ============================================================================
// WHISPER PROVIDER
// ============================================================================

/**
 * WhisperProvider
 *
 * Handles transcription using OpenAI's Whisper API.
 */
export class WhisperProvider {
  private client: APIClient;
  private readonly provider: Provider = 'openai';
  private readonly service: 'transcription' = 'transcription';
  private readonly baseURL = 'https://api.openai.com/v1';

  constructor() {
    this.client = new APIClient({
      baseURL: this.baseURL,
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });

    log.info('WhisperProvider initialized');
  }

  /**
   * Transcribe an audio file
   *
   * @param filePath - Local path to the audio file
   * @param options - Transcription options
   * @returns Transcription result with response and metadata
   */
  async transcribe(
    filePath: string,
    options: WhisperTranscriptionOptions = {}
  ): Promise<TranscriptionResult> {
    const startTime = Date.now();

    // Get API key from key manager
    const key = apiKeyManager.selectKey(this.service);

    if (!key) {
      throw new TranscriptionError(
        'No API key available for transcription',
        undefined,
        this.provider,
        undefined,
        false
      );
    }

    log.info(`Transcribing with key ${key.id}`, { filePath });

    try {
      // Read the file and create form data
      const formData = await this.createFormData(filePath, options);

      // Set auth header
      this.client.setAuthHeader(key.key, 'bearer');

      // Make the API request
      const response = await this.client.postFormData<WhisperAPIResponse>(
        '/audio/transcriptions',
        formData
      );

      // Record success
      apiKeyManager.recordSuccess(key.id);

      const latency = Date.now() - startTime;

      // Convert to WhisperResponse format
      const whisperResponse: WhisperResponse = {
        text: response.text,
        language: response.language,
        duration: response.duration,
        words: response.words ?? [],
      };

      log.info(`Transcription complete`, {
        keyId: key.id,
        latency,
        wordCount: whisperResponse.words.length,
        duration: whisperResponse.duration,
      });

      return {
        response: whisperResponse,
        provider: this.provider,
        keyId: key.id,
        latency,
        wasFallback: false,
      };
    } catch (error) {
      return this.handleError(error, key, startTime);
    }
  }

  /**
   * Create FormData for the Whisper API request
   */
  private async createFormData(
    filePath: string,
    options: WhisperTranscriptionOptions
  ): Promise<FormData> {
    const formData = new FormData();

    // Read file as blob
    const fileUri = filePath.startsWith('file://')
      ? filePath
      : `file://${filePath}`;

    // Get file info
    const fileInfo = await FileSystem.getInfoAsync(fileUri);
    if (!fileInfo.exists) {
      throw new TranscriptionError(
        `Audio file not found: ${filePath}`,
        undefined,
        this.provider
      );
    }

    // Append file
    const fileName = filePath.split('/').pop() ?? 'audio.m4a';
    const fileType = this.getMimeType(fileName);

    formData.append('file', {
      uri: fileUri,
      name: fileName,
      type: fileType,
    } as unknown as Blob);

    // Append required parameters
    formData.append('model', 'whisper-1');
    formData.append('response_format', 'verbose_json');
    formData.append('timestamp_granularities[]', 'word');

    // Append optional parameters
    if (options.language) {
      formData.append('language', options.language);
    }
    if (options.prompt) {
      formData.append('prompt', options.prompt);
    }
    if (options.temperature !== undefined) {
      formData.append('temperature', options.temperature.toString());
    }

    return formData;
  }

  /**
   * Get MIME type for audio file
   */
  private getMimeType(fileName: string): string {
    const extension = fileName.split('.').pop()?.toLowerCase();
    const mimeTypes: Record<string, string> = {
      m4a: 'audio/mp4',
      mp3: 'audio/mpeg',
      mp4: 'audio/mp4',
      mpeg: 'audio/mpeg',
      mpga: 'audio/mpeg',
      wav: 'audio/wav',
      webm: 'audio/webm',
    };
    return mimeTypes[extension ?? ''] ?? 'audio/mp4';
  }

  /**
   * Handle API errors
   */
  private handleError(
    error: unknown,
    key: APIKey,
    startTime: number
  ): never {
    const latency = Date.now() - startTime;

    if (error instanceof TranscriptionError) {
      throw error;
    }

    // Extract HTTP status from axios error
    const axiosError = error as { response?: { status?: number }; code?: string };
    const httpStatus = axiosError.response?.status;

    // Record error with key manager
    apiKeyManager.recordError(key.id, httpStatus);

    // Determine if error is recoverable
    const isRecoverable = this.isRecoverableError(httpStatus, axiosError.code);

    log.error('Transcription error', {
      keyId: key.id,
      httpStatus,
      latency,
      isRecoverable,
    });

    throw new TranscriptionError(
      this.getErrorMessage(httpStatus, axiosError.code),
      httpStatus,
      this.provider,
      key.id,
      isRecoverable
    );
  }

  /**
   * Determine if an error is recoverable (should try fallback)
   */
  private isRecoverableError(httpStatus?: number, code?: string): boolean {
    // Non-recoverable errors
    if (httpStatus === 401) return false; // Invalid key
    if (httpStatus === 402) return false; // Quota exhausted
    if (httpStatus === 403) return false; // Permission denied

    // Recoverable errors
    if (httpStatus === 429) return true; // Rate limited
    if (httpStatus === 500 || httpStatus === 503) return true; // Server error
    if (code === 'ECONNABORTED') return true; // Timeout
    if (code === 'ENETUNREACH' || code === 'ECONNREFUSED') return true; // Network error

    return true; // Default to recoverable
  }

  /**
   * Get user-friendly error message
   */
  private getErrorMessage(httpStatus?: number, code?: string): string {
    if (code === 'ECONNABORTED') {
      return 'Request timed out. Please try again.';
    }
    if (code === 'ENETUNREACH' || code === 'ECONNREFUSED') {
      return 'Network error. Please check your connection.';
    }

    switch (httpStatus) {
      case 401:
        return 'Invalid API key. Please check your key in settings.';
      case 402:
        return 'API quota exhausted. Please check your billing.';
      case 403:
        return 'Access denied. Please check your API key permissions.';
      case 429:
        return 'Rate limited. Please wait a moment and try again.';
      case 500:
      case 503:
        return 'Service temporarily unavailable. Please try again later.';
      default:
        return 'Transcription failed. Please try again.';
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
export const whisperProvider = new WhisperProvider();

export default WhisperProvider;
