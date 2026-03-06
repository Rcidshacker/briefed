/**
 * Briefed - Transcription Service
 *
 * Orchestrates the transcription fallback chain across multiple providers.
 * Per TRD Section 4.4: Whisper → Deepgram → AssemblyAI → OfflineQueue
 *
 * Features:
 * - Tries providers in order: Whisper → Deepgram → AssemblyAI
 * - Handles errors and falls back to next provider
 * - Queues failed jobs for offline processing
 * - Integrates with AudioChunker for long recordings
 * - Integrates with TranscriptStitcher for chunked results
 */

import { createLogger } from '@/utils/logger';
import { WhisperResponse, Provider, TranscriptionPayload } from '@/types';
import { WhisperProvider, TranscriptionResult, TranscriptionError, WhisperTranscriptionOptions } from './WhisperProvider';
import { DeepgramProvider } from './DeepgramProvider';
import { AssemblyAIProvider } from './AssemblyAIProvider';
import { AudioChunker, ChunkingResult } from '@/services/audio/AudioChunker';
import { TranscriptStitcher, StitchedTranscript } from '@/services/audio/TranscriptStitcher';
import { enqueueJob } from '@/db/repositories/offlineQueueRepository';

const log = createLogger('TranscriptionService');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Provider interface for transcription
 */
export interface TranscriptionProvider {
  transcribe(
    filePath: string,
    options?: WhisperTranscriptionOptions
  ): Promise<TranscriptionResult>;
  hasAvailableKeys(): boolean;
  getProviderName(): Provider;
}

/**
 * Full transcription result with all metadata
 */
export interface FullTranscriptionResult {
  /** Stitched transcript */
  transcript: StitchedTranscript;
  /** Original audio file path */
  audioPath: string;
  /** Provider that handled the transcription */
  provider: Provider;
  /** Total processing time in ms */
  totalLatency: number;
  /** Number of chunks processed */
  chunkCount: number;
  /** Whether fallback was used */
  usedFallback: boolean;
  /** Session ID for reference */
  sessionId: string;
}

/**
 * Transcription service options
 */
export interface TranscriptionServiceOptions extends WhisperTranscriptionOptions {
  /** Session ID to associate with this transcription */
  sessionId: string;
  /** Skip chunking even for long files (not recommended) */
  skipChunking?: boolean;
  /** Force specific provider (for testing) */
  forceProvider?: Provider;
  /** Queue to offline if all providers fail (default: true) */
  queueOffline?: boolean;
}

/**
 * Provider attempt record
 */
interface ProviderAttempt {
  provider: Provider;
  success: boolean;
  latency?: number;
  error?: string;
}

// ============================================================================
// TRANSCRIPTION SERVICE
// ============================================================================

/**
 * TranscriptionService
 *
 * Main service for transcribing audio files with fallback chain.
 */
export class TranscriptionService {
  private whisperProvider: WhisperProvider;
  private deepgramProvider: DeepgramProvider;
  private assemblyAIProvider: AssemblyAIProvider;
  private audioChunker: AudioChunker;
  private transcriptStitcher: TranscriptStitcher;

  /** Provider chain in fallback order */
  private readonly providerChain: Array<{
    name: Provider;
    provider: TranscriptionProvider;
  }>;

  constructor() {
    this.whisperProvider = new WhisperProvider();
    this.deepgramProvider = new DeepgramProvider();
    this.assemblyAIProvider = new AssemblyAIProvider();
    this.audioChunker = AudioChunker.getInstance();
    this.transcriptStitcher = TranscriptStitcher.getInstance();

    // Define fallback chain
    this.providerChain = [
      { name: 'openai', provider: this.whisperProvider },
      { name: 'deepgram', provider: this.deepgramProvider },
      { name: 'assemblyai', provider: this.assemblyAIProvider },
    ];

    log.info('TranscriptionService initialized with fallback chain');
  }

