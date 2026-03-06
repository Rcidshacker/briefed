/**
 * Briefed - AssemblyAI Provider (Fallback 2)
 *
 * Final fallback transcription provider using AssemblyAI's API.
 * Per TRD Section 3.4: Uses 'best' model for high accuracy.
 *
 * Features:
 * - Uses 'best' model for transcription
 * - Returns word-level timestamps
 * - Two-step process: upload + poll for results
 * - Same interface as WhisperProvider
 */

import { APIClient } from '../APIClient';
import { apiKeyManager } from '../APIKeyManager';
import { createLogger } from '@/utils/logger';
import { WhisperResponse, WhisperWord, Provider } from '@/types';
import { API_CONFIG } from '@/constants/config';
import * as FileSystem from 'expo-file-system';
import { TranscriptionResult, TranscriptionError, WhisperTranscriptionOptions } from './WhisperProvider';

const log = createLogger('AssemblyAIProvider');

// ============================================================================
// TYPES
// ============================================================================

/**
 * AssemblyAI upload response
 */
interface AssemblyAIUploadResponse {
  upload_url: string;
}

/**
 * AssemblyAI transcription request response
 */
interface AssemblyAITranscriptResponse {
  id: string;
  status: 'queued' | 'processing' | 'completed' | 'error';
  text?: string;
  words?: Array<{
    text: string;
    start: number;
    end: number;
    confidence: number;
    speaker?: string;
  }>;
  audio_duration?: number;
  language_code?: string;
  error?: string;
}

/**
 * AssemblyAI polling options
 */
interface PollingOptions {
  /** Maximum polling attempts */
  maxAttempts: number;
  /** Interval between polls in ms */
  interval: number;
}

// ============================================================================
// ASSEMBLYAI PROVIDER
// ============================================================================

/**
 * AssemblyAIProvider
 *
 * Handles transcription using AssemblyAI's API as the final fallback.
 * Uses a two-step process: upload file, then poll for completion.
 */
export class AssemblyAIProvider {
  private client: APIClient;
  private readonly provider: Provider = 'assemblyai';
  private readonly service: 'transcription' = 'transcription';
  private readonly baseURL = 'https://api.assemblyai.com/v2';

  /** Default polling options */
  private readonly defaultPollingOptions: PollingOptions = {
    maxAttempts: 60, // 60 attempts
    interval: 2000, // 2 seconds each = 2 minutes max wait
  };

  constructor() {
    this.client = new APIClient({
      baseURL: this.baseURL,
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });

    log.info('AssemblyAIProvider initialized');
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
        'No AssemblyAI API key available',
        undefined,
        this.provider,
        undefined,
        false
      );
    }

    log.info(`Transcribing with AssemblyAI key ${key.id}`, { filePath });

    try {
      // Set auth header
      this.client.setAuthHeader(key.key, 'api-key');

      // Step 1: Upload the file
      const uploadUrl = await this.uploadFile(filePath, key.key);

      // Step 2: Request transcription
      const transcriptId = await this.requestTranscription(uploadUrl, options, key.key);

      // Step 3: Poll for completion
      const result = await this.pollForCompletion(transcriptId, key.key);

      // Record success
      apiKeyManager.recordSuccess(key.id);

      const latency = Date.now() - startTime;

      // Convert to WhisperResponse format
      const whisperResponse = this.convertToWhisperResponse(result);

      log.info(`AssemblyAI transcription complete`, {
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
        wasFallback: true,
      };
    } catch (error) {
      return this.handleError(error, key, startTime);
    }
  }

  /**
   * Upload file to AssemblyAI
   */
  private async uploadFile(filePath: string, apiKey: string): Promise<string> {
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

    // Read file as base64
    const base64Content = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Upload to AssemblyAI
    const uploadClient = new APIClient({
      baseURL: 'https://api.assemblyai.com/v2',
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });
    uploadClient.setAuthHeader(apiKey, 'api-key');

    const response = await uploadClient.post<AssemblyAIUploadResponse>(
      '/upload',
      base64Content
    );

    log.debug('File uploaded to AssemblyAI', { uploadUrl: response.upload_url });

    return response.upload_url;
  }

  /**
   * Request transcription from AssemblyAI
   */
  private async requestTranscription(
    uploadUrl: string,
    options: WhisperTranscriptionOptions,
    apiKey: string
  ): Promise<string> {
    const transcriptionClient = new APIClient({
      baseURL: this.baseURL,
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });
    transcriptionClient.setAuthHeader(apiKey, 'api-key');

    const requestBody = {
      audio_url: uploadUrl,
      model: 'best',
      word_boost: [],
      punctuate: true,
      format_text: true,
      language_code: options.language ?? 'en_us',
    };

    const response = await transcriptionClient.post<AssemblyAITranscriptResponse>(
      '/transcript',
      requestBody
    );

    log.debug('Transcription requested', { id: response.id });

    return response.id;
  }

  /**
   * Poll for transcription completion
   */
  private async pollForCompletion(
    transcriptId: string,
    apiKey: string,
    pollingOptions: PollingOptions = this.defaultPollingOptions
  ): Promise<AssemblyAITranscriptResponse> {
    const pollClient = new APIClient({
      baseURL: this.baseURL,
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });
    pollClient.setAuthHeader(apiKey, 'api-key');

    let attempts = 0;

    while (attempts < pollingOptions.maxAttempts) {
      attempts++;

      const response = await pollClient.get<AssemblyAITranscriptResponse>(
        `/transcript/${transcriptId}`
      );

      if (response.status === 'completed') {
        return response;
      }

      if (response.status === 'error') {
        throw new TranscriptionError(
          `AssemblyAI transcription failed: ${response.error ?? 'Unknown error'}`,
          undefined,
          this.provider
        );
      }

      // Wait before next poll
      await this.sleep(pollingOptions.interval);
    }

    throw new TranscriptionError(
      'AssemblyAI transcription timed out',
      undefined,
      this.provider
    );
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Convert AssemblyAI response to WhisperResponse format
   */
  private convertToWhisperResponse(
    response: AssemblyAITranscriptResponse
  ): WhisperResponse {
    // Convert words to WhisperWord format
    const words: WhisperWord[] = (response.words ?? []).map((word) => ({
      word: word.text,
      start: word.start / 1000, // AssemblyAI uses ms, Whisper uses seconds
      end: word.end / 1000,
      probability: word.confidence,
    }));

    return {
      text: response.text ?? '',
      language: response.language_code ?? 'en',
      duration: (response.audio_duration ?? 0),
      words,
    };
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

    log.error('AssemblyAI transcription error', {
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
      return 'AssemblyAI request timed out.';
    }

    switch (httpStatus) {
      case 401:
        return 'Invalid AssemblyAI API key.';
      case 402:
        return 'AssemblyAI API quota exhausted.';
      case 429:
        return 'AssemblyAI rate limited.';
      case 500:
      case 503:
        return 'AssemblyAI service unavailable.';
      default:
        return 'AssemblyAI transcription failed.';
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
export const assemblyAIProvider = new AssemblyAIProvider();

export default AssemblyAIProvider;
