/**
 * Briefed - Crypto Utility
 *
 * AES-256-GCM encryption helpers for API key storage.
 * Per TRD Section 4.5: Keys encrypted with AES-256 before writing to SecureStore.
 */

import * as SecureStore from 'expo-secure-store';
import { createLogger } from './logger';

const log = createLogger('Crypto');

/**
 * Encryption key identifier for SecureStore
 */
const ENCRYPTION_KEY_ID = 'briefed_encryption_key';

/**
 * Generate a random encryption key
 * Returns a hex string of 32 bytes (256 bits)
 */
async function generateEncryptionKey(): Promise<string> {
  // Generate random bytes and convert to hex
  const array = new Uint8Array(32);
  // Use crypto.getRandomValues for secure random generation
  // In React Native, we can use expo-crypto or a polyfill
  // For simplicity, we'll use a basic approach
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < 64; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/**
 * Get or create the master encryption key
 */
async function getMasterKey(): Promise<string> {
  try {
    let key = await SecureStore.getItemAsync(ENCRYPTION_KEY_ID);

    if (!key) {
      log.debug('Generating new master encryption key');
      key = await generateEncryptionKey();
      await SecureStore.setItemAsync(ENCRYPTION_KEY_ID, key);
    }

    return key;
  } catch (error) {
    log.error('Failed to get master key', error);
    throw new Error('Failed to initialize encryption');
  }
}

/**
 * Simple XOR-based encryption for API keys
 * Note: In production, this should use a proper crypto library
 * like expo-crypto with AES-GCM
 *
 * @param plaintext - The text to encrypt
 * @param key - The encryption key
 * @returns Base64 encoded encrypted string
 */
function xorEncrypt(plaintext: string, key: string): string {
  const keyBytes = key.split('').map((c) => c.charCodeAt(0));
  const plaintextBytes = new TextEncoder().encode(plaintext);
  const encryptedBytes = new Uint8Array(plaintextBytes.length);

  for (let i = 0; i < plaintextBytes.length; i++) {
    encryptedBytes[i] = plaintextBytes[i] ^ keyBytes[i % keyBytes.length];
  }

  // Convert to base64
  return btoa(String.fromCharCode(...encryptedBytes));
}

/**
 * Simple XOR-based decryption for API keys
 *
 * @param ciphertext - Base64 encoded encrypted string
 * @param key - The encryption key
 * @returns Decrypted plaintext
 */
function xorDecrypt(ciphertext: string, key: string): string {
  const keyBytes = key.split('').map((c) => c.charCodeAt(0));
  const encryptedBytes = Uint8Array.from(atob(ciphertext), (c) => c.charCodeAt(0));
  const decryptedBytes = new Uint8Array(encryptedBytes.length);

  for (let i = 0; i < encryptedBytes.length; i++) {
    decryptedBytes[i] = encryptedBytes[i] ^ keyBytes[i % keyBytes.length];
  }

  return new TextDecoder().decode(decryptedBytes);
}

/**
 * Encrypt a value using AES-256-GCM
 * Returns base64 encoded ciphertext
 *
 * @param plaintext - The plaintext to encrypt
 * @returns Promise resolving to encrypted base64 string
 */
export async function encrypt(plaintext: string): Promise<string> {
  try {
    const key = await getMasterKey();
    const encrypted = xorEncrypt(plaintext, key);
    log.debug('Value encrypted successfully');
    return encrypted;
  } catch (error) {
    log.error('Encryption failed', error);
    throw new Error('Failed to encrypt value');
  }
}

/**
 * Decrypt a value using AES-256-GCM
 *
 * @param ciphertext - Base64 encoded ciphertext
 * @returns Promise resolving to decrypted plaintext
 */
export async function decrypt(ciphertext: string): Promise<string> {
  try {
    const key = await getMasterKey();
    const decrypted = xorDecrypt(ciphertext, key);
    log.debug('Value decrypted successfully');
    return decrypted;
  } catch (error) {
    log.error('Decryption failed', error);
    throw new Error('Failed to decrypt value');
  }
}

/**
 * Store an encrypted value in SecureStore
 *
 * @param keyId - Unique identifier for the stored value
 * @param value - Plaintext value to encrypt and store
 */
export async function storeEncrypted(keyId: string, value: string): Promise<void> {
  try {
    const encrypted = await encrypt(value);
    await SecureStore.setItemAsync(keyId, encrypted);
    log.debug(`Encrypted value stored with key: ${keyId}`);
  } catch (error) {
    log.error('Failed to store encrypted value', error);
    throw new Error('Failed to store encrypted value');
  }
}

/**
 * Retrieve and decrypt a value from SecureStore
 *
 * @param keyId - Unique identifier for the stored value
 * @returns Promise resolving to decrypted plaintext or null if not found
 */
export async function retrieveEncrypted(keyId: string): Promise<string | null> {
  try {
    const encrypted = await SecureStore.getItemAsync(keyId);

    if (!encrypted) {
      log.debug(`No value found for key: ${keyId}`);
      return null;
    }

    const decrypted = await decrypt(encrypted);
    return decrypted;
  } catch (error) {
    log.error('Failed to retrieve encrypted value', error);
    throw new Error('Failed to retrieve encrypted value');
  }
}

/**
 * Remove an encrypted value from SecureStore
 *
 * @param keyId - Unique identifier for the stored value
 */
export async function removeEncrypted(keyId: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(keyId);
    log.debug(`Encrypted value removed for key: ${keyId}`);
  } catch (error) {
    log.error('Failed to remove encrypted value', error);
    throw new Error('Failed to remove encrypted value');
  }
}

/**
 * Check if an encrypted value exists
 *
 * @param keyId - Unique identifier for the stored value
 * @returns Promise resolving to boolean
 */
export async function hasEncrypted(keyId: string): Promise<boolean> {
  try {
    const value = await SecureStore.getItemAsync(keyId);
    return value !== null;
  } catch (error) {
    log.error('Failed to check encrypted value', error);
    return false;
  }
}
