/**
 * Briefed - Noise Filter Service
 *
 * Pre-processes audio for optimal transcription quality.
 * Per TRD Section 5.4: Apply bandpass filter 300Hz–3400Hz (voice frequency range).
 *
 * Features:
 * - Bandpass filter to isolate voice frequencies
 * - Silence detection for chunk validation
 * - Quality checks before upload
 *
 * NOTE: Actual audio DSP requires native FFmpeg integration.
 * This service provides the interface and validation logic.
 */

import * as FileSystem from 'expo-file-system';
import { Audio } from 'expo-av';
import { createLogger } from '@/utils/logger';
import { NOISE_CONFIG, AUDIO_CONFIG } from '@/constants/config';

const log = createLogger('NoiseFilter');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Noise filter options
 */
export interface NoiseFilterOptions {
  /** Lower frequency bound for bandpass filter (Hz) */
  lowFrequency?: number;
  /** Upper frequency bound for bandpass filter (Hz) */
  highFrequency?: number;
  /** Minimum non-silent audio duration in seconds */
  minSilenceSkip?: number;
  /** Minimum word count for valid chunk */
  minWordCount?: number;
}

/**
 * Audio quality analysis result
 */
export interface AudioAnalysisResult {
  /** Duration in milliseconds */
  duration: number;
  /** Estimated non-silent duration in milliseconds */
  nonSilentDuration: number;
  /** Whether the audio passes quality checks */
  passesQualityCheck: boolean;
  /** Reasons for failing quality check */
  failureReasons: string[];
  /** Estimated average volume (0-1) */
  averageVolume: number;
  /** Whether audio is mostly silence */
  isMostlySilent: boolean;
}

/**
 * Filter processing result
 */
export interface FilterResult {
  /** Path to processed audio file */
  outputPath: string;
  /** Whether processing was applied */
  wasProcessed: boolean;
  /** Original file path */
  originalPath: string;
  /** Quality analysis of original audio */
  analysis: AudioAnalysisResult;
}

// ============================================================================
// NOISE FILTER SERVICE
// ============================================================================

/**
 * NoiseFilter Service
 *
 * Handles audio preprocessing for transcription optimization.
 */
export class NoiseFilter {
  private static instance: NoiseFilter | null = null;

  /** Default filter options */
  private readonly defaultOptions: Required<NoiseFilterOptions>;

  private constructor() {
    this.defaultOptions = {
      lowFrequency: NOISE_CONFIG.VOICE_FREQ_LOW, // 300 Hz
      highFrequency: NOISE_CONFIG.VOICE_FREQ_HIGH, // 3400 Hz
      minSilenceSkip: NOISE_CONFIG.MIN_SILENCE_SKIP, // 2 seconds
      minWordCount: NOISE_CONFIG.MIN_WORD_COUNT, // 3 words
    };

    log.info('NoiseFilter initialized', {
      voiceFreqRange: `${this.defaultOptions.lowFrequency}-${this.defaultOptions.highFrequency}Hz`,
    });
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): NoiseFilter {
    if (!NoiseFilter.instance) {
      NoiseFilter.instance = new NoiseFilter();
    }
    return NoiseFilter.instance;
  }

  /**
   * Reset singleton (for testing)
   */
  public static resetInstance(): void {
    NoiseFilter.instance = null;
  }

  /**
   * Analyze audio file quality
   *
   * @param filePath - Path to the audio file
   * @returns Analysis result with quality metrics
   */
  public async analyzeAudio(filePath: string): Promise<AudioAnalysisResult> {
    log.debug('Analyzing audio', { filePath });

    const failureReasons: string[] = [];

    try {
      // Get audio duration
      const { sound, status } = await Audio.Sound.createAsync(
        { uri: filePath },
        { shouldPlay: false }
      );

      let duration = 0;
      if (status.isLoaded) {
        duration = status.durationMillis ?? 0;
      }

      await sound.unloadAsync();

      // Basic quality checks
      const minDurationMs = this.defaultOptions.minSilenceSkip * 1000;

      if (duration < minDurationMs) {
        failureReasons.push(`Audio too short: ${duration}ms < ${minDurationMs}ms minimum`);
      }

      // Calculate estimated non-silent duration
      // (In production, this would use actual audio analysis)
      const nonSilentDuration = duration; // Placeholder

      const isMostlySilent = nonSilentDuration < duration * 0.3;
      if (isMostlySilent) {
        failureReasons.push('Audio is mostly silence');
      }

      const passesQualityCheck = failureReasons.length === 0;

      const result: AudioAnalysisResult = {
        duration,
        nonSilentDuration,
        passesQualityCheck,
        failureReasons,
        averageVolume: 0.5, // Placeholder
        isMostlySilent,
      };

      log.debug('Audio analysis complete', {
        duration,
        passesQualityCheck,
        failureReasons,
      });

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to analyze audio', { error: errorMessage, filePath });

      return {
        duration: 0,
        nonSilentDuration: 0,
        passesQualityCheck: false,
        failureReasons: [`Analysis failed: ${errorMessage}`],
        averageVolume: 0,
        isMostlySilent: true,
      };
    }
  }

