import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

import { nativeCalendarReturnUrl, parseNativeCalendarReturn } from '../src/features/google-calendar/domain/parse-native-calendar-return';

const state = '00000000-0000-0000-0000-000000000001';
const html = readFileSync(new URL('../public/calendar-native-return.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';

function visit(search: string) {
  if (!script) throw new Error('Missing Calendar return script');
  const replace = vi.fn<(url: string) => void>();
  const replaceState = vi.fn();
  const link = { href: nativeCalendarReturnUrl };
  runInNewContext(script, {
    URL,
    URLSearchParams,
    location: { search, pathname: '/calendar-native-return.html', replace },
    history: { replaceState },
    document: { getElementById: () => link },
  });
  return { replace, replaceState, link };
}

describe('Calendar HTTPS handoff page', () => {
  it('clears the browser query and hands the authorized code to Niduna', () => {
    const { replace, replaceState, link } = visit(`?state=${state}&code=a%2Fb&redirect_uri=https://example.com`);
    expect(replaceState).toHaveBeenCalledWith(null, '', '/calendar-native-return.html');
    expect(replace).toHaveBeenCalledWith(link.href);
    expect(parseNativeCalendarReturn(link.href, state)).toBe('a/b');
    expect(link.href).not.toContain('example.com');
  });

  it('handles denial and does not forward data without a valid state', () => {
    const denied = visit(`?state=${state}&error=access_denied`);
    expect(parseNativeCalendarReturn(denied.link.href, state)).toBeNull();
    expect(visit('?state=invalid&code=secret').replace).not.toHaveBeenCalled();
  });
});
