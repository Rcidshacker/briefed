/**
 * Briefed - Key Vault Store
 *
 * Secure storage for API keys using expo-secure-store with AES-256-GCM encryption.
 * Per TRD Section 4.5
 */

import * as SecureStore from 'expo-secure-store';
import { createLogger } from '@/utils/logger';
import { encrypt, decrypt } from '@/utils/crypto';
import type { APIKey, Provider, ServiceType, KeyStatus, APIKeyRecord } from '@/types';
import { database, apiKeysCollection, Q } from '@/db';
import { APIKeyRecord as APIKeyRecordModel } from '@/db/models/APIKeyRecord';
import { KEY_CONFIG } from '@/constants/config';
import { generateUUID } from '@/utils/helpers';

const log = createLogger('KeyVaultStore');

/**
 * SecureStore key prefix for encrypted API keys
 */
const KEY_PREFIX = 'briefed_key_';

/**
 * Key Vault Store
 *
 * Manages secure storage and retrieval of API keys.
 * Keys are encrypted with AES-256-GCM before being stored in SecureStore.
 * Only the encrypted key reference is stored in WatermelonDB.
 */
export class KeyVaultStore {
  /**
   * Store a new API key
   *
   * @param provider - API provider (openai, anthropic, etc.)
   * @param service - Service type (transcription, extraction)
   * @param rawKey - The actual API key value
   * @param options - Optional settings (priority, dailyLimit)
   * @returns The created key record
   */
  async storeKey(
    provider: Provider,
    service: ServiceType,
    rawKey: string,
    options?: {
      priority?: number;
      dailyLimit?: number;
    }
  ): Promise<APIKeyRecord> {
    try {
      // Generate unique ID
      const keyId = generateUUID();
      const secureStoreKey = `${KEY_PREFIX}${keyId}`;

      log.info(`Storing new key: ${keyId} (${provider}/${service})`);

      // Encrypt the key before storage
      const encryptedKey = await encrypt(rawKey);

      // Store encrypted key in SecureStore
      await SecureStore.setItemAsync(secureStoreKey, encryptedKey);

      log.debug(`Key encrypted and stored in SecureStore: ${secureStoreKey}`);

      // Create WatermelonDB record (only stores reference, not the key)
      const record = await database.write(async () => {
        const createdRecord = await apiKeysCollection.create((record: APIKeyRecordModel) => {
          record.keyRef = secureStoreKey;
          record.provider = provider;
          record.service = service;
          record.status = 'active';
          record.priority = options?.priority ?? 1;
          record.dailyLimit = options?.dailyLimit ?? KEY_CONFIG.DEFAULT_DAILY_LIMIT;
          record.dailyUsage = 0;
          record.errorCount = 0;
          record.cooldownUntil = 0;
        });

        return createdRecord;
      });

      log.info(`Key record created in database: ${record.id}`);

      return this.recordToAPIKeyRecord(record);
    } catch (error) {
      log.error('Failed to store key', error);
      throw new Error('Failed to store API key securely');
    }
  }

  /**
   * Retrieve and decrypt an API key
   *
   * @param keyId - The database record ID
   * @returns The decrypted API key or null if not found
   */
  async retrieveKey(keyId: string): Promise<string | null> {
    try {
      // Get the record from database
      const record = await apiKeysCollection.find(keyId);

      if (!record) {
        log.warn(`Key record not found: ${keyId}`);
        return null;
      }

      // Get encrypted key from SecureStore
      const encryptedKey = await SecureStore.getItemAsync(record.keyRef);

      if (!encryptedKey) {
        log.error(`Encrypted key not found in SecureStore: ${record.keyRef}`);
        return null;
      }

      // Decrypt the key
      const decryptedKey = await decrypt(encryptedKey);

      log.debug(`Key ${keyId} retrieved and decrypted`);

      // Return decrypted key (in-memory only, discard immediately after use)
      return decryptedKey;
    } catch (error) {
      log.error('Failed to retrieve key', error);
      return null;
    }
  }

  /**
   * Delete an API key
   *
   * @param keyId - The database record ID
   */
  async deleteKey(keyId: string): Promise<void> {
    try {
      const record = await apiKeysCollection.find(keyId);

      if (!record) {
        log.warn(`Key record not found for deletion: ${keyId}`);
        return;
      }

      // Delete from SecureStore
      await SecureStore.deleteItemAsync(record.keyRef);
      log.debug(`Deleted key from SecureStore: ${record.keyRef}`);

      // Delete from database
      await database.write(async () => {
        await record.destroyPermanently();
      });

      log.info(`Key ${keyId} deleted successfully`);
    } catch (error) {
      log.error('Failed to delete key', error);
      throw new Error('Failed to delete API key');
    }
  }

