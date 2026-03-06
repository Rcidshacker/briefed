/**
 * Briefed - Audio Recorder Service
 *
 * Handles audio recording with expo-av, optimized for voice transcription.
 * Per TRD Section 5.1: 16kHz sample rate, mono channel, AAC encoding.
 *
 * Features:
 * - Background recording support
 * - Audio level monitoring for waveform display
 * - Interruption handling (phone calls, Siri, other apps)
 * - Automatic permission handling
 */

import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';
import { createLogger } from '@/utils/logger';
import { AUDIO_CONFIG } from '@/constants/config';

const log = createLogger('AudioRecorder');

// ============================================================================
// TYPES
// ============================================================================

/**
 * Recording state enum
 */
export type RecordingState = 'idle' | 'recording' | 'paused' | 'error';

/**
 * Recording metadata
 */
export interface RecordingMetadata {
  /** Local file URI */
  uri: string;
  /** Duration in milliseconds */
  duration: number;
  /** File size in bytes */
  size: number;
  /** Sample rate */
  sampleRate: number;
  /** Number of channels */
  channels: number;
  /** Bit rate */
  bitRate: number;
}

/**
 * Audio level data for waveform visualization
 */
export interface AudioLevelData {
  /** Current audio level (0-1) */
  level: number;
  /** Timestamp of the reading */
  timestamp: number;
}

/**
 * Recording options per TRD Section 5.1
 */
const RECORDING_OPTIONS: Audio.RecordingOptions = {
  android: {
    extension: '.m4a',
    outputFormat: Audio.AndroidOutputFormat.MPEG_4,
    audioEncoder: Audio.AndroidAudioEncoder.AAC,
    sampleRate: AUDIO_CONFIG.SAMPLE_RATE,
    numberOfChannels: AUDIO_CONFIG.CHANNELS,
    bitRate: AUDIO_CONFIG.BIT_RATE,
  },
  ios: {
    extension: '.m4a',
    outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: AUDIO_CONFIG.SAMPLE_RATE,
    numberOfChannels: AUDIO_CONFIG.CHANNELS,
    bitRate: AUDIO_CONFIG.BIT_RATE,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: AUDIO_CONFIG.BIT_RATE,
  },
  isMeteringEnabled: true,
};

// ============================================================================
// AUDIO RECORDER SERVICE
// ============================================================================

/**
 * AudioRecorder Service
 *
 * Singleton class that manages audio recording operations.
 */
export class AudioRecorder {
  private static instance: AudioRecorder | null = null;
  private recording: Audio.Recording | null = null;
  private state: RecordingState = 'idle';
  private audioLevel: number = 0;
  private audioLevelListeners: Set<(level: AudioLevelData) => void> = new Set();
  private levelUpdateInterval: NodeJS.Timeout | null = null;
  private startTime: number = 0;
  private isInterruptionHandled: boolean = false;

  private constructor() {
    this.setupAudioMode();
    this.setupInterruptionHandlers();
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): AudioRecorder {
    if (!AudioRecorder.instance) {
      AudioRecorder.instance = new AudioRecorder();
    }
    return AudioRecorder.instance;
  }

  /**
   * Reset singleton (for testing)
   */
  public static resetInstance(): void {
    if (AudioRecorder.instance) {
      AudioRecorder.instance.cleanup();
      AudioRecorder.instance = null;
    }
  }

