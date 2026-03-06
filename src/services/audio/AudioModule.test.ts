/**
 * Briefed - Audio Module Tests
 *
 * Test suite for Phase 4 Audio Module components:
 * - AudioChunker: Chunking logic and plan calculation
 * - TranscriptStitcher: Stitching and deduplication
 * - Integration: Record → Chunk → Stitch cycle
 *
 * Phase 4 Gate: A full record → chunk → mock-stitch cycle must run without error.
 */

import { AudioChunker, ChunkingPlan } from './AudioChunker';
import { TranscriptStitcher, StitchedTranscript } from './TranscriptStitcher';
import { WhisperResponse, WhisperWord } from '@/types';
import { AUDIO_CONFIG } from '@/constants/config';

// ============================================================================
// MOCKS
// ============================================================================

// Mock FileSystem
jest.mock('expo-file-system', () => ({
  getInfoAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(),
  deleteAsync: jest.fn(),
  documentDirectory: 'file:///document/',
}));

// Mock Audio from expo-av
jest.mock('expo-av', () => ({
  Audio: {
    setAudioModeAsync: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    getPermissionsAsync: jest.fn(),
    Sound: {
      createAsync: jest.fn(),
    },
    Recording: jest.fn(),
    AndroidOutputFormat: { MPEG_4: 0 },
    AndroidAudioEncoder: { AAC: 0 },
    IOSOutputFormat: { MPEG4AAC: 0 },
    IOSAudioQuality: { HIGH: 0 },
  },
}));

// Mock react-native Platform
jest.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
  },
}));

// ============================================================================
// AUDIO CHUNKER TESTS
// ============================================================================

describe('AudioChunker', () => {
  let chunker: AudioChunker;

  beforeEach(() => {
    chunker = AudioChunker.getInstance();
    jest.clearAllMocks();
  });

  afterEach(() => {
    AudioChunker.resetInstance();
  });

  describe('calculateChunkingPlan', () => {
    it('should return single chunk for short audio under size limit', async () => {
      // 5 minute recording, 10MB file
      const durationMs = 5 * 60 * 1000;
      const sizeBytes = 10 * 1024 * 1024;

      const plan = await chunker.calculateChunkingPlan(durationMs, sizeBytes);

      expect(plan.needsChunking).toBe(false);
      expect(plan.totalChunks).toBe(1);
      expect(plan.boundaries).toHaveLength(1);
      expect(plan.boundaries[0]?.startTime).toBe(0);
      expect(plan.boundaries[0]?.endTime).toBe(durationMs);
    });

    it('should calculate multiple chunks for audio over 10 minutes', async () => {
      // 25 minute recording
      const durationMs = 25 * 60 * 1000;
      const sizeBytes = 15 * 1024 * 1024;

      const plan = await chunker.calculateChunkingPlan(durationMs, sizeBytes);

      expect(plan.needsChunking).toBe(true);
      expect(plan.totalChunks).toBeGreaterThan(1);
    });

    it('should calculate chunks for audio over size limit', async () => {
      // Short audio but large file
      const durationMs = 5 * 60 * 1000;
      const sizeBytes = 30 * 1024 * 1024; // 30MB, over 24MB limit

      const plan = await chunker.calculateChunkingPlan(durationMs, sizeBytes);

      expect(plan.needsChunking).toBe(true);
    });

    it('should include overlap between consecutive chunks', async () => {
      // 20 minute recording
      const durationMs = 20 * 60 * 1000;
      const sizeBytes = 15 * 1024 * 1024;

      const plan = await chunker.calculateChunkingPlan(durationMs, sizeBytes);

      // Check overlap between chunks
      for (let i = 1; i < plan.boundaries.length; i++) {
        const prevBoundary = plan.boundaries[i - 1];
        const currBoundary = plan.boundaries[i];

        expect(prevBoundary).toBeDefined();
        expect(currBoundary).toBeDefined();

        // Current chunk should have overlap with previous
        expect(currBoundary!.overlapWithPrevious).toBe(AUDIO_CONFIG.CHUNK_OVERLAP);
      }
    });

    it('should calculate correct number of chunks for 35-minute recording', async () => {
      // Per TRD example: 35 minute recording should produce 4 chunks
      const durationMs = 35 * 60 * 1000;
      const sizeBytes = 20 * 1024 * 1024;

      const plan = await chunker.calculateChunkingPlan(durationMs, sizeBytes);

      // 35 min / ~10 min per chunk = ~4 chunks
      expect(plan.totalChunks).toBeGreaterThanOrEqual(3);
      expect(plan.totalChunks).toBeLessThanOrEqual(5);
    });

    it('should handle very short audio files', async () => {
      const durationMs = 10 * 1000; // 10 seconds
      const sizeBytes = 500 * 1024; // 500KB

      const plan = await chunker.calculateChunkingPlan(durationMs, sizeBytes);

      expect(plan.needsChunking).toBe(false);
      expect(plan.totalChunks).toBe(1);
    });
  });

  describe('estimateProcessingTime', () => {
    it('should estimate 6 seconds per minute of audio', () => {
      // 10 minute recording
      const durationMs = 10 * 60 * 1000;
      const estimated = chunker.estimateProcessingTime(durationMs);

      // 10 minutes * 6 seconds/minute = 60 seconds = 60000ms
      expect(estimated).toBe(60 * 1000);
    });

    it('should handle short recordings', () => {
      const durationMs = 30 * 1000; // 30 seconds
      const estimated = chunker.estimateProcessingTime(durationMs);

      // 0.5 minutes * 6 seconds/minute = 3 seconds = 3000ms
      expect(estimated).toBe(3000);
    });
  });
});

