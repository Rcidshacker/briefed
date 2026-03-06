/**
 * Briefed - Transcript Stitcher Service
 *
 * Stitches together transcripts from multiple audio chunks.
 * Per TRD Section 5.3: Deduplicate overlap using Levenshtein distance.
 *
 * Features:
 * - Word-level timestamp preservation
 * - Overlap detection and deduplication
 * - Paragraph break detection at silence gaps
 * - Confidence score aggregation
 */

import { createLogger } from '@/utils/logger';
import {
  stitchTranscripts,
  findOverlapPosition,
  similarityRatio,
  removeDuplicateSentences,
} from '@/utils/levenshtein';
import { WhisperResponse, WhisperWord } from '@/types';
import { NOISE_CONFIG } from '@/constants/config';

const log = createLogger('TranscriptStitcher');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Stitched transcript result
 */
export interface StitchedTranscript {
  /** Combined transcript text */
  text: string;
  /** Total duration in seconds */
  duration: number;
  /** Detected language */
  language: string;
  /** All words with timestamps (merged from all chunks) */
  words: WhisperWord[];
  /** Average confidence score */
  confidence: number;
  /** Number of chunks processed */
  chunkCount: number;
  /** Processing timestamp */
  processedAt: number;
}

/**
 * Chunk transcript with metadata
 */
export interface ChunkTranscript {
  /** Chunk index */
  index: number;
  /** Whisper API response for this chunk */
  response: WhisperResponse;
  /** Start time offset in milliseconds */
  startOffset: number;
}

/**
 * Paragraph break detected from silence
 */
export interface ParagraphBreak {
  /** Position in the text */
  position: number;
  /** Duration of silence in seconds */
  silenceDuration: number;
}

// ============================================================================
// TRANSCRIPT STITCHER SERVICE
// ============================================================================

/**
 * TranscriptStitcher Service
 *
 * Handles merging transcript results from multiple audio chunks
 * while deduplicating overlapping regions.
 */
export class TranscriptStitcher {
  private static instance: TranscriptStitcher | null = null;

  /** Similarity threshold for overlap detection */
  private similarityThreshold: number;

  /** Minimum silence gap for paragraph break */
  private paragraphBreakGap: number;

  private constructor(similarityThreshold: number = 0.8) {
    this.similarityThreshold = similarityThreshold;
    this.paragraphBreakGap = NOISE_CONFIG.PARAGRAPH_BREAK_GAP; // 2 seconds
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): TranscriptStitcher {
    if (!TranscriptStitcher.instance) {
      TranscriptStitcher.instance = new TranscriptStitcher();
    }
    return TranscriptStitcher.instance;
  }

  /**
   * Reset singleton (for testing)
   */
  public static resetInstance(): void {
    TranscriptStitcher.instance = null;
  }

  /**
   * Stitch multiple chunk transcripts into a single transcript
   *
   * @param chunks - Array of Whisper responses from chunked audio
   * @returns Stitched transcript with combined text and timestamps
   */
  public stitch(chunks: WhisperResponse[]): StitchedTranscript {
    log.info('Stitching transcripts', { chunkCount: chunks.length });

    if (chunks.length === 0) {
      return this.createEmptyTranscript();
    }

    if (chunks.length === 1) {
      return this.createTranscriptFromSingle(chunks[0]!);
    }

    // Sort chunks by duration/start time (assuming they're in order)
    const sortedChunks = [...chunks].sort((a, b) => a.duration - b.duration);

    // Extract text from each chunk
    const texts = sortedChunks.map((chunk) => chunk.text);

    // Stitch texts together with overlap deduplication
    const stitchedText = this.stitchTexts(texts);

    // Merge word arrays with time offset adjustments
    const mergedWords = this.mergeWords(sortedChunks);

    // Calculate total duration and average confidence
    const totalDuration = this.calculateTotalDuration(sortedChunks);
    const avgConfidence = this.calculateAverageConfidence(mergedWords);

    // Detect language (use first chunk's language)
    const language = sortedChunks[0]?.language ?? 'en';

    // Apply paragraph breaks at silence gaps
    const finalText = this.applyParagraphBreaks(stitchedText, mergedWords);

    const result: StitchedTranscript = {
      text: finalText,
      duration: totalDuration,
      language,
      words: mergedWords,
      confidence: avgConfidence,
      chunkCount: chunks.length,
      processedAt: Date.now(),
    };

    log.info('Transcript stitching complete', {
      textLength: result.text.length,
      wordCount: result.words.length,
      duration: result.duration,
      confidence: result.confidence.toFixed(2),
    });

    return result;
  }

