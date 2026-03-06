/**
 * Briefed - Biometric Authentication Service
 *
 * Handles biometric authentication for Key Vault access.
 * Per TRD Section 4.5, 9.3
 */

import * as LocalAuthentication from 'expo-local-authentication';
import { createLogger } from '@/utils/logger';
import { Platform } from 'react-native';

const log = createLogger('BiometricAuth');

/**
 * Biometric authentication result
 */
export interface BiometricResult {
  success: boolean;
  error?: string;
  biometricType?: BiometricType;
}

/**
 * Supported biometric types
 */
export type BiometricType = 'fingerprint' | 'facial' | 'iris' | 'none';

/**
 * Biometric Authentication Service
 */
export class BiometricAuthService {
  private isAvailable: boolean = false;
  private biometricType: BiometricType = 'none';

  /**
   * Check if biometric authentication is available
   */
  async checkAvailability(): Promise<{
    available: boolean;
    type: BiometricType;
    enrolled: boolean;
  }> {
    try {
      // Check if device supports biometrics
      const compatible = await LocalAuthentication.hasHardwareAsync();

      if (!compatible) {
        log.info('Device does not support biometric authentication');
        return { available: false, type: 'none', enrolled: false };
      }

      // Check if user has enrolled biometrics
      const enrolled = await LocalAuthentication.isEnrolledAsync();

      if (!enrolled) {
        log.info('No biometrics enrolled on device');
        return { available: false, type: 'none', enrolled: false };
      }

      // Get supported authentication types
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

      let type: BiometricType = 'none';
      if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        type = Platform.OS === 'ios' ? 'facial' : 'facial';
      } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        type = 'fingerprint';
      } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
        type = 'iris';
      }

      this.isAvailable = true;
      this.biometricType = type;

      log.info(`Biometric available: ${type}`);

      return { available: true, type, enrolled: true };
    } catch (error) {
      log.error('Failed to check biometric availability', error);
      return { available: false, type: 'none', enrolled: false };
    }
  }

  /**
   * Authenticate with biometrics
   *
   * @param promptMessage - Message to show in authentication prompt
   * @param fallbackToPasscode - Allow passcode fallback if biometrics fail
   */
  async authenticate(
    promptMessage: string = 'Authenticate to access Key Vault',
    fallbackToPasscode: boolean = true
  ): Promise<BiometricResult> {
    try {
      // Check availability first
      if (!this.isAvailable) {
        const { available } = await this.checkAvailability();
        if (!available) {
          return {
            success: false,
            error: 'Biometric authentication not available',
            biometricType: 'none',
          };
        }
      }

      log.debug('Starting biometric authentication');

      // Authenticate
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        fallbackLabel: fallbackToPasscode ? 'Use Passcode' : undefined,
        cancelLabel: 'Cancel',
        disableDeviceFallback: !fallbackToPasscode,
      });

      if (result.success) {
        log.info('Biometric authentication successful');
        return {
          success: true,
          biometricType: this.biometricType,
        };
      }

      // Handle specific errors
      let errorMessage = 'Authentication failed';

      if (result.error) {
        switch (result.error) {
          case 'user_cancel':
            errorMessage = 'Authentication cancelled';
            break;
          case 'user_fallback':
            errorMessage = 'User chose passcode fallback';
            break;
          case 'system_cancel':
            errorMessage = 'Authentication cancelled by system';
            break;
          case 'app_cancel':
            errorMessage = 'Authentication cancelled by app';
            break;
          case 'not_enrolled':
            errorMessage = 'No biometrics enrolled';
            break;
          case 'locked_out':
            errorMessage = 'Too many failed attempts. Please try again later.';
            break;
          default:
            errorMessage = `Authentication error: ${result.error}`;
        }
      }

      log.warn(`Biometric authentication failed: ${errorMessage}`);

      return {
        success: false,
        error: errorMessage,
        biometricType: this.biometricType,
      };
    } catch (error) {
      log.error('Biometric authentication error', error);
      return {
        success: false,
        error: 'Authentication failed due to an unexpected error',
        biometricType: this.biometricType,
      };
    }
  }

  /**
   * Get the biometric type name for display
   */
  getBiometricTypeName(): string {
    switch (this.biometricType) {
      case 'facial':
        return Platform.OS === 'ios' ? 'Face ID' : 'Face Recognition';
      case 'fingerprint':
        return Platform.OS === 'ios' ? 'Touch ID' : 'Fingerprint';
      case 'iris':
        return 'Iris Scan';
      default:
        return 'Biometric';
    }
  }

  /**
   * Get current biometric type
   */
  getBiometricType(): BiometricType {
    return this.biometricType;
  }

  /**
   * Check if service is initialized and available
   */
  isServiceAvailable(): boolean {
    return this.isAvailable;
  }
}

/**
 * Global Biometric Auth Service instance
 */
export const biometricAuthService = new BiometricAuthService();
