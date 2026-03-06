/**
 * Briefed - Offline Banner Component
 *
 * Shows a banner when the device is offline.
 * Per TRD Section 10.2
 */

import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import { useConnectivityStore, useIsOffline } from '@/store/connectivityStore';
import { createLogger } from '@/utils/logger';

const log = createLogger('OfflineBanner');

/**
 * Offline Banner Component
 */
export function OfflineBanner(): React.ReactElement | null {
  const isOffline = useIsOffline();

  if (!isOffline) {
    return null;
  }

  return (
    <View className="bg-amber-500 px-4 py-2">
      <Text className="text-white text-center text-sm font-medium">
        ⚠️ You're offline. Changes will sync when connected.
      </Text>
    </View>
  );
}

/**
 * Connection Status Indicator
 */
export function ConnectionStatus(): React.ReactElement {
  const isOffline = useIsOffline();

  return (
    <View
      className={`w-2.5 h-2.5 rounded-full ${
        isOffline ? 'bg-red-500' : 'bg-green-500'
      }`}
    />
  );
}

/**
 * Hook to initialize connectivity monitoring
 */
export function useConnectivityMonitor(): void {
  const initialize = useConnectivityStore((s) => s.initialize);

  useEffect(() => {
    const unsubscribe = initialize();
    log.info('Connectivity monitoring started');

    return () => {
      unsubscribe();
      log.info('Connectivity monitoring stopped');
    };
  }, [initialize]);
}
