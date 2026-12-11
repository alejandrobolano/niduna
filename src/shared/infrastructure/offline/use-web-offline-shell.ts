import { useEffect } from 'react';
import { Platform } from 'react-native';

export function useWebOfflineShell() {
  useEffect(() => {
    if (Platform.OS === 'web' && !__DEV__ && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' }).catch(() => undefined);
    }
  }, []);
}
