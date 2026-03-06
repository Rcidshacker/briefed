/**
 * Briefed - API Key Record Model
 *
 * WatermelonDB model for API key records.
 * Per TRD Section 7.1
 */

import { Model } from '@nozbe/watermelondb';
import { field, readonly, date } from '@nozbe/watermelondb/decorators';
import type { Provider, ServiceType, KeyStatus } from '@/types';

/**
 * API Key Record Model
 *
 * Stores metadata for encrypted API keys.
 * Note: The actual key is stored in SecureStore, this only holds metadata.
 */
export class APIKeyRecord extends Model {
  static table = 'api_keys';

  // Fields (column name -> property name mapping via decorators)
  @field('key_ref') keyRef!: string;
  @field('provider') provider!: Provider;
  @field('service') service!: ServiceType;
  @field('status') status!: KeyStatus;
  @field('priority') priority!: number;
  @field('daily_limit') dailyLimit!: number;
  @field('daily_usage') dailyUsage!: number;
  @field('error_count') errorCount!: number;
  @field('cooldown_until') cooldownUntil!: number;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}

/**
 * API Key Record factory
 */
export const createAPIKeyRecordData = (
  keyRef: string,
  provider: Provider,
  service: ServiceType,
  priority: number = 1,
  dailyLimit: number = 100
) => ({
  key_ref: keyRef,
  provider,
  service,
  status: 'active' as KeyStatus,
  priority,
  daily_limit: dailyLimit,
  daily_usage: 0,
  error_count: 0,
  cooldown_until: 0,
  created_at: Date.now(),
  updated_at: Date.now(),
});