  /**
   * Stitch texts with overlap deduplication
   */
  private stitchTexts(texts: string[]): string {
    // Use the Levenshtein-based stitching from the utility
    let result = stitchTranscripts(texts, this.similarityThreshold);

    // Remove any duplicate sentences that might have been introduced
    result = removeDuplicateSentences(result, 0.95);

    return result.trim();
  }

  /**
   * Merge word arrays from all chunks with time offset adjustments
   */
  private mergeWords(chunks: WhisperResponse[]): WhisperWord[] {
    if (chunks.length === 0) return [];

    const allWords: WhisperWord[] = [];
    let timeOffset = 0;
    let prevChunkText = '';

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (!chunk) continue;

      const chunkWords = chunk.words ?? [];

      // Detect overlap with previous chunk
      if (i > 0 && prevChunkText.length > 0) {
        const overlap = this.findWordOverlap(prevChunkText, chunk.text, chunkWords);
        if (overlap > 0) {
          // Skip overlapping words from the beginning of this chunk
          const nonOverlapWords = chunkWords.slice(overlap);
          allWords.push(
            ...nonOverlapWords.map((word) => ({
              ...word,
              start: word.start + timeOffset,
              end: word.end + timeOffset,
            }))
          );
        } else {
          // No overlap found, add all words with time offset
          allWords.push(
            ...chunkWords.map((word) => ({
              ...word,
              start: word.start + timeOffset,
              end: word.end + timeOffset,
            }))
          );
        }
      } else {
        // First chunk, add all words
        allWords.push(
          ...chunkWords.map((word) => ({
            ...word,
            start: word.start + timeOffset,
            end: word.end + timeOffset,
          }))
        );
      }

      // Update time offset for next chunk
      timeOffset += chunk.duration;

      // Store text for overlap detection
      prevChunkText = chunk.text;
    }

