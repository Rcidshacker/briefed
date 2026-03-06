/**
 * Briefed - API Key Manager Tests
 *
 * Tests for the APIKeyManager.selectKey() algorithm.
 * Per TRD Section 4.2
 *
 * This file demonstrates the key selection algorithm works correctly.
 * Run this in development to verify Phase 2 gate requirements.
 */

import { APIKeyManager, createAPIKey } from './APIKeyManager';
import type { APIKey, ServiceType } from '@/types';
import { KEY_CONFIG } from '@/constants/config';

/**
 * Test the APIKeyManager
 */
export function runAPIKeyManagerTests(): {
  passed: number;
  failed: number;
  results: { name: string; passed: boolean; message: string }[];
} {
  const results: { name: string; passed: boolean; message: string }[] = [];
  let passed = 0;
  let failed = 0;

  /**
   * Test helper
   */
  function test(name: string, fn: () => boolean, expectedMessage?: string) {
    try {
      const result = fn();
      if (result) {
        results.push({ name, passed: true, message: expectedMessage ?? 'OK' });
        passed++;
      } else {
        results.push({ name, passed: false, message: 'Assertion failed' });
        failed++;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      results.push({ name, passed: false, message });
      failed++;
    }
  }

  // ==========================================================================
  // Test 1: Basic key selection
  // ==========================================================================
  test('Selects key from single available key', () => {
    const manager = new APIKeyManager();
    const key = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-1',
    });
    manager.registerKey(key);

    const selected = manager.selectKey('transcription');
    return selected?.id === 'key-1';
  });

  // ==========================================================================
  // Test 2: Priority-based selection
  // ==========================================================================
  test('Selects key with highest priority (lowest number)', () => {
    const manager = new APIKeyManager();

    const key1 = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-1',
      priority: 2,
    });

    const key2 = createAPIKey({
      id: 'key-2',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-2',
      priority: 1, // Higher priority (lower number)
    });

    manager.registerKey(key1);
    manager.registerKey(key2);

    const selected = manager.selectKey('transcription');
    return selected?.id === 'key-2';
  });

  // ==========================================================================
  // Test 3: Usage count-based selection (when priorities equal)
  // ==========================================================================
  test('Selects key with lowest usage count when priorities equal', () => {
    const manager = new APIKeyManager();

    const key1 = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-1',
      priority: 1,
    });
    key1.usageCount = 10;

    const key2 = createAPIKey({
      id: 'key-2',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-2',
      priority: 1,
    });
    key2.usageCount = 5; // Lower usage

    manager.registerKey(key1);
    manager.registerKey(key2);

    const selected = manager.selectKey('transcription');
    return selected?.id === 'key-2';
  });

  // ==========================================================================
  // Test 4: Skip exhausted keys
  // ==========================================================================
  test('Skips keys with exhausted status', () => {
    const manager = new APIKeyManager();

    const key1 = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-1',
    });
    key1.status = 'exhausted';

    const key2 = createAPIKey({
      id: 'key-2',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-2',
    });

    manager.registerKey(key1);
    manager.registerKey(key2);

    const selected = manager.selectKey('transcription');
    return selected?.id === 'key-2';
  });

  // ==========================================================================
  // Test 5: Skip keys with high error count
  // ==========================================================================
  test('Skips keys with errorCount >= MAX_ERROR_COUNT', () => {
    const manager = new APIKeyManager();

    const key1 = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-1',
    });
    key1.errorCount = KEY_CONFIG.MAX_ERROR_COUNT; // 5 errors

    const key2 = createAPIKey({
      id: 'key-2',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-2',
    });

    manager.registerKey(key1);
    manager.registerKey(key2);

    const selected = manager.selectKey('transcription');
    return selected?.id === 'key-2';
  });

  // ==========================================================================
  // Test 6: Skip keys in cooldown
  // ==========================================================================
  test('Skips keys with cooldownUntil > now', () => {
    const manager = new APIKeyManager();

    const key1 = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-1',
    });
    key1.cooldownUntil = new Date(Date.now() + 60000); // 1 minute in future

    const key2 = createAPIKey({
      id: 'key-2',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-2',
    });

    manager.registerKey(key1);
    manager.registerKey(key2);

    const selected = manager.selectKey('transcription');
    return selected?.id === 'key-2';
  });

  // ==========================================================================
  // Test 7: Skip keys at daily limit
  // ==========================================================================
  test('Skips keys that reached daily limit', () => {
    const manager = new APIKeyManager();

    const key1 = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-1',
      dailyLimit: 10,
    });
    key1.dailyUsage = 10; // At limit

    const key2 = createAPIKey({
      id: 'key-2',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-2',
      dailyLimit: 10,
    });
    key2.dailyUsage = 5;

    manager.registerKey(key1);
    manager.registerKey(key2);

    const selected = manager.selectKey('transcription');
    return selected?.id === 'key-2';
  });

  // ==========================================================================
  // Test 8: Return null when no valid keys
  // ==========================================================================
  test('Returns null when all keys are invalid', () => {
    const manager = new APIKeyManager();

    const key1 = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-1',
    });
    key1.status = 'exhausted';

    const key2 = createAPIKey({
      id: 'key-2',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-2',
    });
    key2.errorCount = KEY_CONFIG.MAX_ERROR_COUNT;

    manager.registerKey(key1);
    manager.registerKey(key2);

    const selected = manager.selectKey('transcription');
    return selected === null;
  });

  // ==========================================================================
  // Test 9: Service separation
  // ==========================================================================
  test('Keys are separated by service type', () => {
    const manager = new APIKeyManager();

    const transcriptionKey = createAPIKey({
      id: 'trans-key',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-trans-key',
    });

    const extractionKey = createAPIKey({
      id: 'extract-key',
      provider: 'anthropic',
      service: 'extraction',
      key: 'sk-extract-key',
    });

    manager.registerKey(transcriptionKey);
    manager.registerKey(extractionKey);

    const selectedTrans = manager.selectKey('transcription');
    const selectedExtract = manager.selectKey('extraction');

    return selectedTrans?.id === 'trans-key' && selectedExtract?.id === 'extract-key';
  });

  // ==========================================================================
  // Test 10: Record success
  // ==========================================================================
  test('recordSuccess updates key status and usage', () => {
    const manager = new APIKeyManager();

    const key = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key',
    });
    key.status = 'rate_limited';
    key.errorCount = 2;

    manager.registerKey(key);
    manager.recordSuccess('key-1');

    const updatedKey = manager.getKey('key-1');
    return (
      updatedKey?.status === 'active' &&
      updatedKey.errorCount === 0 &&
      updatedKey.usageCount === 1 &&
      updatedKey.dailyUsage === 1
    );
  });

  // ==========================================================================
  // Test 11: Record error (rate limit)
  // ==========================================================================
  test('recordError sets rate_limited status on 429', () => {
    const manager = new APIKeyManager();

    const key = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key',
    });

    manager.registerKey(key);
    manager.recordError('key-1', 429);

    const updatedKey = manager.getKey('key-1');
    return (
      updatedKey?.status === 'rate_limited' &&
      updatedKey.cooldownUntil !== null &&
      updatedKey.errorCount === 1
    );
  });

  // ==========================================================================
  // Test 12: Record error (exhausted)
  // ==========================================================================
  test('recordError sets exhausted status on 402', () => {
    const manager = new APIKeyManager();

    const key = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key',
    });

    manager.registerKey(key);
    manager.recordError('key-1', 402);

    const updatedKey = manager.getKey('key-1');
    return updatedKey?.status === 'exhausted';
  });

  // ==========================================================================
  // Test 13: Record error (invalid key)
  // ==========================================================================
  test('recordError sets error status on 401', () => {
    const manager = new APIKeyManager();

    const key = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key',
    });

    manager.registerKey(key);
    manager.recordError('key-1', 401);

    const updatedKey = manager.getKey('key-1');
    return updatedKey?.status === 'error';
  });

  // ==========================================================================
  // Test 14: Reset daily usage
  // ==========================================================================
  test('resetDailyUsage resets daily usage and rate_limited status', () => {
    const manager = new APIKeyManager();

    const key = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key',
    });
    key.dailyUsage = 50;
    key.status = 'rate_limited';

    manager.registerKey(key);
    manager.resetDailyUsage();

    const updatedKey = manager.getKey('key-1');
    return updatedKey?.dailyUsage === 0 && updatedKey.status === 'active';
  });

  // ==========================================================================
  // Test 15: Get statistics
  // ==========================================================================
  test('getStats returns correct key statistics', () => {
    const manager = new APIKeyManager();

    const key1 = createAPIKey({
      id: 'key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-1',
    });

    const key2 = createAPIKey({
      id: 'key-2',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-2',
    });
    key2.status = 'exhausted';

    const key3 = createAPIKey({
      id: 'key-3',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-test-key-3',
    });
    key3.status = 'rate_limited';

    manager.registerKey(key1);
    manager.registerKey(key2);
    manager.registerKey(key3);

    const stats = manager.getStats('transcription');
    return stats.total === 3 && stats.active === 1 && stats.exhausted === 1 && stats.rateLimited === 1;
  });

  // ==========================================================================
  // GATE TEST: selectKey() with 2 mock keys
  // ==========================================================================
  test('GATE: selectKey() works correctly with 2 mock keys', () => {
    const manager = new APIKeyManager();

    // Create 2 mock keys with different priorities
    const key1 = createAPIKey({
      id: 'mock-key-1',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-mock-test-key-1',
      priority: 1,
    });

    const key2 = createAPIKey({
      id: 'mock-key-2',
      provider: 'openai',
      service: 'transcription',
      key: 'sk-mock-test-key-2',
      priority: 2,
    });

    manager.registerKey(key1);
    manager.registerKey(key2);

    // Select key multiple times
    const selected1 = manager.selectKey('transcription');
    manager.recordSuccess(selected1?.id ?? '');

    const selected2 = manager.selectKey('transcription');

    // First selection should be key1 (higher priority)
    // After recording success, key1 has higher usage
    // Second selection should still be key1 (priority takes precedence)

    return (
      selected1?.id === 'mock-key-1' &&
      selected2?.id === 'mock-key-1'
    );
  }, 'selectKey() returns correct key with 2 mock keys registered');

  return { passed, failed, results };
}

/**
 * Log test results
 */
export function logTestResults(results: ReturnType<typeof runAPIKeyManagerTests>): void {
  console.log('\n========================================');
  console.log('APIKeyManager Test Results');
  console.log('========================================\n');

  results.results.forEach((result, index) => {
    const status = result.passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${index + 1}. ${status}: ${result.name}`);
    if (!result.passed || result.message !== 'OK') {
      console.log(`   ${result.message}`);
    }
  });

  console.log('\n----------------------------------------');
  console.log(`Total: ${results.passed} passed, ${results.failed} failed`);
  console.log('========================================\n');

  if (results.failed === 0) {
    console.log('🎉 All tests passed! Phase 2 gate requirement met.\n');
  } else {
    console.log('⚠️  Some tests failed. Review the failures above.\n');
  }
}
