/**
 * Briefed - Settings Screen
 *
 * Main settings screen with navigation to sub-screens.
 * Per TRD Section 8.2
 *
 * Features:
 * - Settings sections with navigation
 * - Storage stats display
 * - Clear history action
 * - Animations
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  FadeIn,
  FadeInDown,
  SlideInRight,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { createLogger } from '@/utils/logger';
import { useTasksCount } from '@/db/repositories/hooks/useTasksHooks';
import { useAllSessions } from '@/db/repositories/hooks/useSessionsHooks';
import { useSessionActions } from '@/db/repositories/hooks/useSessionsHooks';
import { deleteCompletedTasks } from '@/db/repositories/tasksRepository';
import { useOnboardingStatus } from '@/store/settingsStore';
import { ConnectionStatus } from '@/components/ui/OfflineBanner';
import { useIsOffline } from '@/store/connectivityStore';

const log = createLogger('SettingsScreen');

// ============================================================================
// COMPONENTS
// ============================================================================

/**
 * Settings Item Component
 */
function SettingsItem({
  icon,
  title,
  subtitle,
  onPress,
  showChevron = true,
  danger = false,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  onPress: () => void;
  showChevron?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      className="flex-row items-center bg-white px-4 py-4 border-b border-gray-100 active:bg-gray-50"
    >
      <Text className="text-2xl mr-4">{icon}</Text>
      <View className="flex-1">
        <Text className={`font-medium ${danger ? 'text-red-500' : 'text-gray-900'}`}>
          {title}
        </Text>
        {subtitle && (
          <Text className={`text-sm mt-0.5 ${danger ? 'text-red-400' : 'text-gray-500'}`}>
            {subtitle}
          </Text>
        )}
      </View>
      {showChevron && (
        <Text className={`text-lg ${danger ? 'text-red-300' : 'text-gray-300'}`}>›</Text>
      )}
    </Pressable>
  );
}

/**
 * Settings Section Component
 */
function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(100).springify()} className="mb-6">
      <Text className="text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 mb-2">
        {title}
      </Text>
      <View className="border-t border-b border-gray-200">{children}</View>
    </Animated.View>
  );
}

/**
 * Storage Stats Item
 */
function StorageStatsItem({
  sessionsCount,
  tasksCount,
  onClearCompleted,
  onClearAll,
}: {
  sessionsCount: number;
  tasksCount: number;
  onClearCompleted: () => void;
  onClearAll: () => void;
}) {
  return (
    <View className="bg-white px-4 py-4 border-b border-gray-100">
      <View className="flex-row items-center mb-3">
        <Text className="text-2xl mr-4">📊</Text>
        <View className="flex-1">
          <Text className="font-medium text-gray-900">Storage</Text>
          <Text className="text-sm text-gray-500 mt-0.5">
            {sessionsCount} sessions • {tasksCount} tasks
          </Text>
        </View>
      </View>

      <View className="flex-row gap-2 ml-10">
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onClearCompleted();
          }}
          className="flex-1 py-2 rounded-lg bg-gray-100 items-center"
        >
          <Text className="text-gray-600 font-medium text-sm">Clear Completed</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onClearAll();
          }}
          className="flex-1 py-2 rounded-lg bg-red-50 items-center"
        >
          <Text className="text-red-500 font-medium text-sm">Clear All</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ============================================================================
// SETTINGS SCREEN COMPONENT
// ============================================================================

