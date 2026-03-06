/**
 * Briefed - Capture Screen
 *
 * Audio recording and text input for task capture.
 * Per TRD Section 8.2
 */

import { View, Text, Pressable, TextInput, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useCallback } from 'react';
import { createLogger } from '@/utils/logger';
import { AUDIO_CONFIG, UI_CONFIG } from '@/constants/config';

const log = createLogger('CaptureScreen');

/**
 * Recording state type
 */
type RecordingState = 'idle' | 'recording' | 'processing';

/**
 * Capture Screen Component
 */
export default function CaptureScreen() {
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [textInput, setTextInput] = useState('');
  const [recordingDuration, setRecordingDuration] = useState(0);

  const handleRecordPress = useCallback(() => {
    if (recordingState === 'idle') {
      log.info('Starting recording...');
      setRecordingState('recording');
      setRecordingDuration(0);
      // Start recording logic will be implemented in Phase 4
    } else if (recordingState === 'recording') {
      log.info('Stopping recording...');
      setRecordingState('processing');
      // Stop recording and process will be implemented in Phase 4
      setTimeout(() => {
        setRecordingState('idle');
      }, 2000);
    }
  }, [recordingState]);

  const handleSubmitText = useCallback(() => {
    if (textInput.trim().length === 0) {
      return;
    }
    log.info(`Submitting text input: ${textInput.slice(0, 50)}...`);
    // Process text will be implemented in Phase 6
    setTextInput('');
  }, [textInput]);

  const formatDuration = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['left', 'right']}>
      <View className="flex-1 px-4 py-6">
        {/* Header */}
        <View className="mb-6">
          <Text className="text-2xl font-bold text-gray-900">Capture</Text>
          <Text className="text-sm text-gray-500 mt-1">
            Record audio or paste notes to extract tasks
          </Text>
        </View>

        {/* Audio Recording Section */}
        <View className="bg-white rounded-2xl p-6 mb-4 border border-gray-200">
          <Text className="text-lg font-semibold text-gray-900 mb-4">
            Voice Recording
          </Text>

          {/* Record Button */}
          <View className="items-center">
            <Pressable
              onPress={handleRecordPress}
              disabled={recordingState === 'processing'}
              className={`w-20 h-20 rounded-full items-center justify-center ${
                recordingState === 'recording'
                  ? 'bg-red-500'
                  : recordingState === 'processing'
                    ? 'bg-gray-300'
                    : 'bg-brand-500'
              }`}
            >
              {recordingState === 'processing' ? (
                <ActivityIndicator size="large" color="#FFFFFF" />
              ) : (
                <Text className="text-3xl">
                  {recordingState === 'recording' ? '⏹' : '🎤'}
                </Text>
              )}
            </Pressable>

            {/* Recording Duration */}
            {recordingState === 'recording' && (
              <View className="mt-4 flex-row items-center">
                <View className="w-2 h-2 rounded-full bg-red-500 mr-2 recording-pulse" />
                <Text className="text-red-500 font-medium">
                  {formatDuration(recordingDuration)} / {formatDuration(AUDIO_CONFIG.CHUNK_MAX_MS)}
                </Text>
              </View>
            )}

            {/* Instructions */}
            {recordingState === 'idle' && (
              <Text className="text-gray-500 mt-4 text-center">
                Tap to start recording{'\n'}Max {AUDIO_CONFIG.CHUNK_MAX_MS / 60000} minutes
              </Text>
            )}
          </View>
        </View>

        {/* Text Input Section */}
        <View className="bg-white rounded-2xl p-6 border border-gray-200">
          <Text className="text-lg font-semibold text-gray-900 mb-4">
            Text Input
          </Text>

          <TextInput
            value={textInput}
            onChangeText={setTextInput}
            placeholder="Paste or type your meeting notes here..."
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={4}
            className="bg-gray-50 rounded-lg p-4 text-gray-900 min-h-[120px] text-base"
            textAlignVertical="top"
          />

          <Pressable
            onPress={handleSubmitText}
            disabled={textInput.trim().length === 0}
            className={`mt-4 py-3 rounded-lg items-center ${
              textInput.trim().length === 0 ? 'bg-gray-200' : 'bg-brand-500'
            }`}
          >
            <Text
              className={`font-semibold ${
                textInput.trim().length === 0 ? 'text-gray-400' : 'text-white'
              }`}
            >
              Extract Tasks
            </Text>
          </Pressable>
        </View>

        {/* Tips */}
        <View className="mt-4 px-2">
          <Text className="text-xs text-gray-400 text-center">
            Tip: Speak clearly and mention deadlines, assignees, and priorities for better extraction
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
