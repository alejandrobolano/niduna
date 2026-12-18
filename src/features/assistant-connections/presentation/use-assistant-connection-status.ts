import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { supabase } from '@/shared/infrastructure/supabase/client';

export function useAssistantConnectionStatus(babyId: string) {
  const [snapshot, setSnapshot] = useState<
    | { kind: 'loading' }
    | { kind: 'error' }
    | { kind: 'ready'; connections: { id: string; provider: string; status: string }[] }
  >({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const refresh = () => setAttempt((value) => value + 1);

  useEffect(() => {
    let active = true;
    let sequence = 0;
    async function load() {
      const current = ++sequence;
      try {
        const { data, error } = await supabase.rpc('get_mcp_feeding_connection_status', { target_baby_id: babyId });
        if (error) throw error;
        if (active && current === sequence) setSnapshot({ kind: 'ready', connections: data });
      } catch {
        if (active && current === sequence) setSnapshot({ kind: 'error' });
      }
    }

    void load();
    const onVisible = () => { if (!document.hidden) void load(); };
    const appState = Platform.OS === 'web' ? undefined :
      AppState.addEventListener('change', (state) => { if (state === 'active') void load(); });
    if (Platform.OS === 'web') {
      window.addEventListener('focus', onVisible);
      document.addEventListener('visibilitychange', onVisible);
    }
    const interval = setInterval(() => {
      if (Platform.OS === 'web' ? !document.hidden : AppState.currentState === 'active') void load();
    }, 30_000);
    return () => {
      active = false;
      clearInterval(interval);
      appState?.remove();
      if (Platform.OS === 'web') {
        window.removeEventListener('focus', onVisible);
        document.removeEventListener('visibilitychange', onVisible);
      }
    };
  }, [babyId, attempt]);

  return { snapshot, refresh };
}