export default function SettingsScreen(): React.ReactElement {
  const router = useRouter();
  const isOffline = useIsOffline();
  const { sessions } = useAllSessions();
  const { count: tasksCount, refresh: refreshTasks } = useTasksCount();
  const sessionActions = useSessionActions();
  const onboardingStatus = useOnboardingStatus();

  // Handle clear completed tasks
  const handleClearCompleted = useCallback(async () => {
    Alert.alert(
      'Clear Completed Tasks',
      'Delete all completed tasks? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              const deleted = await deleteCompletedTasks();
              await refreshTasks();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              Alert.alert('Success', `Deleted ${deleted} completed tasks.`);
            } catch (err) {
              log.error('Failed to clear completed tasks', { error: err });
              Alert.alert('Error', 'Failed to clear tasks. Please try again.');
            }
          },
        },
      ]
    );
  }, [refreshTasks]);

  // Handle clear all data
  const handleClearAll = useCallback(() => {
    Alert.alert(
      'Clear All Data',
      'Delete ALL sessions and tasks? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete all sessions (cascades to tasks)
              for (const session of sessions) {
                await sessionActions.remove(session.id);
              }
              await refreshTasks();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              Alert.alert('Success', 'All data has been cleared.');
            } catch (err) {
              log.error('Failed to clear all data', { error: err });
              Alert.alert('Error', 'Failed to clear data. Please try again.');
            }
          },
        },
      ]
    );
  }, [sessions, sessionActions, refreshTasks]);

  // Navigate to sub-screen
  const handleNavigate = useCallback(
    (path: string) => {
      router.push(path as any);
    },
    [router]
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['left', 'right']}>
      {/* Header */}
      <Animated.View
        entering={FadeIn.delay(100)}
        className="flex-row items-center justify-between px-4 py-3 bg-white border-b border-gray-200"
      >
        <Text className="text-2xl font-bold text-gray-900">Settings</Text>
        <ConnectionStatus />
      </Animated.View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* API Keys Section */}
        <SettingsSection title="API Keys">
          <SettingsItem
            icon="🔐"
            title="Key Vault"
            subtitle="Manage your API keys securely"
            onPress={() => handleNavigate('/settings/keys')}
          />
        </SettingsSection>

        {/* Preferences Section */}
        <SettingsSection title="Preferences">
          <SettingsItem
            icon="🎨"
            title="Appearance"
            subtitle="Theme and display options"
            onPress={() => handleNavigate('/settings/preferences')}
          />
          <SettingsItem
            icon="🔒"
            title="Security"
            subtitle="Biometric lock and privacy"
            onPress={() => handleNavigate('/settings/preferences')}
          />
        </SettingsSection>

        {/* Data Section */}
        <SettingsSection title="Data">
          <StorageStatsItem
            sessionsCount={sessions.length}
            tasksCount={tasksCount}
            onClearCompleted={handleClearCompleted}
            onClearAll={handleClearAll}
          />
          <SettingsItem
            icon="📤"
            title="Export Data"
            subtitle="Export tasks and sessions"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              Alert.alert('Coming Soon', 'Export feature will be available soon.');
            }}
          />
        </SettingsSection>

        {/* About Section */}
        <SettingsSection title="About">
          <SettingsItem
            icon="ℹ️"
            title="About Briefed"
            subtitle="Version 1.0.0"
            onPress={() => handleNavigate('/settings/about')}
          />
          <SettingsItem
            icon="📄"
            title="Open Source Licenses"
            subtitle="View license information"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              Alert.alert(
                'Open Source Licenses',
                'This app uses React Native, Expo, NativeWind, WatermelonDB, and other open source libraries.'
              );
            }}
          />
          <SettingsItem
            icon="✉️"
            title="Send Feedback"
            subtitle="Help us improve Briefed"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              Alert.alert('Feedback', 'Email us at hello@briefed.app');
            }}
          />
        </SettingsSection>

        {/* Status */}
        <Animated.View
          entering={FadeIn.delay(400)}
          className="px-4 py-4 mb-4"
        >
          <View className="bg-gray-100 rounded-xl p-4">
            <Text className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              App Status
            </Text>
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-sm text-gray-600">Onboarding</Text>
              <View className={`px-2 py-0.5 rounded-full ${onboardingStatus.onboardingCompleted ? 'bg-green-100' : 'bg-amber-100'}`}>
                <Text className={`text-xs font-medium ${onboardingStatus.onboardingCompleted ? 'text-green-600' : 'text-amber-600'}`}>
                  {onboardingStatus.onboardingCompleted ? 'Complete' : 'Pending'}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-sm text-gray-600">API Keys</Text>
              <View className={`px-2 py-0.5 rounded-full ${onboardingStatus.hasAddedFirstKey ? 'bg-green-100' : 'bg-amber-100'}`}>
                <Text className={`text-xs font-medium ${onboardingStatus.hasAddedFirstKey ? 'text-green-600' : 'text-amber-600'}`}>
                  {onboardingStatus.hasAddedFirstKey ? 'Configured' : 'Not Set'}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-sm text-gray-600">Connection</Text>
              <View className={`px-2 py-0.5 rounded-full ${!isOffline ? 'bg-green-100' : 'bg-red-100'}`}>
                <Text className={`text-xs font-medium ${!isOffline ? 'text-green-600' : 'text-red-600'}`}>
                  {!isOffline ? 'Online' : 'Offline'}
                </Text>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Version Info */}
        <Animated.View
          entering={FadeIn.delay(500)}
          className="items-center py-6"
        >
          <Text className="text-xs text-gray-400">
            Briefed v1.0.0 • {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </Text>
          <Text className="text-xs text-gray-300 mt-1">
            Made with ❤️ for productive people
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}
