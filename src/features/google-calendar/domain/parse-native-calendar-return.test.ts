import { describe, expect, it } from 'vitest';

import { nativeCalendarReturnUrl, parseNativeCalendarReturn } from './parse-native-calendar-return';

describe('native Calendar authorization return', () => {
  const suffix = '?feedingCalendar=return&state=state-1';
  const base = nativeCalendarReturnUrl + suffix;

  it('returns the Google code only for the matching transaction', () => {
    expect(parseNativeCalendarReturn(base + '&code=abc%2F123', 'state-1')).toBe('abc/123');
    expect(() => parseNativeCalendarReturn(base + '&code=abc', 'other')).toThrow();
    expect(() => parseNativeCalendarReturn('https://app.niduna.com/settings' + suffix + '&code=abc', 'state-1')).toThrow();
    expect(() => parseNativeCalendarReturn(base, 'state-1')).toThrow();
  });

  it('handles denial without attempting to exchange a code', () => {
    expect(parseNativeCalendarReturn(base + '&error=not_authorized', 'state-1')).toBeNull();
  });
});
