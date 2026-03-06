/**
 * Briefed - About Screen
 *
 * App information, version, and licenses.
 * Per TRD Section 8.2
 *
 * Features:
 * - App info with logo
 * - Tech stack display
 * - AI providers display
 * - Links and resources
 * - Animations
 */

import React, { useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Linking,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  RotateInDownLeft,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import Constants from 'expo-constants';
import { BRAND } from '@/constants/config';
import { createLogger } from '@/utils/logger';

const log = createLogger('AboutScreen');

// ============================================================================
// CONSTANTS
// ============================================================================

const APP_VERSION = Constants.expoConfig?.version || '1.0.0';
const BUILD_NUMBER = '1';

const TECH_STACK = [
  { name: 'React Native', version: '0.73.x', icon: '⚛️' },
  { name: 'Expo SDK', version: '52', icon: '📱' },
  { name: 'TypeScript', version: '5.x', icon: '🔷' },
  { name: 'NativeWind', version: '4.x', icon: '🎨' },
  { name: 'WatermelonDB', version: '0.27.x', icon: '💧' },
  { name: 'Zustand', version: '4.x', icon: '🐻' },
];

const AI_PROVIDERS = [
  { name: 'OpenAI Whisper', purpose: 'Speech-to-text', icon: '🤖' },
  { name: 'Anthropic Claude', purpose: 'Task extraction', icon: '🧠' },
  { name: 'Deepgram', purpose: 'Fallback transcription', icon: '🎙️' },
  { name: 'Google Gemini', purpose: 'Fallback extraction', icon: '🔵' },
  { name: 'AssemblyAI', purpose: 'Fallback transcription', icon: '🔴' },
];

const LINKS = [
  { name: 'Documentation', url: 'https://expo.dev', icon: '📖' },
  { name: 'Source Code', url: 'https://github.com', icon: '💻' },
  { name: 'Report a Bug', url: 'mailto:bugs@briefed.app', icon: '🐛' },
  { name: 'Feature Request', url: 'mailto:features@briefed.app', icon: '💡' },
  { name: 'Support', url: 'mailto:hello@briefed.app', icon: '✉️' },
];

// ============================================================================
// COMPONENTS
// ============================================================================

/**
 * Section Header Component
 */
function SectionHeader({
  title,
  delay = 100,
}: {
  title: string;
  delay?: number;
}) {
  return (
    <Animated.Text
      entering={FadeInDown.delay(delay).springify()}
      className="text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 mb-3 mt-6"
    >
      {title}
    </Animated.Text>
  );
}

/**
 * Info Card Component
 */
function InfoCard({
  title,
  subtitle,
  value,
  icon,
  delay = 100,
  onPress,
}: {
  title: string;
  subtitle?: string;
  value?: string;
  icon?: string;
  delay?: number;
  onPress?: () => void;
}) {
  const content = (
    <View className="flex-row items-center px-4 py-3 border-b border-gray-100 last:border-b-0">
      {icon && (
        <View className="w-10 h-10 rounded-xl bg-gray-100 items-center justify-center mr-3">
          <Text className="text-lg">{icon}</Text>
        </View>
      )}
      <View className="flex-1">
        <Text className="text-gray-900 font-medium">{title}</Text>
        {subtitle && (
          <Text className="text-gray-500 text-sm mt-0.5">{subtitle}</Text>
        )}
      </View>
      {value && <Text className="text-gray-400 text-sm">{value}</Text>}
      {onPress && <Text className="text-gray-300 ml-2">›</Text>}
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} className="active:bg-gray-50">
        {content}
      </Pressable>
    );
  }

  return (
    <Animated.View entering={FadeInDown.delay(delay).springify()}>
      {content}
    </Animated.View>
  );
}

/**
 * Link Card Component
 */
function LinkCard({
  name,
  url,
  icon,
  delay = 100,
  onPress,
}: {
  name: string;
  url: string;
  icon: string;
  delay?: number;
  onPress: () => void;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify()}>
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress();
        }}
        className="flex-row items-center px-4 py-3 border-b border-gray-100 last:border-b-0 active:bg-gray-50"
      >
        <View className="w-10 h-10 rounded-xl bg-brand-50 items-center justify-center mr-3">
          <Text className="text-lg">{icon}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-brand-500 font-medium">{name}</Text>
          <Text className="text-gray-400 text-xs mt-0.5" numberOfLines={1}>
            {url}
          </Text>
        </View>
        <Text className="text-gray-300">›</Text>
      </Pressable>
    </Animated.View>
  );
}

// ============================================================================
// ABOUT SCREEN COMPONENT
// ============================================================================

