import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

export function useOfflineRecovery(recover: (() => void) | undefined) {
  useEffect(() => {
    if (!recover) return;
    const wake = () => {
      if (Platform.OS === 'web' ? navigator.onLine : AppState.currentState !== 'background') recover();
    };
    const timer = setInterval(wake, 15_000);
    if (Platform.OS === 'web') {
      window.addEventListener('online', wake);
      return () => {
        clearInterval(timer);
        window.removeEventListener('online', wake);
      };
    }
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') wake(); });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [recover]);
}