  /**
   * Get all keys for a service
   *
   * @param service - Service type
   * @returns Array of API key records (without decrypted key values)
   */
  async getKeysByService(service: ServiceType): Promise<APIKeyRecord[]> {
    try {
      const records = await apiKeysCollection
        .query(Q.where('service', service))
        .fetch();

      return records.map((r) => this.recordToAPIKeyRecord(r));
    } catch (error) {
      log.error('Failed to get keys by service', error);
      return [];
    }
  }

  /**
   * Get all keys
   *
   * @returns Array of all API key records
   */
  async getAllKeys(): Promise<APIKeyRecord[]> {
    try {
      const records = await apiKeysCollection.query().fetch();
      return records.map((r) => this.recordToAPIKeyRecord(r));
    } catch (error) {
      log.error('Failed to get all keys', error);
      return [];
    }
  }

  /**
   * Update key status
   */
  async updateKeyStatus(
    keyId: string,
    status: KeyStatus,
    errorCount?: number,
    cooldownUntil?: number | null
  ): Promise<void> {
    try {
      const record = await apiKeysCollection.find(keyId);

      if (!record) {
        log.warn(`Key record not found for update: ${keyId}`);
        return;
      }

      await database.write(async () => {
        await record.update((r: APIKeyRecordModel) => {
          r.status = status;
          if (errorCount !== undefined) {
            r.errorCount = errorCount;
          }
          if (cooldownUntil !== undefined) {
            r.cooldownUntil = cooldownUntil ?? 0;
          }
        });
      });

      log.debug(`Key ${keyId} status updated to ${status}`);
    } catch (error) {
      log.error('Failed to update key status', error);
    }
  }

  /**
   * Update key usage
   */
  async incrementUsage(keyId: string): Promise<void> {
    try {
      const record = await apiKeysCollection.find(keyId);

      if (!record) return;

      await database.write(async () => {
        await record.update((r: APIKeyRecordModel) => {
          r.dailyUsage = r.dailyUsage + 1;
        });
      });
    } catch (error) {
      log.error('Failed to increment usage', error);
    }
  }

  /**
   * Reset daily usage for all keys
   */
  async resetAllDailyUsage(): Promise<void> {
    try {
      const records = await apiKeysCollection.query().fetch();

      await database.write(async () => {
        for (const record of records) {
          await record.update((r: APIKeyRecordModel) => {
            r.dailyUsage = 0;
            if (r.status === 'rate_limited') {
              r.status = 'active';
              r.cooldownUntil = 0;
            }
          });
        }
      });

      log.info('Daily usage reset for all keys');
    } catch (error) {
      log.error('Failed to reset daily usage', error);
    }
  }

  /**
   * Update key priority
   */
  async updatePriority(keyId: string, priority: number): Promise<void> {
    try {
      const record = await apiKeysCollection.find(keyId);

      if (!record) return;

      await database.write(async () => {
        await record.update((r: APIKeyRecordModel) => {
          r.priority = priority;
        });
      });

      log.debug(`Key ${keyId} priority updated to ${priority}`);
    } catch (error) {
      log.error('Failed to update priority', error);
    }
  }

  /**
   * Check if any keys exist
   */
  async hasKeys(): Promise<boolean> {
    try {
      const count = await apiKeysCollection.query().fetchCount();
      return count > 0;
    } catch {
      return false;
    }
  }

  /**
   * Convert WatermelonDB record to APIKeyRecord type
   */
  private recordToAPIKeyRecord(record: APIKeyRecordModel): APIKeyRecord {
    return {
      id: record.id,
      keyRef: record.keyRef,
      provider: record.provider,
      service: record.service,
      status: record.status,
      priority: record.priority,
      dailyLimit: record.dailyLimit,
      dailyUsage: record.dailyUsage,
      errorCount: record.errorCount,
      cooldownUntil: record.cooldownUntil,
    };
  }
}

/**
 * Global Key Vault Store instance
 */
export const keyVaultStore = new KeyVaultStore();

/**
 * Build an APIKey object with decrypted key value
 */
export async function buildAPIKey(
  record: APIKeyRecord,
  decryptedKey: string
): Promise<APIKey> {
  return {
    id: record.id,
    provider: record.provider,
    service: record.service,
    key: decryptedKey,
    status: record.status,
    usageCount: 0, // Runtime tracking only
    errorCount: record.errorCount,
    dailyUsage: record.dailyUsage,
    dailyLimit: record.dailyLimit,
    cooldownUntil: record.cooldownUntil ? new Date(record.cooldownUntil) : null,
    priority: record.priority,
  };
}