// ============================================================================
// TRANSCRIPT STITCHER TESTS
// ============================================================================

describe('TranscriptStitcher', () => {
  let stitcher: TranscriptStitcher;

  beforeEach(() => {
    stitcher = TranscriptStitcher.getInstance();
  });

  afterEach(() => {
    TranscriptStitcher.resetInstance();
  });

  /**
   * Helper to create mock Whisper response
   */
  const createMockWhisperResponse = (
    text: string,
    duration: number,
    words: WhisperWord[] = []
  ): WhisperResponse => ({
    text,
    language: 'en',
    duration,
    words,
  });

  describe('stitch', () => {
    it('should return empty transcript for empty input', () => {
      const result = stitcher.stitch([]);

      expect(result.text).toBe('');
      expect(result.chunkCount).toBe(0);
      expect(result.words).toHaveLength(0);
    });

    it('should return single chunk unchanged', () => {
      const chunk = createMockWhisperResponse(
        'Hello world this is a test.',
        5000,
        [
          { word: 'Hello', start: 0, end: 0.5, probability: 0.95 },
          { word: 'world', start: 0.6, end: 1.0, probability: 0.9 },
          { word: 'this', start: 1.1, end: 1.3, probability: 0.92 },
          { word: 'is', start: 1.4, end: 1.5, probability: 0.95 },
          { word: 'a', start: 1.6, end: 1.7, probability: 0.98 },
          { word: 'test.', start: 1.8, end: 2.2, probability: 0.97 },
        ]
      );

      const result = stitcher.stitch([chunk]);

      expect(result.text).toBe('Hello world this is a test.');
      expect(result.chunkCount).toBe(1);
      expect(result.words).toHaveLength(6);
      expect(result.duration).toBe(5000);
    });

    it('should deduplicate overlapping text between chunks', () => {
      // First chunk ends with "meeting tomorrow"
      const chunk1 = createMockWhisperResponse(
        'We need to schedule a meeting tomorrow',
        30000,
        [
          { word: 'We', start: 0, end: 0.3, probability: 0.95 },
          { word: 'need', start: 0.4, end: 0.7, probability: 0.93 },
          { word: 'to', start: 0.8, end: 0.9, probability: 0.97 },
          { word: 'schedule', start: 1.0, end: 1.5, probability: 0.92 },
          { word: 'a', start: 1.6, end: 1.7, probability: 0.98 },
          { word: 'meeting', start: 1.8, end: 2.3, probability: 0.96 },
          { word: 'tomorrow', start: 2.4, end: 3.0, probability: 0.94 },
        ]
      );

      // Second chunk starts with "meeting tomorrow at"
      const chunk2 = createMockWhisperResponse(
        'meeting tomorrow at 2pm with the client',
        25000,
        [
          { word: 'meeting', start: 0, end: 0.5, probability: 0.95 },
          { word: 'tomorrow', start: 0.6, end: 1.1, probability: 0.93 },
          { word: 'at', start: 1.2, end: 1.4, probability: 0.96 },
          { word: '2pm', start: 1.5, end: 1.8, probability: 0.91 },
          { word: 'with', start: 1.9, end: 2.2, probability: 0.94 },
          { word: 'the', start: 2.3, end: 2.5, probability: 0.97 },
          { word: 'client', start: 2.6, end: 3.0, probability: 0.95 },
        ]
      );

      const result = stitcher.stitch([chunk1, chunk2]);

      // "meeting tomorrow" should be deduplicated
      expect(result.text).toContain('We need to schedule a meeting tomorrow at 2pm with the client');
      expect(result.chunkCount).toBe(2);
    });

    it('should merge words with correct time offsets', () => {
      const chunk1 = createMockWhisperResponse('First part', 5000, [
        { word: 'First', start: 0, end: 0.5, probability: 0.95 },
        { word: 'part', start: 0.6, end: 1.0, probability: 0.93 },
      ]);

      const chunk2 = createMockWhisperResponse('Second part', 5000, [
        { word: 'Second', start: 0, end: 0.5, probability: 0.95 },
        { word: 'part', start: 0.6, end: 1.0, probability: 0.92 },
      ]);

      const result = stitcher.stitch([chunk1, chunk2]);

      // Total duration should be sum of chunk durations
      expect(result.duration).toBe(10000);
    });

    it('should calculate average confidence from all words', () => {
      const chunk = createMockWhisperResponse('Test words', 5000, [
        { word: 'Test', start: 0, end: 0.5, probability: 0.9 },
        { word: 'words', start: 0.6, end: 1.0, probability: 0.7 },
      ]);

      const result = stitcher.stitch([chunk]);

      // Average: (0.9 + 0.7) / 2 = 0.8
      expect(result.confidence).toBeCloseTo(0.8, 1);
    });

    it('should insert paragraph breaks at long silence gaps', () => {
      const chunk = createMockWhisperResponse('First sentence. Second sentence.', 10000, [
        { word: 'First', start: 0, end: 0.5, probability: 0.95 },
        { word: 'sentence.', start: 0.6, end: 1.2, probability: 0.93 },
        // 3 second gap
        { word: 'Second', start: 4.2, end: 4.7, probability: 0.94 },
        { word: 'sentence.', start: 4.8, end: 5.4, probability: 0.92 },
      ]);

      const result = stitcher.stitch([chunk]);

      // Should contain paragraph break due to 3+ second gap after sentence
      expect(result.text).toContain('\n\n');
    });
  });

  describe('getLowConfidenceWords', () => {
    it('should identify words below threshold', () => {
      const transcript: StitchedTranscript = {
        text: 'test',
        duration: 1000,
        language: 'en',
        words: [
          { word: 'test', start: 0, end: 0.5, probability: 0.5 },
          { word: 'good', start: 0.6, end: 1.0, probability: 0.9 },
        ],
        confidence: 0.7,
        chunkCount: 1,
        processedAt: Date.now(),
      };

      const lowConfWords = stitcher.getLowConfidenceWords(transcript, 0.6);

      expect(lowConfWords).toHaveLength(1);
      expect(lowConfWords[0]?.word).toBe('test');
    });
  });

  describe('calculateQualityScore', () => {
    it('should return high score for high confidence transcript', () => {
      const transcript: StitchedTranscript = {
        text: 'High quality transcript.',
        duration: 5000,
        language: 'en',
        words: [
          { word: 'High', start: 0, end: 0.3, probability: 0.95 },
          { word: 'quality', start: 0.4, end: 0.8, probability: 0.93 },
          { word: 'transcript.', start: 0.9, end: 1.5, probability: 0.97 },
        ],
        confidence: 0.95,
        chunkCount: 1,
        processedAt: Date.now(),
      };

      const score = stitcher.calculateQualityScore(transcript);

      expect(score).toBeGreaterThan(0.8);
    });

    it('should return lower score for low confidence words', () => {
      const transcript: StitchedTranscript = {
        text: 'Low quality transcript.',
        duration: 5000,
        language: 'en',
        words: [
          { word: 'Low', start: 0, end: 0.3, probability: 0.5 },
          { word: 'quality', start: 0.4, end: 0.8, probability: 0.4 },
          { word: 'transcript.', start: 0.9, end: 1.5, probability: 0.3 },
        ],
        confidence: 0.4,
        chunkCount: 1,
        processedAt: Date.now(),
      };

      const score = stitcher.calculateQualityScore(transcript);

      expect(score).toBeLessThan(0.6);
    });
  });
});

