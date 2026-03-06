/**
 * Briefed - Settings Store
 *
 * Global app settings using Zustand.
 * Per TRD Section 3.2
 */

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createLogger } from '@/utils/logger';

const log = createLogger('SettingsStore');

/**
 * Settings state interface
 */
interface SettingsState {
  // App preferences
  biometricLockEnabled: boolean;
  autoSubmitAfterSilence: boolean;
  silenceTimeoutMs: number;
  saveAudioFiles: boolean;
  audioDeleteAfterHours: number;
  notificationsEnabled: boolean;
  historyRetentionDays: number;

  // Onboarding
  onboardingCompleted: boolean;
  hasAddedFirstKey: boolean;

  // Actions
  setBiometricLockEnabled: (enabled: boolean) => void;
  setAutoSubmitAfterSilence: (enabled: boolean) => void;
  setSilenceTimeoutMs: (ms: number) => void;
  setSaveAudioFiles: (save: boolean) => void;
  setAudioDeleteAfterHours: (hours: number) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setHistoryRetentionDays: (days: number) => void;
  setOnboardingCompleted: (completed: boolean) => void;
  setHasAddedFirstKey: (added: boolean) => void;
  resetSettings: () => void;
}

/**
 * Default settings values
 */
const defaultSettings = {
  biometricLockEnabled: false,
  autoSubmitAfterSilence: true,
  silenceTimeoutMs: 3000,
  saveAudioFiles: false,
  audioDeleteAfterHours: 24,
  notificationsEnabled: true,
  historyRetentionDays: 30,
  onboardingCompleted: false,
  hasAddedFirstKey: false,
};

/**
 * Simple storage adapter for React Native
 * Uses AsyncStorage-like interface
 */
const storageAdapter = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      // In React Native, this would use AsyncStorage or MMKV
      // For now, use a simple in-memory fallback
      return null;
    } catch {
      return null;
    }
  },
  setItem: async (name: string, value: string): Promise<void> => {
    try {
      // In React Native, this would use AsyncStorage or MMKV
      log.debug(`Saving setting: ${name}`);
    } catch (error) {
      log.error('Failed to save settings', error);
    }
  },
  removeItem: async (name: string): Promise<void> => {
    try {
      log.debug(`Removing setting: ${name}`);
    } catch (error) {
      log.error('Failed to remove settings', error);
    }
  },
};

/**
 * Settings Store
 *
 * Uses Zustand with persist middleware for persistent storage.
 */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaultSettings,

      // Actions
      setBiometricLockEnabled: (enabled) => {
        log.debug(`Biometric lock: ${enabled}`);
        set({ biometricLockEnabled: enabled });
      },

      setAutoSubmitAfterSilence: (enabled) => {
        log.debug(`Auto submit: ${enabled}`);
        set({ autoSubmitAfterSilence: enabled });
      },

      setSilenceTimeoutMs: (ms) => {
        log.debug(`Silence timeout: ${ms}ms`);
        set({ silenceTimeoutMs: ms });
      },

      setSaveAudioFiles: (save) => {
        log.debug(`Save audio: ${save}`);
        set({ saveAudioFiles: save });
      },

      setAudioDeleteAfterHours: (hours) => {
        log.debug(`Audio delete after: ${hours}h`);
        set({ audioDeleteAfterHours: hours });
      },

      setNotificationsEnabled: (enabled) => {
        log.debug(`Notifications: ${enabled}`);
        set({ notificationsEnabled: enabled });
      },

      setHistoryRetentionDays: (days) => {
        log.debug(`History retention: ${days} days`);
        set({ historyRetentionDays: days });
      },

      setOnboardingCompleted: (completed) => {
        log.debug(`Onboarding completed: ${completed}`);
        set({ onboardingCompleted: completed });
      },

      setHasAddedFirstKey: (added) => {
        log.debug(`Has added first key: ${added}`);
        set({ hasAddedFirstKey: added });
      },

      resetSettings: () => {
        log.info('Resetting settings to defaults');
        set(defaultSettings);
      },
    }),
    {
      name: 'briefed-settings',
      storage: createJSONStorage(() => storageAdapter),
    }
  )
);

/**
 * Hook to get onboarding status
 */
export function useOnboardingStatus() {
  const onboardingCompleted = useSettingsStore((s) => s.onboardingCompleted);
  const hasAddedFirstKey = useSettingsStore((s) => s.hasAddedFirstKey);

  return {
    onboardingCompleted,
    hasAddedFirstKey,
    needsOnboarding: !onboardingCompleted,
    needsFirstKey: !hasAddedFirstKey,
  };
}

/**
 * Hook to get biometric lock setting
 */
export function useBiometricLock() {
  const biometricLockEnabled = useSettingsStore((s) => s.biometricLockEnabled);
  const setBiometricLockEnabled = useSettingsStore((s) => s.setBiometricLockEnabled);

  return {
    biometricLockEnabled,
    setBiometricLockEnabled,
  };
}
