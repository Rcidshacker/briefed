/**
 * Briefed - Deepgram Provider (Fallback 1)
 *
 * Fallback transcription provider using Deepgram's API.
 * Per TRD Section 3.4: Uses nova-2 model for faster, cheaper backup STT.
 *
 * Features:
 * - Uses nova-2 model
 * - Returns word-level timestamps
 * - Integrates with APIKeyManager for key selection
 * - Same interface as WhisperProvider
 */

import { APIClient } from '../APIClient';
import { apiKeyManager } from '../APIKeyManager';
import { createLogger } from '@/utils/logger';
import { WhisperResponse, WhisperWord, Provider } from '@/types';
import { API_CONFIG } from '@/constants/config';
import * as FileSystem from 'expo-file-system';
import { TranscriptionResult, TranscriptionError, WhisperTranscriptionOptions } from './WhisperProvider';

const log = createLogger('DeepgramProvider');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Deepgram API response
 */
interface DeepgramAPIResponse {
  request_id: string;
  metadata: {
    request_id: string;
    sha256: string;
    created: string;
    duration: number;
    channels: number;
    models: string[];
    model_info: Record<string, unknown>;
  };
  results: {
    channels: Array<{
      alternatives: Array<{
        transcript: string;
        confidence: number;
        words: Array<{
          word: string;
          start: number;
          end: number;
          confidence: number;
          speaker?: number;
          speaker_confidence?: number;
          punctuated_word?: string;
        }>;
        summary?: {
          result: string;
          short?: string;
        };
      }>;
    }>;
    utterances?: Array<{
      start: number;
      end: number;
      confidence: number;
      channel: number;
      transcript: string;
      words: Array<{
        word: string;
        start: number;
        end: number;
        confidence: number;
        speaker?: number;
      }>;
      speaker?: number;
    }>;
  };
}

// ============================================================================
// DEEPGRAM PROVIDER
// ============================================================================

/**
 * DeepgramProvider
 *
 * Handles transcription using Deepgram's API as a fallback to Whisper.
 */
export class DeepgramProvider {
  private client: APIClient;
  private readonly provider: Provider = 'deepgram';
  private readonly service: 'transcription' = 'transcription';
  private readonly baseURL = 'https://api.deepgram.com/v1';

  constructor() {
    this.client = new APIClient({
      baseURL: this.baseURL,
      timeout: API_CONFIG.REQUEST_TIMEOUT,
    });

    log.info('DeepgramProvider initialized');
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
        'No Deepgram API key available',
        undefined,
        this.provider,
        undefined,
        false
      );
    }

    log.info(`Transcribing with Deepgram key ${key.id}`, { filePath });

    try {
      // Read the file and create form data
      const formData = await this.createFormData(filePath, options);

      // Set auth header (Deepgram uses Token prefix)
      this.client.setAuthHeader(key.key, 'token');

      // Build query parameters for the request
      const params = this.buildQueryParams(options);

      // Make the API request
      const response = await this.client.postFormData<DeepgramAPIResponse>(
        `/listen?${params}`,
        formData
      );

      // Record success
      apiKeyManager.recordSuccess(key.id);

      const latency = Date.now() - startTime;

      // Convert Deepgram response to WhisperResponse format
      const whisperResponse = this.convertToWhisperResponse(response);

      log.info(`Deepgram transcription complete`, {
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
   * Build query parameters for Deepgram API
   */
  private buildQueryParams(options: WhisperTranscriptionOptions): string {
    const params = new URLSearchParams();

    // Model selection
    params.append('model', 'nova-2');

    // Enable word-level timestamps
    params.append('punctuate', 'true');
    params.append('diarize', 'false');
    params.append('utterances', 'true');

    // Language
    if (options.language) {
      params.append('language', options.language);
    } else {
      params.append('language', 'en-US');
    }

    return params.toString();
  }

  /**
   * Create FormData for the Deepgram API request
   */
  private async createFormData(
    filePath: string,
    _options: WhisperTranscriptionOptions
  ): Promise<FormData> {
    const formData = new FormData();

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
      wav: 'audio/wav',
      webm: 'audio/webm',
      ogg: 'audio/ogg',
      flac: 'audio/flac',
    };
    return mimeTypes[extension ?? ''] ?? 'audio/mp4';
  }

  /**
   * Convert Deepgram response to WhisperResponse format
   */
  private convertToWhisperResponse(response: DeepgramAPIResponse): WhisperResponse {
    // Get the first channel's first alternative
    const channel = response.results.channels[0];
    const alternative = channel?.alternatives[0];

    if (!alternative) {
      return {
        text: '',
        language: 'en',
        duration: response.metadata?.duration ?? 0,
        words: [],
      };
    }

    // Convert words to WhisperWord format
    const words: WhisperWord[] = (alternative.words ?? []).map((word) => ({
      word: word.punctuated_word ?? word.word,
      start: word.start,
      end: word.end,
      probability: word.confidence,
    }));

    return {
      text: alternative.transcript,
      language: 'en', // Deepgram doesn't return detected language in this format
      duration: response.metadata?.duration ?? 0,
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

    log.error('Deepgram transcription error', {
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
      return 'Deepgram request timed out.';
    }

    switch (httpStatus) {
      case 401:
        return 'Invalid Deepgram API key.';
      case 402:
        return 'Deepgram API quota exhausted.';
      case 429:
        return 'Deepgram rate limited.';
      case 500:
      case 503:
        return 'Deepgram service unavailable.';
      default:
        return 'Deepgram transcription failed.';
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
export const deepgramProvider = new DeepgramProvider();

export default DeepgramProvider;
