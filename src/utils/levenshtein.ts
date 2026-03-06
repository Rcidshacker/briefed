/**
 * Briefed - Levenshtein Distance Utility
 *
 * Used for transcript stitching deduplication.
 * Per TRD Section 5.3: Deduplicate overlap using Levenshtein distance.
 */

import { createLogger } from './logger';

const log = createLogger('Levenshtein');

/**
 * Calculate the Levenshtein distance between two strings
 *
 * The Levenshtein distance is the minimum number of single-character edits
 * (insertions, deletions, or substitutions) required to change one string
 * into the other.
 *
 * @param str1 - First string
 * @param str2 - Second string
 * @returns The edit distance between the two strings
 */
export function levenshteinDistance(str1: string, str2: string): number {
  const m = str1.length;
  const n = str2.length;

  // Create a 2D array to store distances
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array.from({ length: n + 1 }, () => 0)
  );

  // Initialize first column
  for (let i = 0; i <= m; i++) {
    dp[i][0] = i;
  }

  // Initialize first row
  for (let j = 0; j <= n; j++) {
    dp[0][j] = j;
  }

  // Fill in the rest of the matrix
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = Math.min(
          dp[i - 1][j - 1] + 1, // substitution
          dp[i][j - 1] + 1, // insertion
          dp[i - 1][j] + 1 // deletion
        );
      }
    }
  }

  return dp[m][n];
}

/**
 * Calculate similarity ratio between two strings (0-1)
 *
 * @param str1 - First string
 * @param str2 - Second string
 * @returns Similarity ratio where 1 means identical, 0 means completely different
 */
export function similarityRatio(str1: string, str2: string): number {
  if (str1 === str2) return 1;
  if (str1.length === 0 || str2.length === 0) return 0;

  const distance = levenshteinDistance(str1, str2);
  const maxLength = Math.max(str1.length, str2.length);

  return 1 - distance / maxLength;
}

/**
 * Find the best matching position for overlap detection
 *
 * Given two text segments with potential overlap, find where the end of the first
 * segment best matches the beginning of the second segment.
 *
 * @param text1 - First text segment
 * @param text2 - Second text segment
 * @param minOverlap - Minimum overlap length to consider
 * @param threshold - Similarity threshold (0-1) for considering a match
 * @returns Object with overlap start position and similarity score
 */
export function findOverlapPosition(
  text1: string,
  text2: string,
  minOverlap: number = 10,
  threshold: number = 0.8
): { position: number; similarity: number } | null {
  const words1 = text1.split(/\s+/);
  const words2 = text2.split(/\s+/);

  let bestMatch: { position: number; similarity: number } | null = null;
  let bestSimilarity = 0;

  // Check various overlap lengths
  for (let overlapLen = minOverlap; overlapLen <= Math.min(words1.length, words2.length); overlapLen++) {
    // Get the last 'overlapLen' words from text1
    const endOfText1 = words1.slice(-overlapLen).join(' ');
    // Get the first 'overlapLen' words from text2
    const startOfText2 = words2.slice(0, overlapLen).join(' ');

    const similarity = similarityRatio(endOfText1, startOfText2);

    if (similarity >= threshold && similarity > bestSimilarity) {
      bestSimilarity = similarity;
      bestMatch = {
        position: words1.length - overlapLen,
        similarity,
      };
    }
  }

  if (bestMatch) {
    log.debug(`Found overlap at position ${bestMatch.position} with similarity ${bestMatch.similarity.toFixed(2)}`);
  }

  return bestMatch;
}

/**
 * Deduplicate overlapping text between two transcript segments
 *
 * @param text1 - First text segment
 * @param text2 - Second text segment
 * @param threshold - Similarity threshold for overlap detection
 * @returns Combined text with deduplicated overlap
 */
export function deduplicateOverlap(
  text1: string,
  text2: string,
  threshold: number = 0.8
): string {
  const overlap = findOverlapPosition(text1, text2, 5, threshold);

  if (!overlap) {
    // No significant overlap found, just concatenate
    return `${text1} ${text2}`.trim();
  }

  const words1 = text1.split(/\s+/);

  // Take text1 up to the overlap position, then add text2
  const uniquePart1 = words1.slice(0, overlap.position).join(' ');

  return `${uniquePart1} ${text2}`.trim();
}

/**
 * Stitch multiple transcript chunks together
 *
 * @param chunks - Array of transcript text chunks
 * @param threshold - Similarity threshold for overlap detection
 * @returns Combined transcript with deduplicated overlaps
 */
export function stitchTranscripts(chunks: string[], threshold: number = 0.8): string {
  if (chunks.length === 0) return '';
  if (chunks.length === 1) return chunks[0] ?? '';

  let result = chunks[0] ?? '';

  for (let i = 1; i < chunks.length; i++) {
    const chunk = chunks[i];
    if (chunk) {
      result = deduplicateOverlap(result, chunk, threshold);
    }
  }

  log.debug(`Stitched ${chunks.length} chunks into ${result.length} character transcript`);

  return result;
}

/**
 * Find similar sentences within text for deduplication
 *
 * @param text - Input text
 * @param threshold - Similarity threshold
 * @returns Text with duplicate sentences removed
 */
export function removeDuplicateSentences(text: string, threshold: number = 0.9): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const unique: string[] = [];

  for (const sentence of sentences) {
    let isDuplicate = false;

    for (const existing of unique) {
      if (similarityRatio(sentence, existing) >= threshold) {
        isDuplicate = true;
        break;
      }
    }

    if (!isDuplicate && sentence.trim().length > 0) {
      unique.push(sentence.trim());
    }
  }

  return unique.join(' ');
}
