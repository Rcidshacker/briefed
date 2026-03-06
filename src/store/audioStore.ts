/**
 * Briefed - Audio Store
 *
 * Zustand store for managing audio recording state.
 * Handles recording status, duration, audio levels, and file management.
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { createLogger } from '@/utils/logger';
import { RecordingState, AudioLevelData, RecordingMetadata } from '@/services/audio/AudioRecorder';
import { AudioChunk, ChunkingResult } from '@/services/audio/AudioChunker';
import { StitchedTranscript } from '@/services/audio/TranscriptStitcher';

const log = createLogger('AudioStore');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Audio recording session
 */
export interface AudioSession {
  /** Session ID */
  id: string;
  /** Recording file URI */
  uri: string;
  /** Recording duration in milliseconds */
  duration: number;
  /** File size in bytes */
  size: number;
  /** When recording started */
  startedAt: number;
  /** When recording ended */
  endedAt: number | null;
  /** Chunking result if file was chunked */
  chunkingResult: ChunkingResult | null;
  /** Transcript result after processing */
  transcript: StitchedTranscript | null;
}

/**
 * Audio level history entry
 */
export interface AudioLevelEntry {
  level: number;
  timestamp: number;
}

/**
 * Audio store state
 */
export interface AudioState {
  // Recording state
  recordingState: RecordingState;
  currentSession: AudioSession | null;
  recordingDuration: number;
  audioLevel: number;
  audioLevelHistory: AudioLevelEntry[];

  // Permission state
  hasPermission: boolean | null;

  // Error state
  error: string | null;

  // Processing state
  isProcessing: boolean;
  processingProgress: number;
  processingMessage: string;
}

/**
 * Audio store actions
 */
export interface AudioActions {
  // Recording actions
  setRecordingState: (state: RecordingState) => void;
  startSession: (id: string) => void;
  updateSession: (updates: Partial<AudioSession>) => void;
  endSession: (uri: string, duration: number, size: number) => void;
  clearSession: () => void;

  // Duration and level tracking
  setRecordingDuration: (duration: number) => void;
  setAudioLevel: (level: number) => void;
  addAudioLevelEntry: (entry: AudioLevelEntry) => void;
  clearAudioLevelHistory: () => void;

  // Permission actions
  setHasPermission: (hasPermission: boolean) => void;

  // Processing actions
  setProcessing: (isProcessing: boolean, message?: string) => void;
  setProcessingProgress: (progress: number) => void;
  setChunkingResult: (result: ChunkingResult) => void;
  setTranscript: (transcript: StitchedTranscript) => void;

  // Error handling
  setError: (error: string | null) => void;
  clearError: () => void;

  // Reset
  reset: () => void;
}

/**
 * Initial state
 */
const initialState: AudioState = {
  recordingState: 'idle',
  currentSession: null,
  recordingDuration: 0,
  audioLevel: 0,
  audioLevelHistory: [],
  hasPermission: null,
  error: null,
  isProcessing: false,
  processingProgress: 0,
  processingMessage: '',
};

// ============================================================================
// AUDIO STORE
// ============================================================================

export const useAudioStore = create<AudioState & AudioActions>()(
  subscribeWithSelector((set, get) => ({
    ...initialState,

    // Recording state
    setRecordingState: (state) => {
      log.debug('Recording state changed', { from: get().recordingState, to: state });
      set({ recordingState: state, error: null });
    },

    startSession: (id) => {
      const session: AudioSession = {
        id,
        uri: '',
        duration: 0,
        size: 0,
        startedAt: Date.now(),
        endedAt: null,
        chunkingResult: null,
        transcript: null,
      };
      log.debug('Session started', { id });
      set({
        currentSession: session,
        recordingDuration: 0,
        audioLevelHistory: [],
        error: null,
      });
    },

    updateSession: (updates) => {
      const currentSession = get().currentSession;
      if (currentSession) {
        set({
          currentSession: { ...currentSession, ...updates },
        });
      }
    },

    endSession: (uri, duration, size) => {
      const currentSession = get().currentSession;
      if (currentSession) {
        const session: AudioSession = {
          ...currentSession,
          uri,
          duration,
          size,
          endedAt: Date.now(),
        };
        log.info('Session ended', { uri, duration, size });
        set({
          currentSession: session,
          recordingState: 'idle',
          recordingDuration: duration,
          audioLevel: 0,
        });
      }
    },

    clearSession: () => {
      log.debug('Session cleared');
      set({
        currentSession: null,
        recordingDuration: 0,
        audioLevel: 0,
        audioLevelHistory: [],
      });
    },

    // Duration and level tracking
    setRecordingDuration: (duration) => {
      set({ recordingDuration: duration });
    },

    setAudioLevel: (level) => {
      set({ audioLevel: level });
    },

    addAudioLevelEntry: (entry) => {
      const history = get().audioLevelHistory;
      // Keep last 100 entries for waveform display
      const newHistory = [...history, entry].slice(-100);
      set({ audioLevelHistory: newHistory });
    },

    clearAudioLevelHistory: () => {
      set({ audioLevelHistory: [] });
    },

    // Permission
    setHasPermission: (hasPermission) => {
      set({ hasPermission });
    },

    // Processing
    setProcessing: (isProcessing, message = '') => {
      set({
        isProcessing,
        processingMessage: message,
        processingProgress: isProcessing ? get().processingProgress : 0,
      });
    },

    setProcessingProgress: (progress) => {
      set({ processingProgress: Math.min(100, Math.max(0, progress)) });
    },

    setChunkingResult: (result) => {
      const currentSession = get().currentSession;
      if (currentSession) {
        set({
          currentSession: { ...currentSession, chunkingResult: result },
        });
      }
    },

    setTranscript: (transcript) => {
      const currentSession = get().currentSession;
      if (currentSession) {
        set({
          currentSession: { ...currentSession, transcript },
        });
      }
    },

    // Error handling
    setError: (error) => {
      log.error('Audio error', { error });
      set({ error, recordingState: 'error' });
    },

    clearError: () => {
      set({ error: null });
    },

    // Reset
    reset: () => {
      log.debug('Audio store reset');
      set(initialState);
    },
  }))
);

