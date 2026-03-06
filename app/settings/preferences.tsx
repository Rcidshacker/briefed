/**
 * Briefed - Preferences Screen
 *
 * App preferences and settings with settingsStore integration.
 * Per TRD Section 8.2
 *
 * Features:
 * - Toggle settings with persistent storage
 * - Select options for preferences
 * - Biometric lock toggle
 * - History retention settings
 * - Animations
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Switch,
  ScrollView,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  FadeIn,
  FadeInDown,
  SlideInUp,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { createLogger } from '@/utils/logger';
import { useSettingsStore, useBiometricLock } from '@/store/settingsStore';
import { biometricAuthService } from '@/services/BiometricAuthService';

const log = createLogger('PreferencesScreen');

// ============================================================================
// COMPONENTS
// ============================================================================

/**
 * Toggle Item Component
 */
function ToggleItem({
  title,
  subtitle,
  value,
  onToggle,
  disabled = false,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onToggle: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View
      className={`flex-row items-center justify-between bg-white px-4 py-4 border-b border-gray-100 ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      <View className="flex-1 mr-4">
        <Text className="text-gray-900 font-medium">{title}</Text>
        {subtitle && (
          <Text className="text-gray-500 text-sm mt-0.5">{subtitle}</Text>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onToggle(v);
        }}
        trackColor={{ false: '#E5E7EB', true: '#BFDBFE' }}
        thumbColor={value ? '#1A56DB' : '#9CA3AF'}
        disabled={disabled}
      />
    </View>
  );
}

/**
 * Select Item Component
 */
function SelectItem({
  title,
  subtitle,
  value,
  onPress,
}: {
  title: string;
  subtitle?: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      className="flex-row items-center justify-between bg-white px-4 py-4 border-b border-gray-100 active:bg-gray-50"
    >
      <View className="flex-1">
        <Text className="text-gray-900 font-medium">{title}</Text>
        {subtitle && (
          <Text className="text-gray-500 text-sm mt-0.5">{subtitle}</Text>
        )}
      </View>
      <View className="flex-row items-center">
        <Text className="text-gray-500 mr-2">{value}</Text>
        <Text className="text-gray-300">›</Text>
      </View>
    </Pressable>
  );
}

/**
 * Settings Section Component
 */
function SettingsSection({
  title,
  children,
  delay = 100,
}: {
  title: string;
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify()} className="mb-6">
      <Text className="text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 mb-2 mt-4">
        {title}
      </Text>
      <View className="border-t border-b border-gray-200">{children}</View>
    </Animated.View>
  );
}

/**
 * Selection Modal Component
 */
function SelectionModal({
  visible,
  title,
  options,
  selectedValue,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: { value: string; label: string }[];
  selectedValue: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        className="flex-1 bg-black/50 justify-end"
      >
        <Animated.View
          entering={SlideInUp.springify()}
          className="bg-white rounded-t-3xl pb-8"
        >
          {/* Header */}
          <View className="flex-row items-center justify-between px-4 py-4 border-b border-gray-200">
            <Pressable onPress={onClose}>
              <Text className="text-brand-500 font-medium">Cancel</Text>
            </Pressable>
            <Text className="text-lg font-bold text-gray-900">{title}</Text>
            <View className="w-16" />
          </View>

          {/* Options */}
          <ScrollView className="max-h-80">
            {options.map((option) => {
              const isSelected = selectedValue === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onSelect(option.value);
                    onClose();
                  }}
                  className={`flex-row items-center justify-between px-4 py-4 border-b border-gray-100 ${
                    isSelected ? 'bg-brand-50' : ''
                  }`}
                >
                  <Text
                    className={`font-medium ${
                      isSelected ? 'text-brand-500' : 'text-gray-900'
                    }`}
                  >
                    {option.label}
                  </Text>
                  {isSelected && (
                    <Text className="text-brand-500 text-lg">✓</Text>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

// ============================================================================
// OPTIONS
// ============================================================================

const HISTORY_RETENTION_OPTIONS = [
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
  { value: '60', label: '60 days' },
  { value: '90', label: '90 days' },
];

const SILENCE_TIMEOUT_OPTIONS = [
  { value: '2000', label: '2 seconds' },
  { value: '3000', label: '3 seconds' },
  { value: '5000', label: '5 seconds' },
  { value: '0', label: 'Disabled' },
];

const AUDIO_QUALITY_OPTIONS = [
  { value: 'low', label: 'Low (8kHz) - Smaller files' },
  { value: 'standard', label: 'Standard (16kHz) - Recommended' },
  { value: 'high', label: 'High (22kHz) - Larger files' },
];

// ============================================================================
// PREFERENCES SCREEN COMPONENT
// ============================================================================

export default function PreferencesScreen(): React.ReactElement {
  const router = useRouter();

  // Settings store
  const {
    biometricLockEnabled,
    setBiometricLockEnabled,
    autoSubmitAfterSilence,
    setAutoSubmitAfterSilence,
    silenceTimeoutMs,
    setSilenceTimeoutMs,
    saveAudioFiles,
    setSaveAudioFiles,
    audioDeleteAfterHours,
    setAudioDeleteAfterHours,
    notificationsEnabled,
    setNotificationsEnabled,
    historyRetentionDays,
    setHistoryRetentionDays,
    resetSettings,
  } = useSettingsStore();

  // Local state
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricTypeName, setBiometricTypeName] = useState('Biometric');
  const [showRetentionModal, setShowRetentionModal] = useState(false);
  const [showSilenceModal, setShowSilenceModal] = useState(false);

  // Check biometric availability
  useEffect(() => {
    const check = async () => {
      const { available } = await biometricAuthService.checkAvailability();
      setBiometricAvailable(available);
      setBiometricTypeName(biometricAuthService.getBiometricTypeName());
    };
    check();
  }, []);

  // Handle biometric toggle
  const handleBiometricToggle = useCallback(
    async (value: boolean) => {
      if (value && biometricAvailable) {
        // Authenticate before enabling
        const result = await biometricAuthService.authenticate(
          `Enable ${biometricTypeName} Lock`,
          true
        );
        if (result.success) {
          setBiometricLockEnabled(true);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          Alert.alert(
            'Authentication Failed',
            'Please try again to enable biometric lock.'
          );
        }
      } else {
        setBiometricLockEnabled(false);
      }
    },
    [biometricAvailable, biometricTypeName, setBiometricLockEnabled]
  );

  // Handle history retention selection
  const handleRetentionSelect = useCallback(
    (value: string) => {
      setHistoryRetentionDays(parseInt(value));
    },
    [setHistoryRetentionDays]
  );

  // Handle silence timeout selection
  const handleSilenceSelect = useCallback(
    (value: string) => {
      const ms = parseInt(value);
      setSilenceTimeoutMs(ms);
      setAutoSubmitAfterSilence(ms > 0);
    },
    [setSilenceTimeoutMs, setAutoSubmitAfterSilence]
  );

  // Handle reset settings
  const handleResetSettings = useCallback(() => {
    Alert.alert(
      'Reset Settings',
      'Reset all preferences to default values?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            resetSettings();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          },
        },
      ]
    );
  }, [resetSettings]);

  // Get display values
  const retentionLabel =
    HISTORY_RETENTION_OPTIONS.find((o) => o.value === historyRetentionDays.toString())
      ?.label || `${historyRetentionDays} days`;

  const silenceLabel =
    SILENCE_TIMEOUT_OPTIONS.find((o) => o.value === silenceTimeoutMs.toString())
      ?.label || '3 seconds';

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
        <Text className="text-xl font-bold text-gray-900">Preferences</Text>
      </Animated.View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* Security Section */}
        <SettingsSection title="Security" delay={150}>
          <ToggleItem
            title={`${biometricTypeName} Lock`}
            subtitle={`Require ${biometricTypeName} to open app`}
            value={biometricLockEnabled}
            onToggle={handleBiometricToggle}
            disabled={!biometricAvailable}
          />
          {!biometricAvailable && (
            <View className="bg-gray-50 px-4 py-3 border-b border-gray-100">
              <Text className="text-xs text-gray-500">
                {biometricTypeName} is not available on this device
              </Text>
            </View>
          )}
        </SettingsSection>

        {/* Recording Section */}
        <SettingsSection title="Recording" delay={200}>
          <SelectItem
            title="Auto-submit after silence"
            subtitle="Automatically process when you stop talking"
            value={silenceLabel}
            onPress={() => setShowSilenceModal(true)}
          />
          <ToggleItem
            title="Save audio files"
            subtitle="Keep recordings after transcription"
            value={saveAudioFiles}
            onToggle={setSaveAudioFiles}
          />
          <SelectItem
            title="Audio quality"
            subtitle="Higher quality = larger files"
            value="Standard (16kHz)"
            onPress={() => {
              Alert.alert(
                'Audio Quality',
                'Audio quality is optimized for speech recognition at 16kHz. This setting will be available in a future update.'
              );
            }}
          />
        </SettingsSection>

        {/* Notifications Section */}
        <SettingsSection title="Notifications" delay={250}>
          <ToggleItem
            title="Enable notifications"
            subtitle="Task reminders and sync status"
            value={notificationsEnabled}
            onToggle={setNotificationsEnabled}
          />
        </SettingsSection>

        {/* Data Section */}
        <SettingsSection title="Data" delay={300}>
          <SelectItem
            title="History retention"
            subtitle="Automatically delete old sessions"
            value={retentionLabel}
            onPress={() => setShowRetentionModal(true)}
          />
          <SelectItem
            title="Export data"
            subtitle="Export all tasks and sessions"
            value=""
            onPress={() => {
              Alert.alert(
                'Export Data',
                'Export feature will be available soon. You will be able to export your tasks and sessions as JSON or CSV.'
              );
            }}
          />
        </SettingsSection>

        {/* Reset Section */}
        <SettingsSection title="Reset" delay={350}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              handleResetSettings();
            }}
            className="flex-row items-center bg-white px-4 py-4 border-b border-gray-100 active:bg-gray-50"
          >
            <Text className="text-2xl mr-4">🔄</Text>
            <View className="flex-1">
              <Text className="text-red-500 font-medium">Reset All Settings</Text>
              <Text className="text-red-400 text-sm mt-0.5">
                Restore default preferences
              </Text>
            </View>
          </Pressable>
        </SettingsSection>

        {/* Info */}
        <Animated.View
          entering={FadeIn.delay(400)}
          className="px-4 py-6"
        >
          <Text className="text-xs text-gray-400 text-center">
            Settings are stored locally on your device and are not synced to any server.
          </Text>
        </Animated.View>
      </ScrollView>

      {/* Selection Modals */}
      <SelectionModal
        visible={showRetentionModal}
        title="History Retention"
        options={HISTORY_RETENTION_OPTIONS}
        selectedValue={historyRetentionDays.toString()}
        onSelect={handleRetentionSelect}
        onClose={() => setShowRetentionModal(false)}
      />

      <SelectionModal
        visible={showSilenceModal}
        title="Auto-submit Silence Timeout"
        options={SILENCE_TIMEOUT_OPTIONS}
        selectedValue={silenceTimeoutMs.toString()}
        onSelect={handleSilenceSelect}
        onClose={() => setShowSilenceModal(false)}
      />
    </SafeAreaView>
  );
}
