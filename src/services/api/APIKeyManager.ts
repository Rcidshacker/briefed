/**
 * Briefed - API Key Manager
 *
 * Manages the rotating key pool for AI API calls.
 * Per TRD Section 4.1, 4.2, 4.3
 */

import { createLogger } from '@/utils/logger';
import type { APIKey, Provider, ServiceType, KeyStatus } from '@/types';
import { KEY_CONFIG } from '@/constants/config';

const log = createLogger('APIKeyManager');

/**
 * API Key Manager
 *
 * Maintains a pool of API keys per service category and selects the best
 * available key using a weighted round-robin strategy.
 *
 * Per TRD Section 4.1
 */
export class APIKeyManager {
  private keys: Map<string, APIKey> = new Map();
  private keysByService: Map<ServiceType, Set<string>> = new Map();

  constructor() {
    this.keysByService.set('transcription', new Set());
    this.keysByService.set('extraction', new Set());
    log.info('APIKeyManager initialized');
  }

  /**
   * Register a new API key
   */
  registerKey(key: APIKey): void {
    this.keys.set(key.id, key);

    const serviceKeys = this.keysByService.get(key.service);
    if (serviceKeys) {
      serviceKeys.add(key.id);
    }

    log.info(`Registered key: ${key.id} (${key.provider}/${key.service})`);
  }

  /**
   * Unregister an API key
   */
  unregisterKey(keyId: string): void {
    const key = this.keys.get(keyId);
    if (key) {
      const serviceKeys = this.keysByService.get(key.service);
      if (serviceKeys) {
        serviceKeys.delete(keyId);
      }
      this.keys.delete(keyId);
      log.info(`Unregistered key: ${keyId}`);
    }
  }

  /**
   * Get a key by ID
   */
  getKey(keyId: string): APIKey | undefined {
    return this.keys.get(keyId);
  }

  /**
   * Get all keys for a service
   */
  getAllKeys(service: ServiceType): APIKey[] {
    const serviceKeys = this.keysByService.get(service);
    if (!serviceKeys) return [];

    return Array.from(serviceKeys)
      .map((id) => this.keys.get(id))
      .filter((key): key is APIKey => key !== undefined);
  }

