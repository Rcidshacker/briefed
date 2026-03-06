import { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Briefed App Configuration
 *
 * API keys are NEVER hardcoded here.
 * They are managed entirely in-app via the Key Vault feature.
 * Users add their own API keys through the app's Settings > Key Vault screen.
 * Keys are stored securely in expo-secure-store (iOS Keychain / Android Keystore).
 */

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Briefed',
  slug: 'briefed',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  scheme: 'briefed',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  splash: {
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#1A56DB',
  },
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.briefed.app',
    infoPlist: {
      UIBackgroundModes: ['audio'],
      NSMicrophoneUsageDescription:
        'Briefed needs microphone access to record your meeting notes and voice memos for task extraction.',
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#1A56DB',
    },
    package: 'com.briefed.app',
    permissions: ['android.permission.RECORD_AUDIO'],
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-av',
      {
        microphonePermission:
          'Briefed needs microphone access to record your meeting notes and voice memos for task extraction.',
      },
    ],
    [
      'expo-local-authentication',
      {
        faceIDPermission:
          'Briefed uses Face ID to protect your API keys in the Key Vault.',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    APP_ENV: process.env.APP_ENV || 'dev',
    SENTRY_DSN: process.env.SENTRY_DSN || '',
    EAS_PROJECT_ID: process.env.EAS_PROJECT_ID || '',
  },
});
