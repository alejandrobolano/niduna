import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { KeyboardAwareScrollView } from './keyboard-aware-scroll-view';

const { platform } = vi.hoisted(() => ({ platform: { OS: 'web' } }));
vi.mock('@/shared/presentation/theme', () => ({ spacing: { xl: 24 } }));
vi.mock('react-native', () => ({
  Platform: platform,
  ScrollView: ({ keyboardDismissMode }: { keyboardDismissMode: string }) =>
    keyboardDismissMode,
}));

describe('KeyboardAwareScrollView', () => {
  it('keeps focus during browser scrolling even when callers request dismissal', () => {
    platform.OS = 'web';
    expect(renderToStaticMarkup(createElement(KeyboardAwareScrollView, {
      keyboardDismissMode: 'on-drag',
    }))).toBe('none');
  });

  it('preserves the native defaults and caller overrides', () => {
    platform.OS = 'android';
    expect(renderToStaticMarkup(createElement(KeyboardAwareScrollView))).toBe('on-drag');
    platform.OS = 'ios';
    expect(renderToStaticMarkup(createElement(KeyboardAwareScrollView))).toBe('interactive');
    expect(renderToStaticMarkup(createElement(KeyboardAwareScrollView, {
      keyboardDismissMode: 'none',
    }))).toBe('none');
  });
});
