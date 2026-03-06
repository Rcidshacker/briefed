/**
 * Briefed - Connectivity Store
 *
 * Tracks online/offline status using NetInfo.
 * Per TRD Section 10.2
 */

import { create } from 'zustand';
import NetInfo from '@react-native-community/netinfo';
import { createLogger } from '@/utils/logger';

const log = createLogger('ConnectivityStore');

interface ConnectivityState {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
  connectionType: string | null;
  setConnected: (connected: boolean) => void;
  initialize: () => () => void;
}

/**
 * Connectivity store
 */
export const useConnectivityStore = create<ConnectivityState>((set) => ({
  isConnected: true,
  isInternetReachable: true,
  connectionType: 'unknown',

  setConnected: (connected: boolean) => {
    set({ isConnected: connected, isInternetReachable: connected });
  },

  initialize: () => {
    // Subscribe to NetInfo updates
    const unsubscribe = NetInfo.addEventListener((state) => {
      log.debug('Connection state changed', {
        isConnected: state.isConnected,
        type: state.type,
      });

      set({
        isConnected: state.isConnected ?? true,
        isInternetReachable: state.isInternetReachable ?? true,
        connectionType: state.type,
      });
    });

    return unsubscribe;
  },
}));

/**
 * Hook to check if offline
 */
export function useIsOffline(): boolean {
  const isConnected = useConnectivityStore((s) => s.isConnected);
  return isConnected === false;
}

/**
 * Hook to get connection status
 */
export function useConnectionStatus() {
  const isConnected = useConnectivityStore((s) => s.isConnected);
  const isInternetReachable = useConnectivityStore((s) => s.isInternetReachable);
  const connectionType = useConnectivityStore((s) => s.connectionType);

  return {
    isConnected,
    isInternetReachable,
    connectionType,
    isOffline: isConnected === false,
  };
}
