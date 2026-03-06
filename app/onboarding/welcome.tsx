/**
 * Briefed - Welcome Screen (Onboarding Step 1)
 *
 * Welcome screen for first-time users.
 * Per TRD Section 8.2
 */

import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { createLogger } from '@/utils/logger';
import { BRAND } from '@/constants/config';

const log = createLogger('WelcomeScreen');

/**
 * Welcome Screen Component
 */
export default function WelcomeScreen() {
  const router = useRouter();

  const handleGetStarted = () => {
    log.info('Get started pressed');
    router.push('/onboarding/permissions');
  };

  const handleSkip = () => {
    log.info('Onboarding skipped');
    // Mark onboarding as skipped
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView className="flex-1 bg-brand-500">
      <View className="flex-1 items-center justify-center px-8">
        {/* Logo */}
        <View className="w-32 h-32 rounded-3xl bg-white items-center justify-center mb-8">
          <Text className="text-6xl text-brand-500 font-bold">B</Text>
        </View>

        {/* App Name */}
        <Text className="text-4xl font-bold text-white mb-4">{BRAND.APP_NAME}</Text>

        {/* Tagline */}
        <Text className="text-xl text-white/90 text-center mb-8">
          {BRAND.TAGLINE}
        </Text>

        {/* Features */}
        <View className="mb-12">
          {[
            { icon: '🎤', text: 'Record voice notes' },
            { icon: '📝', text: 'Paste meeting notes' },
            { icon: '🤖', text: 'AI extracts tasks' },
            { icon: '📋', text: 'Organized task board' },
          ].map((feature, index) => (
            <View
              key={index}
              className="flex-row items-center mb-4"
            >
              <Text className="text-2xl mr-4">{feature.icon}</Text>
              <Text className="text-white text-lg">{feature.text}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Actions */}
      <View className="px-8 pb-8">
        <Pressable
          onPress={handleGetStarted}
          className="bg-white py-4 rounded-xl items-center mb-3"
        >
          <Text className="text-brand-500 font-bold text-lg">Get Started</Text>
        </Pressable>
        <Pressable
          onPress={handleSkip}
          className="py-3 items-center"
        >
          <Text className="text-white/80">Skip for now</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