  /**
   * Select the best available key for a service
   *
   * Selection Rules (evaluated in order) per TRD Section 4.2:
   * 1. Skip any key with status 'exhausted' or 'error' (errorCount >= 5)
   * 2. Skip any key where cooldownUntil > now
   * 3. Skip any key where dailyUsage >= dailyLimit
   * 4. From remaining valid keys, sort by: priority ASC, then usageCount ASC
   * 5. Select the first key from the sorted list
   * 6. If no valid keys remain → return null (trigger fallback provider)
   */
  selectKey(service: ServiceType): APIKey | null {
    const pool = this.getAllKeys(service);
    const now = new Date();

    log.debug(`Selecting key for ${service}, pool size: ${pool.length}`);

    // Filter valid keys
    const valid = pool.filter((k) => {
      // Skip exhausted keys
      if (k.status === 'exhausted') {
        log.debug(`Key ${k.id} skipped: exhausted`);
        return false;
      }

      // Skip keys with too many errors
      if (k.errorCount >= KEY_CONFIG.MAX_ERROR_COUNT) {
        log.debug(`Key ${k.id} skipped: error count ${k.errorCount}`);
        return false;
      }

      // Skip keys in cooldown
      if (k.cooldownUntil && k.cooldownUntil > now) {
        log.debug(`Key ${k.id} skipped: in cooldown until ${k.cooldownUntil}`);
        return false;
      }

      // Skip keys that hit daily limit
      if (k.dailyUsage >= k.dailyLimit) {
        log.debug(`Key ${k.id} skipped: daily limit reached (${k.dailyUsage}/${k.dailyLimit})`);
        return false;
      }

      return true;
    });

    if (valid.length === 0) {
      log.warn(`No valid keys available for ${service}`);
      return null;
    }

    // Sort by priority (ASC), then usageCount (ASC)
    const sorted = valid.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      return a.usageCount - b.usageCount;
    });

    const selected = sorted[0];
    if (selected) {
      log.info(`Selected key ${selected.id} for ${service}`);
    }

    return selected ?? null;
  }

  /**
   * Record a successful API call
   */
  recordSuccess(keyId: string): void {
    const key = this.keys.get(keyId);
    if (!key) {
      log.warn(`Cannot record success: key ${keyId} not found`);
      return;
    }

    key.status = 'active';
    key.errorCount = 0;
    key.usageCount += 1;
    key.dailyUsage += 1;
    key.cooldownUntil = null;

    log.debug(`Key ${keyId} success: usage=${key.usageCount}, daily=${key.dailyUsage}`);
  }

  /**
   * Record an error on an API key
   *
   * Per TRD Section 4.3:
   * - 429 (Rate limited): Set cooldown 60s, try next key
   * - 402 (Quota/billing): Mark 'exhausted', skip
   * - 401 (Invalid/revoked): Mark 'error', skip immediately
   * - 500/503 (Provider outage): Switch to fallback, retry primary after 5 min
   * - Timeout (>15s): Increment errorCount, try next
   * - Network error: Add to OfflineQueue
   */
  recordError(keyId: string, httpStatus?: number): void {
    const key = this.keys.get(keyId);
    if (!key) {
      log.warn(`Cannot record error: key ${keyId} not found`);
      return;
    }

    key.errorCount += 1;
    key.usageCount += 1;
    key.dailyUsage += 1;

    if (httpStatus === 429) {
      // Rate limited - set cooldown
      key.status = 'rate_limited';
      key.cooldownUntil = new Date(Date.now() + KEY_CONFIG.RATE_LIMIT_COOLDOWN_MS);
      log.warn(`Key ${keyId} rate limited, cooldown until ${key.cooldownUntil}`);
    } else if (httpStatus === 402) {
      // Quota/billing issue - mark exhausted
      key.status = 'exhausted';
      log.error(`Key ${keyId} exhausted (quota/billing issue)`);
    } else if (httpStatus === 401) {
      // Invalid/revoked key - mark error
      key.status = 'error';
      log.error(`Key ${keyId} invalid or revoked`);
    } else if (httpStatus === 500 || httpStatus === 503) {
      // Provider outage - set longer cooldown
      key.status = 'cooldown';
      key.cooldownUntil = new Date(Date.now() + KEY_CONFIG.OUTAGE_RETRY_MS);
      log.warn(`Key ${keyId} provider outage, cooldown until ${key.cooldownUntil}`);
    } else {
      // Generic error - increment count
      if (key.errorCount >= KEY_CONFIG.MAX_ERROR_COUNT) {
        key.status = 'error';
        log.error(`Key ${keyId} max errors reached, marked as error`);
      }
    }

    log.debug(`Key ${keyId} error recorded: status=${key.status}, errors=${key.errorCount}`);
  }

  /**
   * Reset daily usage for all keys (called at midnight)
   */
  resetDailyUsage(): void {
    log.info('Resetting daily usage for all keys');

    this.keys.forEach((key) => {
      key.dailyUsage = 0;

      // Reset rate limited status
      if (key.status === 'rate_limited') {
        key.status = 'active';
        key.cooldownUntil = null;
      }
    });
  }

  /**
   * Clear error count for a specific key (manual reset)
   */
  clearErrors(keyId: string): void {
    const key = this.keys.get(keyId);
    if (key) {
      key.errorCount = 0;
      if (key.status === 'error') {
        key.status = 'active';
      }
      log.info(`Cleared errors for key ${keyId}`);
    }
  }

  /**
   * Update key priority
   */
  updatePriority(keyId: string, priority: number): void {
    const key = this.keys.get(keyId);
    if (key) {
      key.priority = priority;
      log.debug(`Key ${keyId} priority updated to ${priority}`);
    }
  }

  /**
   * Get key statistics
   */
  getStats(service: ServiceType): {
    total: number;
    active: number;
    rateLimited: number;
    exhausted: number;
    error: number;
  } {
    const keys = this.getAllKeys(service);

    return {
      total: keys.length,
      active: keys.filter((k) => k.status === 'active' && k.errorCount < 5).length,
      rateLimited: keys.filter((k) => k.status === 'rate_limited' || k.status === 'cooldown').length,
      exhausted: keys.filter((k) => k.status === 'exhausted').length,
      error: keys.filter((k) => k.status === 'error' || k.errorCount >= 5).length,
    };
  }
}

/**
 * Global API Key Manager instance
 */
export const apiKeyManager = new APIKeyManager();

/**
 * Create a new API key object
 */
export function createAPIKey(params: {
  id: string;
  provider: Provider;
  service: ServiceType;
  key: string;
  priority?: number;
  dailyLimit?: number;
}): APIKey {
  return {
    id: params.id,
    provider: params.provider,
    service: params.service,
    key: params.key,
    status: 'active',
    usageCount: 0,
    errorCount: 0,
    dailyUsage: 0,
    dailyLimit: params.dailyLimit ?? KEY_CONFIG.DEFAULT_DAILY_LIMIT,
    cooldownUntil: null,
    priority: params.priority ?? 1,
  };
}