// ============================================================================
// SELECTORS
// ============================================================================

/**
 * Selector for checking if recording is active
 */
export const selectIsRecording = (state: AudioState): boolean =>
  state.recordingState === 'recording';

/**
 * Selector for checking if recording is paused
 */
export const selectIsPaused = (state: AudioState): boolean =>
  state.recordingState === 'paused';

/**
 * Selector for checking if any recording activity
 */
export const selectIsActive = (state: AudioState): boolean =>
  state.recordingState === 'recording' || state.recordingState === 'paused';

/**
 * Selector for formatted duration string
 */
export const selectFormattedDuration = (state: AudioState): string => {
  const duration = state.recordingDuration;
  const seconds = Math.floor((duration / 1000) % 60);
  const minutes = Math.floor((duration / (1000 * 60)) % 60);
  const hours = Math.floor(duration / (1000 * 60 * 60));

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

/**
 * Selector for audio level history for waveform
 */
export const selectWaveformData = (state: AudioState): number[] =>
  state.audioLevelHistory.map((entry) => entry.level);

/**
 * Selector for session summary
 */
export const selectSessionSummary = (
  state: AudioState
): {
  hasRecording: boolean;
  duration: number;
  hasTranscript: boolean;
  wordCount: number;
} => ({
  hasRecording: state.currentSession !== null && state.currentSession.uri !== '',
  duration: state.currentSession?.duration ?? 0,
  hasTranscript: state.currentSession?.transcript !== null,
  wordCount: state.currentSession?.transcript?.words.length ?? 0,
});

// ============================================================================
// HOOKS
// ============================================================================

/**
 * Hook for recording state
 */
export const useRecordingState = (): RecordingState =>
  useAudioStore((state) => state.recordingState);

/**
 * Hook for recording duration
 */
export const useRecordingDuration = (): number =>
  useAudioStore((state) => state.recordingDuration);

/**
 * Hook for audio level
 */
export const useAudioLevel = (): number =>
  useAudioStore((state) => state.audioLevel);

/**
 * Hook for waveform data
 */
export const useWaveformData = (): number[] =>
  useAudioStore(selectWaveformData);

/**
 * Hook for current session
 */
export const useCurrentSession = (): AudioSession | null =>
  useAudioStore((state) => state.currentSession);

/**
 * Hook for permission status
 */
export const useAudioPermission = (): boolean | null =>
  useAudioStore((state) => state.hasPermission);

/**
 * Hook for processing state
 */
export const useProcessingState = (): {
  isProcessing: boolean;
  progress: number;
  message: string;
} =>
  useAudioStore((state) => ({
    isProcessing: state.isProcessing,
    progress: state.processingProgress,
    message: state.processingMessage,
  }));

/**
 * Hook for audio error
 */
export const useAudioError = (): string | null =>
  useAudioStore((state) => state.error);

/**
 * Hook for all audio actions
 */
export const useAudioActions = (): AudioActions =>
  useAudioStore((state) => ({
    setRecordingState: state.setRecordingState,
    startSession: state.startSession,
    updateSession: state.updateSession,
    endSession: state.endSession,
    clearSession: state.clearSession,
    setRecordingDuration: state.setRecordingDuration,
    setAudioLevel: state.setAudioLevel,
    addAudioLevelEntry: state.addAudioLevelEntry,
    clearAudioLevelHistory: state.clearAudioLevelHistory,
    setHasPermission: state.setHasPermission,
    setProcessing: state.setProcessing,
    setProcessingProgress: state.setProcessingProgress,
    setChunkingResult: state.setChunkingResult,
    setTranscript: state.setTranscript,
    setError: state.setError,
    clearError: state.clearError,
    reset: state.reset,
  }));

export default useAudioStore;
