import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

// Keep in sync with --niduna-overlay-exit in global.css.
const exitDurationMs = 150;

export function useWebModalPresence(visible: boolean, enabled: boolean) {
  const animateOnWeb = enabled && Platform.OS === 'web';
  const [retained, setRetained] = useState(false);

  if (animateOnWeb && visible && !retained) {
    setRetained(true);
  }

  useEffect(() => {
    if (!animateOnWeb || visible || !retained) return;

    const timeout = setTimeout(() => setRetained(false), exitDurationMs);
    return () => clearTimeout(timeout);
  }, [animateOnWeb, retained, visible]);

  return {
    animateOnWeb,
    mounted: visible || (animateOnWeb && retained),
  };
}
