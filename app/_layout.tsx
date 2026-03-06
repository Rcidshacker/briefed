/**
 * Briefed - Root Layout
 *
 * Expo Router root layout with NativeWind configuration.
 * Per TRD Section 8.1
 *
 * Features:
 * - Database initialization
 * - Sentry error tracking with PII scrubbing
 * - Biometric lock on app open (optional)
 */

import '../src/styles/global.css';
import { useEffect, useState, useCallback } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { initializeDatabase } from '@/db';
import { createLogger } from '@/utils/logger';
import { sentryService } from '@/services/SentryService';
import { biometricAuthService } from '@/services/BiometricAuthService';
import { useSettingsStore, useOnboardingStatus } from '@/store/settingsStore';

const log = createLogger('Layout');

/**
 * Biometric Lock Screen Component
 */
function BiometricLockScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [status, setStatus] = useState<'authenticating' | 'failed'>('authenticating');
  const [biometricTypeName, setBiometricTypeName] = useState('Biometric');

  useEffect(() => {
    const authenticate = async () => {
      // Get biometric type name
      await biometricAuthService.checkAvailability();
      setBiometricTypeName(biometricAuthService.getBiometricTypeName());

      // Start authentication
      const result = await biometricAuthService.authenticate(
        'Unlock Briefed',
        true // Allow passcode fallback
      );

      if (result.success) {
        onAuthenticated();
      } else {
        setStatus('failed');
      }
    };

    authenticate();
  }, [onAuthenticated]);

  const handleRetry = () => {
    setStatus('authenticating');
    // Trigger re-authentication
    const authenticate = async () => {
      const result = await biometricAuthService.authenticate(
        'Unlock Briefed',
        true
      );

      if (result.success) {
        onAuthenticated();
      } else {
        setStatus('failed');
      }
    };
    authenticate();
  };

  return (
    <View className="flex-1 items-center justify-center bg-white">
      <StatusBar style="dark" />
      <Text className="text-5xl mb-6">🔐</Text>
      {status === 'authenticating' ? (
        <>
          <ActivityIndicator size="large" color="#1A56DB" />
          <Text className="text-gray-500 mt-4">
            Authenticating with {biometricTypeName}...
          </Text>
        </>
      ) : (
        <>
          <Text className="text-xl font-semibold text-gray-900 mb-2">
            Authentication Failed
          </Text>
          <Text className="text-gray-500 mb-6 text-center px-8">
            Please try again to unlock Briefed
          </Text>
          <Text
            onPress={handleRetry}
            className="text-brand-500 font-semibold text-lg"
          >
            Try Again
          </Text>
        </>
      )}
    </View>
  );
}

/**
 * Auth Gate Component - handles biometric lock and onboarding routing
 */
function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const [isReady, setIsReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const biometricLockEnabled = useSettingsStore((s) => s.biometricLockEnabled);
  const { onboardingCompleted, hasAddedFirstKey } = useOnboardingStatus();

  useEffect(() => {
    const init = async () => {
      try {
        log.info('Initializing app...');

        // Initialize Sentry first
        sentryService.init();
        log.info('Sentry initialized');

        // Initialize database
        await initializeDatabase();
        log.info('Database initialized');

        setIsReady(true);
      } catch (error) {
        log.error('Failed to initialize app', error);
        // Still show the app even if init fails
        setIsReady(true);
      }
    };

    init();
  }, []);

  // Handle routing based on auth state
  useEffect(() => {
    if (!isReady) return;

    const inOnboarding = segments[0] === 'onboarding';

    // Check onboarding status
    if (!onboardingCompleted && !inOnboarding) {
      // Redirect to onboarding
      log.info('Redirecting to onboarding');
      router.replace('/onboarding/welcome');
      return;
    }

    if (onboardingCompleted && !hasAddedFirstKey && !inOnboarding) {
      // Redirect to add key
      log.info('Redirecting to add first key');
      router.replace('/onboarding/add-key');
      return;
    }

    // If in onboarding but completed, redirect to main app
    if (inOnboarding && onboardingCompleted && hasAddedFirstKey) {
      log.info('Onboarding complete, redirecting to main app');
      router.replace('/');
      return;
    }
  }, [isReady, onboardingCompleted, hasAddedFirstKey, segments, router]);

  // Show loading while initializing
  if (!isReady) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#1A56DB" />
        <Text className="text-gray-500 mt-4">Loading Briefed...</Text>
      </View>
    );
  }

  // Check if biometric lock is enabled and app is opening
  const inOnboarding = segments[0] === 'onboarding';

  // Skip biometric lock during onboarding
  if (biometricLockEnabled && !isAuthenticated && !inOnboarding) {
    return <BiometricLockScreen onAuthenticated={() => setIsAuthenticated(true)} />;
  }

  return <>{children}</>;
}

/**
 * Root Layout Component
 */
export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthGate>
          <StatusBar style="auto" />
          <Stack
            screenOptions={{
              headerStyle: {
                backgroundColor: '#1A56DB',
              },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: {
                fontWeight: '600',
              },
              contentStyle: {
                backgroundColor: '#F9FAFB',
              },
            }}
          >
            <Stack.Screen
              name="(tabs)"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="onboarding/welcome"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="onboarding/permissions"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="onboarding/add-key"
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="settings/keys"
              options={{
                title: 'Key Vault',
                presentation: 'modal',
              }}
            />
            <Stack.Screen
              name="settings/preferences"
              options={{
                title: 'Preferences',
              }}
            />
            <Stack.Screen
              name="settings/about"
              options={{
                title: 'About',
              }}
            />
            <Stack.Screen
              name="task/[id]"
              options={{
                title: 'Task Details',
              }}
            />
            <Stack.Screen
              name="session/[id]"
              options={{
                title: 'Session Details',
              }}
            />
          </Stack>
        </AuthGate>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
