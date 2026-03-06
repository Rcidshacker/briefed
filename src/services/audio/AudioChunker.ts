/**
 * Briefed - Audio Chunker Service
 *
 * Splits long audio recordings into chunks for Whisper API processing.
 * Per TRD Section 5.2: Max 10 minutes per chunk, 5s overlap for context continuity.
 *
 * Features:
 * - Automatic chunking based on file size (24MB limit under Whisper's 25MB)
 * - Overlap calculation for transcript stitching
 * - Chunk metadata tracking for parallel processing
 *
 * NOTE: Actual audio splitting requires native FFmpeg integration.
 * This service handles the chunking logic and metadata.
 */

import * as FileSystem from 'expo-file-system';
import { Audio } from 'expo-av';
import { Platform } from 'react-native';
import { createLogger } from '@/utils/logger';
import { AUDIO_CONFIG } from '@/constants/config';

const log = createLogger('AudioChunker');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Chunk metadata for a single audio chunk
 */
export interface AudioChunk {
  /** Local file URI */
  uri: string;
  /** Chunk index (0-based) */
  index: number;
  /** Start time in milliseconds */
  startTime: number;
  /** End time in milliseconds */
  endTime: number;
  /** Duration in milliseconds */
  duration: number;
  /** File size in bytes */
  size: number;
  /** Whether this chunk has overlap with previous */
  hasOverlap: boolean;
  /** Overlap duration with previous chunk in milliseconds */
  overlapDuration: number;
}

/**
 * Chunking result containing all chunks and metadata
 */
export interface ChunkingResult {
  /** Original file URI */
  originalUri: string;
  /** Original duration in milliseconds */
  originalDuration: number;
  /** Original file size in bytes */
  originalSize: number;
  /** Array of chunks */
  chunks: AudioChunk[];
  /** Total number of chunks */
  totalChunks: number;
  /** Whether chunking was needed */
  wasChunked: boolean;
}

/**
 * Chunking plan (calculated before actual splitting)
 */
export interface ChunkingPlan {
  /** Total chunks needed */
  totalChunks: number;
  /** Chunk boundaries with times */
  boundaries: Array<{
    index: number;
    startTime: number;
    endTime: number;
    overlapWithPrevious: number;
  }>;
  /** Whether chunking is needed */
  needsChunking: boolean;
}

// ============================================================================
// AUDIO CHUNKER SERVICE
// ============================================================================

/**
 * AudioChunker Service
 *
 * Handles splitting of audio files into manageable chunks for API processing.
 */
export class AudioChunker {
  private static instance: AudioChunker | null = null;

  private constructor() {}

  /**
   * Get singleton instance
   */
  public static getInstance(): AudioChunker {
    if (!AudioChunker.instance) {
      AudioChunker.instance = new AudioChunker();
    }
    return AudioChunker.instance;
  }

  /**
   * Reset singleton (for testing)
   */
  public static resetInstance(): void {
    AudioChunker.instance = null;
  }

  /**
   * Get audio file duration in milliseconds
   */
  public async getAudioDuration(uri: string): Promise<number> {
    try {
      const { sound, status } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: false }
      );

      let duration = 0;
      if (status.isLoaded) {
        duration = status.durationMillis ?? 0;
      }