    return allWords;
  }

  /**
   * Find overlapping words between chunk texts
   */
  private findWordOverlap(
    prevText: string,
    currentText: string,
    currentWords: WhisperWord[]
  ): number {
    const prevWords = prevText.split(/\s+/);
    const currWords = currentText.split(/\s+/);

    // Try different overlap lengths
    for (let overlapLen = Math.min(prevWords.length, currWords.length, 50); overlapLen >= 5; overlapLen--) {
      const endOfPrev = prevWords.slice(-overlapLen).join(' ').toLowerCase();
      const startOfCurr = currWords.slice(0, overlapLen).join(' ').toLowerCase();

      const similarity = similarityRatio(endOfPrev, startOfCurr);

      if (similarity >= this.similarityThreshold) {
        return overlapLen;
      }
    }

    return 0;
  }

  /**
   * Calculate total duration from chunks
   */
  private calculateTotalDuration(chunks: WhisperResponse[]): number {
    return chunks.reduce((sum, chunk) => sum + (chunk.duration ?? 0), 0);
  }

  /**
   * Calculate average confidence from words
   */
  private calculateAverageConfidence(words: WhisperWord[]): number {
    if (words.length === 0) return 0;

    const totalConfidence = words.reduce(
      (sum, word) => sum + (word.probability ?? 0),
      0
    );
    return totalConfidence / words.length;
  }

  /**
   * Apply paragraph breaks at silence gaps
   */
  private applyParagraphBreaks(text: string, words: WhisperWord[]): string {
    if (words.length < 2) return text;

    const breaks: number[] = [];
    const sentenceEndRegex = /[.!?]/;

    // Find gaps > threshold between consecutive words
    for (let i = 1; i < words.length; i++) {
      const prevWord = words[i - 1];
      const currWord = words[i];

      if (!prevWord || !currWord) continue;

      const gap = currWord.start - prevWord.end;

      if (gap > this.paragraphBreakGap) {
        // Mark position for paragraph break
        // Only add break after sentence-ending punctuation
        if (sentenceEndRegex.test(prevWord.word)) {
          breaks.push(i);
        }
      }
    }

    if (breaks.length === 0) return text;

    // Insert paragraph breaks
    const textWords = text.split(/\s+/);
    let offset = 0;

    for (const breakIndex of breaks) {
      if (breakIndex < textWords.length) {
        // Replace the space after the break position with a paragraph break
        const adjustedIndex = breakIndex + offset;
        if (adjustedIndex < textWords.length && adjustedIndex > 0) {
          // Check if the word before the break ends with sentence punctuation
          const prevWord = textWords[adjustedIndex - 1];
          if (prevWord && sentenceEndRegex.test(prevWord)) {
            textWords[adjustedIndex] = `\n\n${textWords[adjustedIndex]}`;
            offset++;
          }
        }
      }
    }

    return textWords.join(' ');
  }

  /**
   * Create empty transcript result
   */
  private createEmptyTranscript(): StitchedTranscript {
    return {
      text: '',
      duration: 0,
      language: 'en',
      words: [],
      confidence: 0,
      chunkCount: 0,
      processedAt: Date.now(),
    };
  }

  /**
   * Create transcript from single chunk (no stitching needed)
   */
  private createTranscriptFromSingle(chunk: WhisperResponse): StitchedTranscript {
    const text = this.applyParagraphBreaks(chunk.text, chunk.words ?? []);
    const avgConfidence = this.calculateAverageConfidence(chunk.words ?? []);

    return {
      text,
      duration: chunk.duration,
      language: chunk.language,
      words: chunk.words ?? [],
      confidence: avgConfidence,
      chunkCount: 1,
      processedAt: Date.now(),
    };
  }

  /**
   * Get low-confidence words for user review
   */
  public getLowConfidenceWords(
    transcript: StitchedTranscript,
    threshold: number = 0.6
  ): WhisperWord[] {
    return transcript.words.filter((word) => word.probability < threshold);
  }

  /**
   * Calculate quality score for the transcript
   */
  public calculateQualityScore(transcript: StitchedTranscript): number {
    if (transcript.words.length === 0) return 0;

    // Factors affecting quality:
    // 1. Average word confidence
    // 2. Percentage of low-confidence words
    // 3. Number of paragraph breaks (indicates structure)

    const avgConfidence = transcript.confidence;
    const lowConfCount = this.getLowConfidenceWords(transcript).length;
    const lowConfRatio = lowConfCount / transcript.words.length;
    const paragraphCount = (transcript.text.match(/\n\n/g) ?? []).length;
    const structureBonus = Math.min(paragraphCount / 10, 0.1);

    // Weighted score
    const score = avgConfidence * 0.7 + (1 - lowConfRatio) * 0.2 + structureBonus;

    return Math.min(1, Math.max(0, score));
  }

  /**
   * Format transcript for display with confidence highlights
   */
  public formatWithConfidenceHighlights(
    transcript: StitchedTranscript,
    lowConfThreshold: number = 0.6
  ): Array<{ text: string; confidence: 'high' | 'medium' | 'low' }> {
    return transcript.words.map((word) => {
      let confidence: 'high' | 'medium' | 'low';
      if (word.probability >= 0.8) {
        confidence = 'high';
      } else if (word.probability >= lowConfThreshold) {
        confidence = 'medium';
      } else {
        confidence = 'low';
      }

      return {
        text: word.word,
        confidence,
      };
    });
  }
}

// Export singleton instance getter
export const transcriptStitcher = TranscriptStitcher.getInstance;

// Default export
export default TranscriptStitcher;
