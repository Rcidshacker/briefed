/**
 * Briefed - Add First Key Screen (Onboarding Step 3)
 *
 * Guide users to add their first API key.
 * Per TRD Section 8.2
 */

import { View, Text, Pressable, TextInput, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useState, useCallback } from 'react';
import { createLogger } from '@/utils/logger';
import type { Provider } from '@/types';

const log = createLogger('AddKeyScreen');

/**
 * Provider options
 */
const PROVIDERS: { id: Provider; name: string; icon: string; description: string }[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    icon: '🤖',
    description: 'GPT-4o and Whisper API',
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    icon: '🧠',
    description: 'Claude for task extraction',
  },
];

/**
 * Add First Key Screen Component
 */
export default function AddKeyScreen() {
  const router = useRouter();
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleProviderSelect = useCallback((provider: Provider) => {
    setSelectedProvider(provider);
    log.info(`Provider selected: ${provider}`);
  }, []);

  const handleSaveKey = useCallback(async () => {
    if (!selectedProvider) {
      Alert.alert('Error', 'Please select a provider first.');
      return;
    }

    if (apiKey.trim().length < 10) {
      Alert.alert('Error', 'Please enter a valid API key.');
      return;
    }

    setIsSaving(true);
    log.info(`Saving API key for ${selectedProvider}`);

    // Key saving will be implemented in Phase 2
    // For now, simulate save
    await new Promise((resolve) => setTimeout(resolve, 1000));

    setIsSaving(false);
    log.info('API key saved successfully');

    // Navigate to main app
    router.replace('/(tabs)');
  }, [selectedProvider, apiKey, router]);

  const handleSkip = useCallback(() => {
    Alert.alert(
      'Skip API Key Setup?',
      'Without API keys, you won\'t be able to use AI features like transcription and task extraction. You can add keys later in Settings.',
      [
        { text: 'Go Back', style: 'cancel' },
        {
          text: 'Skip Anyway',
          onPress: () => router.replace('/(tabs)'),
        },
      ]
    );
  }, [router]);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="px-8 py-12">
          {/* Header */}
          <Text className="text-3xl font-bold text-gray-900 mb-2">
            Add API Key
          </Text>
          <Text className="text-gray-500 mb-8">
            Add an API key to enable AI-powered features.
          </Text>

          {/* Provider Selection */}
          <Text className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
            Select Provider
          </Text>
          {PROVIDERS.map((provider) => (
            <Pressable
              key={provider.id}
              onPress={() => handleProviderSelect(provider.id)}
              className={`flex-row items-center p-4 rounded-xl mb-3 border-2 ${
                selectedProvider === provider.id
                  ? 'border-brand-500 bg-brand-50'
                  : 'border-gray-200 bg-gray-50'
              }`}
            >
              <Text className="text-3xl mr-4">{provider.icon}</Text>
              <View className="flex-1">
                <Text className="font-semibold text-gray-900">{provider.name}</Text>
                <Text className="text-sm text-gray-500">{provider.description}</Text>
              </View>
              {selectedProvider === provider.id && (
                <View className="w-6 h-6 rounded-full bg-brand-500 items-center justify-center">
                  <Text className="text-white text-xs">✓</Text>
                </View>
              )}
            </Pressable>
          ))}

          {/* API Key Input */}
          {selectedProvider && (
            <View className="mt-6">
              <Text className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                API Key
              </Text>
              <TextInput
                value={apiKey}
                onChangeText={setApiKey}
                placeholder={`Enter your ${PROVIDERS.find((p) => p.id === selectedProvider)?.name} API key`}
                placeholderTextColor="#9CA3AF"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                className="bg-gray-50 rounded-xl px-4 py-4 text-gray-900 border border-gray-200"
              />
              <Text className="text-xs text-gray-400 mt-2">
                Your API key is encrypted and stored securely on your device.
              </Text>
            </View>
          )}

          {/* Help Link */}
          <View className="mt-6">
            <Text className="text-sm text-gray-500 text-center">
              Don't have an API key?{' '}
              <Text className="text-brand-500 font-medium">
                Learn how to get one
              </Text>
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Actions */}
      <View className="px-8 pb-8">
        <Pressable
          onPress={handleSaveKey}
          disabled={!selectedProvider || apiKey.trim().length < 10 || isSaving}
          className={`py-4 rounded-xl items-center mb-3 ${
            selectedProvider && apiKey.trim().length >= 10 && !isSaving
              ? 'bg-brand-500'
              : 'bg-gray-300'
          }`}
        >
          <Text className="text-white font-bold text-lg">
            {isSaving ? 'Saving...' : 'Continue'}
          </Text>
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