  /**
   * Apply noise filter to audio file
   *
   * Per TRD Section 5.4: Apply bandpass filter 300Hz–3400Hz.
   *
   * NOTE: Actual DSP requires native FFmpeg integration.
   * This implementation provides the interface and passes through the file.
   *
   * @param inputPath - Path to input audio file
   * @param options - Filter options
   * @returns Filter result with processed file path
   */
  public async applyFilter(
    inputPath: string,
    options: NoiseFilterOptions = {}
  ): Promise<FilterResult> {
    const opts = { ...this.defaultOptions, ...options };

    log.info('Applying noise filter', {
      inputPath,
      lowFrequency: opts.lowFrequency,
      highFrequency: opts.highFrequency,
    });

    // Analyze input audio first
    const analysis = await this.analyzeAudio(inputPath);

    // In production, this would use FFmpeg to apply bandpass filter:
    // ffmpeg -i input.m4a -af "bandpass=f=${lowFrequency}:w=${highFrequency-lowFrequency}" output.m4a
    //
    // For now, we pass through the original file and document the interface.

    log.info('Noise filter processing (passthrough)', {
      inputPath,
      passesQualityCheck: analysis.passesQualityCheck,
    });

    return {
      outputPath: inputPath, // In production, this would be the filtered file
      wasProcessed: false, // Mark as not processed (passthrough)
      originalPath: inputPath,
      analysis,
    };
  }

  /**
   * Check if audio chunk should be skipped (too short or silent)
   *
   * Per TRD Section 5.4: Skip chunks with < 2 seconds of non-silent audio.
   *
   * @param filePath - Path to audio chunk
   * @returns Whether to skip this chunk
   */
  public async shouldSkipChunk(filePath: string): Promise<boolean> {
    const analysis = await this.analyzeAudio(filePath);

    const shouldSkip =
      !analysis.passesQualityCheck ||
      analysis.duration < this.defaultOptions.minSilenceSkip * 1000 ||
      analysis.isMostlySilent;

    if (shouldSkip) {
      log.info('Chunk marked for skipping', {
        filePath,
        duration: analysis.duration,
        reasons: analysis.failureReasons,
      });
    }

    return shouldSkip;
  }

  /**
   * Validate chunk before transcription
   *
   * Per TRD Section 5.4: If transcript word count < 3, flag as noise.
   *
   * @param transcript - Transcript text to validate
   * @returns Whether the transcript is valid
   */
  public isValidTranscript(transcript: string): boolean {
    const wordCount = transcript.trim().split(/\s+/).length;
    return wordCount >= this.defaultOptions.minWordCount;
  }

  /**
   * Get filter configuration
   */
  public getConfig(): Required<NoiseFilterOptions> {
    return { ...this.defaultOptions };
  }

  /**
   * Create filtered copy of audio file
   *
   * In production, this would apply actual DSP processing.
   * Currently creates a copy of the file for testing purposes.
   */
  public async createFilteredCopy(
    inputPath: string,
    outputDir: string
  ): Promise<string> {
    const fileName = inputPath.split('/').pop() ?? 'audio.m4a';
    const outputPath = `${outputDir}/filtered_${fileName}`;

    // Copy file (in production, this would filter the audio)
    await FileSystem.copyAsync({
      from: inputPath,
      to: outputPath,
    });

    log.debug('Created filtered copy', { inputPath, outputPath });

    return outputPath;
  }
}

// Export singleton instance getter
export const noiseFilter = NoiseFilter.getInstance;

// Default export
export default NoiseFilter;