  /**
   * Transcribe an audio file with full fallback chain
   *
   * @param filePath - Local path to the audio file
   * @param options - Transcription options
   * @returns Full transcription result
   */
  async transcribe(
    filePath: string,
    options: TranscriptionServiceOptions
  ): Promise<FullTranscriptionResult> {
    const startTime = Date.now();
    const attempts: ProviderAttempt[] = [];

    log.info('Starting transcription', {
      filePath,
      sessionId: options.sessionId,
      forceProvider: options.forceProvider,
    });

    try {
      // Step 1: Check if chunking is needed
      let chunkingResult: ChunkingResult | null = null;

      if (!options.skipChunking) {
        const needsChunking = await this.audioChunker.needsChunking(filePath);
        if (needsChunking) {
          log.info('File requires chunking');
          chunkingResult = await this.audioChunker.splitFile(filePath);
        }
      }

      // Step 2: Transcribe (single file or chunks)
      let whisperResponses: WhisperResponse[];

      if (chunkingResult && chunkingResult.wasChunked) {
        // Transcribe each chunk
        whisperResponses = await this.transcribeChunks(
          chunkingResult,
          options,
          attempts
        );
      } else {
        // Transcribe single file
        const result = await this.transcribeWithFallback(filePath, options, attempts);
        whisperResponses = [result.response];
      }

      // Step 3: Stitch results if multiple chunks
      const stitchedTranscript = this.transcriptStitcher.stitch(whisperResponses);

      const totalLatency = Date.now() - startTime;

      // Find which provider succeeded
      const successAttempt = attempts.find((a) => a.success);
      const usedFallback = successAttempt?.provider !== 'openai';

      log.info('Transcription complete', {
        sessionId: options.sessionId,
        provider: successAttempt?.provider,
        totalLatency,
        chunkCount: whisperResponses.length,
        usedFallback,
        attempts: attempts.length,
      });

      return {
        transcript: stitchedTranscript,
        audioPath: filePath,
        provider: successAttempt?.provider ?? 'openai',
        totalLatency,
        chunkCount: whisperResponses.length,
        usedFallback,
        sessionId: options.sessionId,
      };
    } catch (error) {
      // All providers failed - queue for offline
      if (options.queueOffline !== false) {
        await this.queueForOffline(filePath, options.sessionId);
      }

      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('All transcription providers failed', {
        sessionId: options.sessionId,
        attempts,
        error: errorMessage,
      });

      throw new TranscriptionError(
        `Transcription failed after ${attempts.length} attempts. Job queued for offline processing.`,
        undefined,
        undefined,
        undefined,
        false
      );
    }
  }

  /**
   * Transcribe multiple chunks
   */
  private async transcribeChunks(
    chunkingResult: ChunkingResult,
    options: TranscriptionServiceOptions,
    attempts: ProviderAttempt[]
  ): Promise<WhisperResponse[]> {
    const responses: WhisperResponse[] = [];

    for (const chunk of chunkingResult.chunks) {
      log.debug(`Transcribing chunk ${chunk.index + 1}/${chunkingResult.totalChunks}`);

      const result = await this.transcribeWithFallback(
        chunk.uri,
        options,
        attempts
      );

      responses.push(result.response);
    }

    return responses;
  }

  /**
   * Transcribe a single file with fallback chain
   */
  private async transcribeWithFallback(
    filePath: string,
    options: TranscriptionServiceOptions,
    attempts: ProviderAttempt[]
  ): Promise<TranscriptionResult> {
    const providers = options.forceProvider
      ? this.providerChain.filter((p) => p.name === options.forceProvider)
      : this.providerChain;

    let lastError: Error | null = null;

    for (const { name, provider } of providers) {
      // Check if provider has keys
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

        const result = await provider.transcribe(filePath, {
          language: options.language,
          prompt: options.prompt,
          temperature: options.temperature,
        });

        attempts.push({
          provider: name,
          success: true,
          latency: Date.now() - startTime,
        });

        return result;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const transcriptionError = error as TranscriptionError;

        lastError = error instanceof Error ? error : new Error(errorMessage);

        attempts.push({
          provider: name,
          success: false,
          error: errorMessage,
        });

        log.warn(`Provider ${name} failed`, {
          error: errorMessage,
          httpStatus: transcriptionError.httpStatus,
          recoverable: transcriptionError.isRecoverable,
        });

        // If error is not recoverable, don't try next provider
        if (transcriptionError.isRecoverable === false) {
          log.error(`Non-recoverable error from ${name}, stopping fallback chain`);
          break;
        }
      }
    }

    throw lastError ?? new Error('All providers failed');
  }

  /**
   * Queue a failed transcription for offline processing
   */
  private async queueForOffline(
    filePath: string,
    sessionId: string
  ): Promise<void> {
    try {
      const payload: TranscriptionPayload = {
        audioFilePath: filePath,
        sessionId,
      };

      await enqueueJob('transcription', payload, sessionId);

      log.info('Transcription queued for offline processing', { sessionId });
    } catch (error) {
      log.error('Failed to queue transcription for offline', {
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

  /**
   * Get estimated processing time for a file
   */
  async getEstimatedProcessingTime(filePath: string): Promise<number> {
    try {
      const duration = await this.audioChunker.getAudioDuration(filePath);
      return this.audioChunker.estimateProcessingTime(duration);
    } catch {
      // Default estimate: 6 seconds per minute
      return 6000;
    }
  }
}

// Export singleton instance
export const transcriptionService = new TranscriptionService();

export default TranscriptionService;