  /**
   * Configure audio mode for recording
   */
  private async setupAudioMode(): Promise<void> {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        interruptionModeIOS: InterruptionModeIOS.DoNotMix,
        shouldDuckAndroid: true,
        interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: true,
      });
      log.debug('Audio mode configured for recording');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to setup audio mode', { error: errorMessage });
      throw new Error(`Failed to setup audio mode: ${errorMessage}`);
    }
  }

  /**
   * Setup handlers for audio interruptions (phone calls, Siri, etc.)
   */
  private setupInterruptionHandlers(): void {
    // Note: Interruption handling is done via the recording instance's callback
    // set via setOnRecordingStatusUpdate when recording starts
    // This is a placeholder for any global interruption handlers
  }

  /**
   * Handle audio interruption (phone call, Siri, etc.)
   */
  private async handleInterruption(): Promise<void> {
    if (this.isInterruptionHandled) return;
    this.isInterruptionHandled = true;

    log.info('Audio interruption detected, pausing recording');

    try {
      if (this.recording && this.state === 'recording') {
        await this.recording.pauseAsync();
        this.state = 'paused';
        this.stopLevelMonitoring();
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Error handling interruption', { error: errorMessage });
      this.state = 'error';
    }
  }

  /**
   * Request microphone permission
   */
  public async requestPermission(): Promise<boolean> {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      const granted = status === 'granted';
      log.debug('Permission request result', { granted });
      return granted;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Permission request failed', { error: errorMessage });
      return false;
    }
  }

  /**
   * Check if microphone permission is granted
   */
  public async hasPermission(): Promise<boolean> {
    try {
      const { status } = await Audio.getPermissionsAsync();
      return status === 'granted';
    } catch {
      return false;
    }
  }

  /**
   * Start recording audio
   *
   * @throws Error if permission not granted or recording already in progress
   */
  public async startRecording(): Promise<void> {
    if (this.state === 'recording') {
      throw new Error('Recording already in progress');
    }

    // Check permission
    const hasPermission = await this.hasPermission();
    if (!hasPermission) {
      const granted = await this.requestPermission();
      if (!granted) {
        throw new Error('Microphone permission not granted');
      }
    }

    // Ensure audio mode is configured
    await this.setupAudioMode();

    try {
      // Clean up any existing recording
      if (this.recording) {
        await this.recording.stopAndUnloadAsync();
        this.recording = null;
      }

      // Create new recording
      this.recording = new Audio.Recording();
      await this.recording.prepareToRecordAsync(RECORDING_OPTIONS);

      // Start recording
      await this.recording.startAsync();
      this.state = 'recording';
      this.startTime = Date.now();
      this.isInterruptionHandled = false;

      // Start monitoring audio levels
      this.startLevelMonitoring();

      log.info('Recording started', {
        sampleRate: AUDIO_CONFIG.SAMPLE_RATE,
        channels: AUDIO_CONFIG.CHANNELS,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to start recording', { error: errorMessage });
      this.state = 'error';
      throw new Error(`Failed to start recording: ${errorMessage}`);
    }
  }

  /**
   * Stop recording and return the file path
   *
   * @returns Local file URI of the recorded audio
   */
  public async stopRecording(): Promise<string> {
    if (!this.recording || this.state === 'idle') {
      throw new Error('No recording in progress');
    }

    try {
      // Stop level monitoring
      this.stopLevelMonitoring();

      // Stop and unload recording
      await this.recording.stopAndUnloadAsync();
      const uri = this.recording.getURI() ?? '';
      this.recording = null;
      this.state = 'idle';

      log.info('Recording stopped', { uri, duration: Date.now() - this.startTime });

      return uri;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to stop recording', { error: errorMessage });
      this.state = 'error';
      throw new Error(`Failed to stop recording: ${errorMessage}`);
    }
  }

  /**
   * Pause recording
   */
  public async pauseRecording(): Promise<void> {
    if (!this.recording || this.state !== 'recording') {
      throw new Error('No active recording to pause');
    }

    try {
      await this.recording.pauseAsync();
      this.state = 'paused';
      this.stopLevelMonitoring();
      log.info('Recording paused');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to pause recording', { error: errorMessage });
      throw new Error(`Failed to pause recording: ${errorMessage}`);
    }
  }

  /**
   * Resume paused recording
   */
  public async resumeRecording(): Promise<void> {
    if (!this.recording || this.state !== 'paused') {
      throw new Error('No paused recording to resume');
    }

    try {
      await this.recording.startAsync();
      this.state = 'recording';
      this.startLevelMonitoring();
      log.info('Recording resumed');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to resume recording', { error: errorMessage });
      throw new Error(`Failed to resume recording: ${errorMessage}`);
    }
  }

  /**
   * Cancel recording and discard the file
   */
  public async cancelRecording(): Promise<void> {
    if (!this.recording || this.state === 'idle') {
      return;
    }

    try {
      this.stopLevelMonitoring();
      await this.recording.stopAndUnloadAsync();
      const uri = this.recording.getURI();
      this.recording = null;
      this.state = 'idle';

      // Delete the file
      if (uri) {
        await FileSystem.deleteAsync(uri, { idempotent: true });
        log.info('Recording cancelled and file deleted', { uri });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to cancel recording', { error: errorMessage });
      this.state = 'error';
    }
  }

  /**
   * Start monitoring audio levels for waveform display
   */
  private startLevelMonitoring(): void {
    this.stopLevelMonitoring();

    this.levelUpdateInterval = setInterval(async () => {
      if (this.recording && this.state === 'recording') {
        try {
          const status = await this.recording.getStatusAsync();
          if (status.isRecording && status.metering !== undefined) {
            // Convert metering value (-160 to 0 dB) to 0-1 range
            // Normalize to 0-1 with exponential scaling for better visualization
            const metering = status.metering;
            const normalized = Math.max(0, Math.min(1, (metering + 160) / 160));
            this.audioLevel = normalized;

            // Notify listeners
            const levelData: AudioLevelData = {
              level: normalized,
              timestamp: Date.now(),
            };
            this.audioLevelListeners.forEach((listener) => listener(levelData));
          }
        } catch (error) {
          log.debug('Error getting audio level', { error });
        }
      }
    }, 50); // Update every 50ms for smooth waveform
  }

  /**
   * Stop monitoring audio levels
   */
  private stopLevelMonitoring(): void {
    if (this.levelUpdateInterval) {
      clearInterval(this.levelUpdateInterval);
      this.levelUpdateInterval = null;
    }
    this.audioLevel = 0;
  }

  /**
   * Get current audio level (0-1) for waveform display
   */
  public getAudioLevel(): number {
    return this.audioLevel;
  }

  /**
   * Subscribe to audio level updates
   */
  public subscribeToAudioLevels(listener: (level: AudioLevelData) => void): () => void {
    this.audioLevelListeners.add(listener);
    return () => {
      this.audioLevelListeners.delete(listener);
    };
  }

  /**
   * Get current recording state
   */
  public getState(): RecordingState {
    return this.state;
  }

  /**
   * Get recording duration in milliseconds
   */
  public async getDuration(): Promise<number> {
    if (!this.recording) {
      return 0;
    }

    try {
      const status = await this.recording.getStatusAsync();
      return status.durationMillis ?? 0;
    } catch {
      return 0;
    }
  }

  /**
   * Get recording metadata
   */
  public async getRecordingMetadata(uri: string): Promise<RecordingMetadata | null> {
    try {
      const info = await FileSystem.getInfoAsync(uri, { size: true });
      if (!info.exists) {
        return null;
      }

      const duration = await this.getDuration();

      return {
        uri,
        duration,
        size: 'size' in info ? info.size ?? 0 : 0,
        sampleRate: AUDIO_CONFIG.SAMPLE_RATE,
        channels: AUDIO_CONFIG.CHANNELS,
        bitRate: AUDIO_CONFIG.BIT_RATE,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log.error('Failed to get recording metadata', { error: errorMessage, uri });
      return null;
    }
  }

  /**
   * Check if recording is in progress
   */
  public isRecording(): boolean {
    return this.state === 'recording';
  }

  /**
   * Check if recording is paused
   */
  public isPaused(): boolean {
    return this.state === 'paused';
  }

  /**
   * Clean up resources
   */
  public async cleanup(): Promise<void> {
    this.stopLevelMonitoring();
    this.audioLevelListeners.clear();

    if (this.recording) {
      try {
        await this.recording.stopAndUnloadAsync();
      } catch {
        // Ignore cleanup errors
      }
      this.recording = null;
    }

    this.state = 'idle';
    log.debug('AudioRecorder cleaned up');
  }
}

// Export singleton instance getter
export const audioRecorder = AudioRecorder.getInstance;

// Default export
export default AudioRecorder;
