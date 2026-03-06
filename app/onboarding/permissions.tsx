/**
 * Briefed - Permissions Screen (Onboarding Step 2)
 *
 * Request microphone and notification permissions.
 * Per TRD Section 8.2
 */

import { View, Text, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useState, useCallback } from 'react';
import { createLogger } from '@/utils/logger';

const log = createLogger('PermissionsScreen');

/**
 * Permissions Screen Component
 */
export default function PermissionsScreen() {
  const router = useRouter();
  const [micGranted, setMicGranted] = useState(false);
  const [notificationGranted, setNotificationGranted] = useState(false);

  const requestMicrophone = useCallback(async () => {
    log.info('Requesting microphone permission');
    // Permission request will be implemented with expo-av in Phase 4
    // For now, simulate permission grant
    setMicGranted(true);
    log.info('Microphone permission granted');
  }, []);

  const requestNotifications = useCallback(async () => {
    log.info('Requesting notification permission');
    // Notification permission will be implemented in Phase 9
    setNotificationGranted(true);
    log.info('Notification permission granted');
  }, []);

  const handleContinue = useCallback(() => {
    if (!micGranted) {
      Alert.alert(
        'Microphone Required',
        'Microphone access is needed for voice recording. You can enable it later in Settings.',
        [
          { text: 'Go Back', style: 'cancel' },
          {
            text: 'Continue Anyway',
            onPress: () => router.push('/onboarding/add-key'),
          },
        ]
      );
      return;
    }
    router.push('/onboarding/add-key');
  }, [micGranted, router]);

  const handleSkip = useCallback(() => {
    router.push('/onboarding/add-key');
  }, [router]);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-1 px-8 py-12">
        {/* Header */}
        <Text className="text-3xl font-bold text-gray-900 mb-2">
          Permissions
        </Text>
        <Text className="text-gray-500 mb-8">
          Briefed needs a few permissions to work properly.
        </Text>

        {/* Microphone Permission */}
        <View className="bg-gray-50 rounded-2xl p-6 mb-4">
          <View className="flex-row items-center mb-3">
            <View className="w-12 h-12 rounded-full bg-brand-500 items-center justify-center mr-4">
              <Text className="text-2xl">🎤</Text>
            </View>
            <View className="flex-1">
              <Text className="font-semibold text-gray-900">Microphone</Text>
              <Text className="text-sm text-gray-500">Required for voice recording</Text>
            </View>
            {micGranted && (
              <View className="w-8 h-8 rounded-full bg-green-500 items-center justify-center">
                <Text className="text-white">✓</Text>
              </View>
            )}
          </View>
          <Text className="text-gray-600 text-sm mb-4">
            Record your meeting notes, voice memos, and verbal task assignments.
          </Text>
          {!micGranted && (
            <Pressable
              onPress={requestMicrophone}
              className="bg-brand-500 py-3 rounded-xl items-center"
            >
              <Text className="text-white font-medium">Allow Microphone</Text>
            </Pressable>
          )}
        </View>

        {/* Notifications Permission */}
        <View className="bg-gray-50 rounded-2xl p-6 mb-4">
          <View className="flex-row items-center mb-3">
            <View className="w-12 h-12 rounded-full bg-gray-200 items-center justify-center mr-4">
              <Text className="text-2xl">🔔</Text>
            </View>
            <View className="flex-1">
              <Text className="font-semibold text-gray-900">Notifications</Text>
              <Text className="text-sm text-gray-500">Optional but recommended</Text>
            </View>
            {notificationGranted && (
              <View className="w-8 h-8 rounded-full bg-green-500 items-center justify-center">
                <Text className="text-white">✓</Text>
              </View>
            )}
          </View>
          <Text className="text-gray-600 text-sm mb-4">
            Get reminded about tasks and notified when offline jobs complete.
          </Text>
          {!notificationGranted && (
            <Pressable
              onPress={requestNotifications}
              className="bg-gray-200 py-3 rounded-xl items-center"
            >
              <Text className="text-gray-700 font-medium">Allow Notifications</Text>
            </Pressable>
          )}
        </View>

        {/* Privacy Note */}
        <View className="mt-4 px-2">
          <Text className="text-xs text-gray-400 text-center">
            Your recordings are processed securely and never stored on our servers.
            Transcripts and tasks stay on your device.
          </Text>
        </View>
      </View>

      {/* Actions */}
      <View className="px-8 pb-8">
        <Pressable
          onPress={handleContinue}
          className={`py-4 rounded-xl items-center mb-3 ${
            micGranted ? 'bg-brand-500' : 'bg-gray-300'
          }`}
        >
          <Text className="text-white font-bold text-lg">Continue</Text>
        </Pressable>
        <Pressable
          onPress={handleSkip}
          className="py-3 items-center"
        >
          <Text className="text-gray-500">Skip for now</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