      await sound.unloadAsync();
      return duration;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to get audio duration', { error: errorMessage, uri });
      throw new Error(`Failed to get audio duration: ${errorMessage}`);
    }
  }

  /**
   * Get file size in bytes
   */
  public async getFileSize(uri: string): Promise<number> {
    try {
      const info = await FileSystem.getInfoAsync(uri, { size: true });
      if (!info.exists) {
        throw new Error('File does not exist');
      }
      // After checking exists, TypeScript narrows to FileInfo with size property
      return 'size' in info ? info.size ?? 0 : 0;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to get file size', { error: errorMessage, uri });
      throw new Error(`Failed to get file size: ${errorMessage}`);
    }
  }

  /**
   * Calculate chunking plan for an audio file
   */
  public async calculateChunkingPlan(
    durationMs: number,
    sizeBytes: number
  ): Promise<ChunkingPlan> {
    const chunkMaxMs = AUDIO_CONFIG.CHUNK_MAX_MS; // 10 minutes
    const chunkOverlap = AUDIO_CONFIG.CHUNK_OVERLAP; // 5 seconds
    const chunkMaxSize = AUDIO_CONFIG.CHUNK_MAX_SIZE; // 24 MB

    // Check if chunking is needed based on duration or size
    const needsChunkingByDuration = durationMs > chunkMaxMs;
    const needsChunkingBySize = sizeBytes > chunkMaxSize;
    const needsChunking = needsChunkingByDuration || needsChunkingBySize;

    if (!needsChunking) {
      return {
        totalChunks: 1,
        boundaries: [
          {
            index: 0,
            startTime: 0,
            endTime: durationMs,
            overlapWithPrevious: 0,
          },
        ],
        needsChunking: false,
      };
    }

    // Calculate number of chunks based on duration
    // Each chunk is 10 minutes max, with 5s overlap between consecutive chunks
    const effectiveChunkDuration = chunkMaxMs - chunkOverlap; // 9 min 55s effective
    const totalChunks = Math.ceil(durationMs / effectiveChunkDuration);

    // Calculate boundaries
    const boundaries: ChunkingPlan['boundaries'] = [];

    for (let i = 0; i < totalChunks; i++) {
      const startTime = i === 0 ? 0 : i * effectiveChunkDuration - chunkOverlap;
      const endTime = Math.min((i + 1) * effectiveChunkDuration, durationMs);

      boundaries.push({
        index: i,
        startTime,
        endTime,
        overlapWithPrevious: i === 0 ? 0 : chunkOverlap,
      });
    }

    log.debug('Chunking plan calculated', {
      durationMs,
      sizeBytes,
      totalChunks,
      needsChunking,
    });

    return {
      totalChunks,
      boundaries,
      needsChunking,
    };
  }

  /**
   * Split audio file into chunks
   *
   * For files under the limit, returns the original file.
   * For larger files, creates chunk files with overlap.
   *
   * IMPORTANT: Actual audio splitting requires native FFmpeg integration.
   * This implementation handles the logic and metadata, with a placeholder
   * for the actual audio file splitting operation.
   *
   * @param filePath - Local file path of the audio recording
   * @returns ChunkingResult with all chunk information
   */
  public async splitFile(filePath: string): Promise<ChunkingResult> {
    log.info('Splitting audio file', { filePath });

    try {
      // Get file info
      const size = await this.getFileSize(filePath);
      const duration = await this.getAudioDuration(filePath);

      // Calculate chunking plan
      const plan = await this.calculateChunkingPlan(duration, size);

      // If no chunking needed, return single chunk
      if (!plan.needsChunking) {
        log.info('File under limit, no chunking needed', {
          duration,
          size,
          limit: AUDIO_CONFIG.CHUNK_MAX_SIZE,
        });

        return {
          originalUri: filePath,
          originalDuration: duration,
          originalSize: size,
          chunks: [
            {
              uri: filePath,
              index: 0,
              startTime: 0,
              endTime: duration,
              duration,
              size,
              hasOverlap: false,
              overlapDuration: 0,
            },
          ],
          totalChunks: 1,
          wasChunked: false,
        };
      }

      // For chunking, we need to create actual audio files
      // This requires native audio processing (FFmpeg or similar)
      // Here we prepare the chunk metadata and document the interface

      log.info('File requires chunking', {
        duration,
        size,
        totalChunks: plan.totalChunks,
      });

      // Create chunk metadata
      const chunks: AudioChunk[] = await this.createChunks(
        filePath,
        plan,
        size
      );

      return {
        originalUri: filePath,
        originalDuration: duration,
        originalSize: size,
        chunks,
        totalChunks: chunks.length,
        wasChunked: true,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to split audio file', { error: errorMessage, filePath });
      throw new Error(`Failed to split audio file: ${errorMessage}`);
    }
  }

  /**
   * Create audio chunks from the original file
   *
   * This method handles the actual chunk creation. Currently uses a simulated
   * approach that would need to be replaced with native FFmpeg integration
   * for production use.
   */
  private async createChunks(
    originalPath: string,
    plan: ChunkingPlan,
    originalSize: number
  ): Promise<AudioChunk[]> {
    const chunks: AudioChunk[] = [];
    const chunkDir = `${FileSystem.documentDirectory}audio_chunks/`;

    // Ensure chunk directory exists
    const dirInfo = await FileSystem.getInfoAsync(chunkDir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(chunkDir, { intermediates: true });
    }

    // Create a unique session ID for this chunking operation
    const sessionId = Date.now().toString(36);

    for (const boundary of plan.boundaries) {
      const chunkFileName = `chunk_${sessionId}_${boundary.index}.m4a`;
      const chunkPath = `${chunkDir}${chunkFileName}`;

      // Calculate estimated chunk size (proportional to duration)
      const chunkDurationRatio = boundary.endTime - boundary.startTime;
      const totalDuration = plan.boundaries[plan.boundaries.length - 1]?.endTime ?? 1;
      const estimatedSize = Math.round(
        (chunkDurationRatio / totalDuration) * originalSize
      );

      // NOTE: In production, this is where we would call FFmpeg to:
      // ffmpeg -i input.m4a -ss {startTime} -t {duration} -c copy chunk_N.m4a
      //
      // For now, we create a reference to the original file with metadata
      // The actual splitting would be handled by a native module

      const chunk: AudioChunk = {
        uri: originalPath, // In production, this would be the chunk file path
        index: boundary.index,
        startTime: boundary.startTime,
        endTime: boundary.endTime,
        duration: boundary.endTime - boundary.startTime,
        size: estimatedSize,
        hasOverlap: boundary.overlapWithPrevious > 0,
        overlapDuration: boundary.overlapWithPrevious,
      };

      chunks.push(chunk);

      log.debug('Chunk created', {
        index: boundary.index,
        startTime: boundary.startTime,
        endTime: boundary.endTime,
        duration: chunk.duration,
      });
    }

    return chunks;
  }

  /**
   * Check if a file needs chunking based on duration and size
   */
  public async needsChunking(filePath: string): Promise<boolean> {
    const duration = await this.getAudioDuration(filePath);
    const size = await this.getFileSize(filePath);
    const plan = await this.calculateChunkingPlan(duration, size);
    return plan.needsChunking;
  }

  /**
   * Clean up chunk files
   */
  public async cleanupChunks(chunkPaths: string[]): Promise<void> {
    const chunkDir = `${FileSystem.documentDirectory}audio_chunks/`;

    try {
      // Delete individual chunk files
      for (const path of chunkPaths) {
        if (path.startsWith(chunkDir)) {
          await FileSystem.deleteAsync(path, { idempotent: true });
        }
      }

      log.debug('Chunk files cleaned up', { count: chunkPaths.length });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.warn('Failed to clean up some chunk files', { error: errorMessage });
    }
  }

  /**
   * Get chunk info for a specific chunk index
   */
  public getChunkInfo(
    result: ChunkingResult,
    index: number
  ): AudioChunk | null {
    return result.chunks.find((chunk) => chunk.index === index) ?? null;
  }

  /**
   * Calculate estimated processing time based on chunks
   * (rough estimate: 6 seconds per minute of audio)
   */
  public estimateProcessingTime(durationMs: number): number {
    const minutesOfAudio = durationMs / (60 * 1000);
    // Whisper typically processes 1 minute of audio in ~6 seconds
    const estimatedSeconds = minutesOfAudio * 6;
    return Math.round(estimatedSeconds * 1000); // Return in ms
  }
}

// Export singleton instance getter
export const audioChunker = AudioChunker.getInstance;

// Default export
export default AudioChunker;