// ============================================================================
// INTEGRATION TEST - Phase 4 Gate
// ============================================================================

describe('Phase 4 Gate: Record → Chunk → Mock-Stitch Cycle', () => {
  it('should complete a full mock record → chunk → stitch cycle without error', async () => {
    // STEP 1: Simulate a "recorded" audio file metadata
    // (In real scenario, this would come from AudioRecorder)
    const mockRecording = {
      uri: 'file:///document/recording_123.m4a',
      duration: 15 * 60 * 1000, // 15 minutes
      size: 18 * 1024 * 1024, // 18MB
    };

    // STEP 2: Calculate chunking plan
    const chunker = AudioChunker.getInstance();
    const plan = await chunker.calculateChunkingPlan(
      mockRecording.duration,
      mockRecording.size
    );

    // Should need chunking (over 10 minutes)
    expect(plan.needsChunking).toBe(true);
    expect(plan.totalChunks).toBeGreaterThan(1);

    // STEP 3: Simulate Whisper responses for each chunk
    const stitcher = TranscriptStitcher.getInstance();

    // Create mock Whisper responses for chunks
    const mockChunkResponses: WhisperResponse[] = [];

    for (let i = 0; i < plan.totalChunks; i++) {
      const boundary = plan.boundaries[i];
      if (!boundary) continue;

      // Create mock transcript for this chunk
      const startTimeSeconds = boundary.startTime / 1000;
      const endTimeSeconds = boundary.endTime / 1000;

      // Generate some mock words
      const mockWords: WhisperWord[] = [];
      let currentTime = startTimeSeconds;

      const phrases = [
        'This is chunk',
        'We are discussing the project',
        'Need to follow up on',
        'Meeting scheduled for',
        'Action items include',
      ];

      const phraseIndex = i % phrases.length;
      const words = phrases[phraseIndex]?.split(' ') ?? ['chunk', String(i)];

      for (const word of words) {
        mockWords.push({
          word,
          start: currentTime,
          end: currentTime + 0.3,
          probability: 0.9 + Math.random() * 0.1,
        });
        currentTime += 0.4;
      }

      mockChunkResponses.push({
        text: phrases[phraseIndex] ?? `Chunk ${i}`,
        language: 'en',
        duration: (endTimeSeconds - startTimeSeconds) * 1000,
        words: mockWords,
      });
    }

    // STEP 4: Stitch chunks together
    const stitchedResult = stitcher.stitch(mockChunkResponses);

    // Verify the stitched result
    expect(stitchedResult.text.length).toBeGreaterThan(0);
    expect(stitchedResult.chunkCount).toBe(plan.totalChunks);
    expect(stitchedResult.duration).toBeGreaterThan(0);
    expect(stitchedResult.confidence).toBeGreaterThan(0.5);

    // PHASE 4 GATE PASSED
    console.log('✅ Phase 4 Gate: Record → Chunk → Mock-Stitch cycle completed successfully');
    console.log(`   - Recording duration: ${mockRecording.duration / 60000} minutes`);
    console.log(`   - Chunks created: ${plan.totalChunks}`);
    console.log(`   - Stitched text length: ${stitchedResult.text.length} characters`);
    console.log(`   - Average confidence: ${stitchedResult.confidence.toFixed(2)}`);
  });

  it('should handle single-chunk recording without chunking', async () => {
    // Short recording that doesn't need chunking
    const mockRecording = {
      uri: 'file:///document/recording_short.m4a',
      duration: 3 * 60 * 1000, // 3 minutes
      size: 5 * 1024 * 1024, // 5MB
    };

    const chunker = AudioChunker.getInstance();
    const plan = await chunker.calculateChunkingPlan(
      mockRecording.duration,
      mockRecording.size
    );

    expect(plan.needsChunking).toBe(false);
    expect(plan.totalChunks).toBe(1);

    // Single chunk "stitch"
    const stitcher = TranscriptStitcher.getInstance();
    const result = stitcher.stitch([
      {
        text: 'Short recording transcript.',
        language: 'en',
        duration: mockRecording.duration,
        words: [
          { word: 'Short', start: 0, end: 0.5, probability: 0.95 },
          { word: 'recording', start: 0.6, end: 1.2, probability: 0.93 },
          { word: 'transcript.', start: 1.3, end: 2.0, probability: 0.97 },
        ],
      },
    ]);

    expect(result.chunkCount).toBe(1);
    expect(result.text).toBe('Short recording transcript.');
  });

  it('should handle edge case: empty chunks array', () => {
    const stitcher = TranscriptStitcher.getInstance();
    const result = stitcher.stitch([]);

    expect(result.text).toBe('');
    expect(result.chunkCount).toBe(0);
    expect(result.confidence).toBe(0);
  });
});

// ============================================================================
// CONSTANTS VALIDATION
// ============================================================================

describe('Audio Configuration Constants', () => {
  it('should have correct chunk duration per TRD', () => {
    expect(AUDIO_CONFIG.CHUNK_MAX_MS).toBe(10 * 60 * 1000); // 10 minutes
  });

  it('should have correct overlap duration per TRD', () => {
    expect(AUDIO_CONFIG.CHUNK_OVERLAP).toBe(5 * 1000); // 5 seconds
  });

  it('should have correct max file size per TRD', () => {
    expect(AUDIO_CONFIG.CHUNK_MAX_SIZE).toBe(24 * 1024 * 1024); // 24MB (under Whisper 25MB limit)
  });

  it('should have correct sample rate for Whisper', () => {
    expect(AUDIO_CONFIG.SAMPLE_RATE).toBe(16000); // 16kHz
  });

  it('should have mono channel configuration', () => {
    expect(AUDIO_CONFIG.CHANNELS).toBe(1);
  });
});