export default function AboutScreen(): React.ReactElement {
  const router = useRouter();

  // Handle link press
  const handleLinkPress = useCallback(async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Error', 'Cannot open this link');
      }
    } catch (error) {
      log.error('Failed to open link', error);
      Alert.alert('Error', 'Failed to open link');
    }
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <Animated.View
        entering={FadeIn.delay(100)}
        className="flex-row items-center px-4 py-3 bg-white border-b border-gray-200"
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          className="mr-4"
        >
          <Text className="text-brand-500 font-medium">← Back</Text>
        </Pressable>
        <Text className="text-xl font-bold text-gray-900">About</Text>
      </Animated.View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* App Logo and Info */}
        <Animated.View
          entering={FadeInUp.delay(150).springify()}
          className="items-center py-8 px-4"
        >
          {/* Logo */}
          <Animated.View
            entering={RotateInDownLeft.delay(200).springify()}
            className="w-24 h-24 rounded-3xl bg-brand-500 items-center justify-center mb-4 shadow-lg"
            style={{
              shadowColor: '#1A56DB',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.3,
              shadowRadius: 16,
            }}
          >
            <Text className="text-4xl text-white font-bold">B</Text>
          </Animated.View>

          <Text className="text-2xl font-bold text-gray-900">{BRAND.APP_NAME}</Text>
          <Text className="text-gray-500 mt-1">Version {APP_VERSION}</Text>
          <Text className="text-gray-400 text-sm mt-0.5">Build {BUILD_NUMBER}</Text>
        </Animated.View>

        {/* Description */}
        <Animated.View
          entering={FadeIn.delay(250)}
          className="px-4 py-4 mx-4 bg-white rounded-2xl border border-gray-200 mb-2"
        >
          <Text className="text-gray-700 text-center leading-6 font-medium">
            {BRAND.TAGLINE}
          </Text>
          <Text className="text-gray-500 text-center mt-3 text-sm leading-5">
            A personal AI-powered task capture tool. Speak or paste your meeting notes,
            and get structured tasks instantly. Your data stays on your device.
          </Text>
        </Animated.View>

        {/* Tech Stack */}
        <SectionHeader title="Built With" delay={300} />
        <Animated.View
          entering={FadeIn.delay(350)}
          className="mx-4 bg-white rounded-2xl border border-gray-200 overflow-hidden"
        >
          {TECH_STACK.map((tech, index) => (
            <Animated.View
              key={tech.name}
              entering={FadeInDown.delay(350 + index * 30).springify()}
              className={`flex-row items-center justify-between px-4 py-3 ${
                index > 0 ? 'border-t border-gray-100' : ''
              }`}
            >
              <View className="flex-row items-center">
                <Text className="text-lg mr-3">{tech.icon}</Text>
                <Text className="text-gray-900">{tech.name}</Text>
              </View>
              <Text className="text-gray-500 text-sm">{tech.version}</Text>
            </Animated.View>
          ))}
        </Animated.View>

        {/* AI Providers */}
        <SectionHeader title="AI Providers" delay={400} />
        <Animated.View
          entering={FadeIn.delay(450)}
          className="mx-4 bg-white rounded-2xl border border-gray-200 overflow-hidden"
        >
          {AI_PROVIDERS.map((provider, index) => (
            <Animated.View
              key={provider.name}
              entering={FadeInDown.delay(450 + index * 30).springify()}
              className={`flex-row items-center justify-between px-4 py-3 ${
                index > 0 ? 'border-t border-gray-100' : ''
              }`}
            >
              <View className="flex-row items-center">
                <Text className="text-lg mr-3">{provider.icon}</Text>
                <Text className="text-gray-900">{provider.name}</Text>
              </View>
              <Text className="text-gray-500 text-sm">{provider.purpose}</Text>
            </Animated.View>
          ))}
        </Animated.View>

        {/* Links */}
        <SectionHeader title="Resources" delay={500} />
        <Animated.View
          entering={FadeIn.delay(550)}
          className="mx-4 bg-white rounded-2xl border border-gray-200 overflow-hidden"
        >
          {LINKS.map((link, index) => (
            <LinkCard
              key={link.name}
              name={link.name}
              url={link.url}
              icon={link.icon}
              delay={550 + index * 30}
              onPress={() => handleLinkPress(link.url)}
            />
          ))}
        </Animated.View>

        {/* Legal */}
        <Animated.View
          entering={FadeIn.delay(600)}
          className="px-4 mt-8 mb-4"
        >
          <Text className="text-xs text-gray-400 text-center">
            © {new Date().getFullYear()} Briefed. All rights reserved.
          </Text>
          <View className="flex-row justify-center mt-3 gap-4">
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                Alert.alert(
                  'Privacy Policy',
                  'Briefed respects your privacy. All data is stored locally on your device. No data is sent to any server except AI API providers for transcription and extraction.'
                );
              }}
            >
              <Text className="text-xs text-brand-500 font-medium">Privacy Policy</Text>
            </Pressable>
            <Text className="text-xs text-gray-300">•</Text>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                Alert.alert(
                  'Terms of Service',
                  'Briefed is provided "as is" without warranty of any kind. Use at your own risk. AI features require API keys from third-party providers.'
                );
              }}
            >
              <Text className="text-xs text-brand-500 font-medium">Terms of Service</Text>
            </Pressable>
          </View>
        </Animated.View>

        {/* Version Info */}
        <Animated.View
          entering={FadeIn.delay(650)}
          className="items-center mt-4"
        >
          <Text className="text-xs text-gray-300">
            Made with ❤️ for productive people
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}
