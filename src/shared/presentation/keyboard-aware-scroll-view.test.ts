import { isValidElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { KeyboardAwareScrollView } from './keyboard-aware-scroll-view';

const { platform } = vi.hoisted(() => ({ platform: { OS: 'web' } }));
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useCallback: (callback: unknown) => callback,
  useEffect: () => undefined,
  useRef: (current: unknown) => ({ current }),
}));
vi.mock('@/shared/presentation/theme', () => ({ spacing: { xl: 24 } }));
vi.mock('react-native', () => ({
  Platform: platform,
  ScrollView: () => null,
}));

function readDismissMode(props: Parameters<typeof KeyboardAwareScrollView>[0] = {}) {
  const { children } = KeyboardAwareScrollView(props).props;
  if (!isValidElement<{ keyboardDismissMode: string }>(children)) {
    throw new Error('Expected the scroll view');
  }
  return children.props.keyboardDismissMode;
}

describe('KeyboardAwareScrollView', () => {
  it('keeps focus during browser scrolling even when callers request dismissal', () => {
    platform.OS = 'web';
    expect(readDismissMode({ keyboardDismissMode: 'on-drag' })).toBe('none');
  });

  it('preserves the native defaults and caller overrides', () => {
    platform.OS = 'android';
    expect(readDismissMode()).toBe('on-drag');
    platform.OS = 'ios';
    expect(readDismissMode()).toBe('interactive');
    expect(readDismissMode({ keyboardDismissMode: 'none' })).toBe('none');
  });
});
