export const nativeCalendarReturnUrl = 'niduna:///settings';

export function parseNativeCalendarReturn(url: string, expectedState: string) {
  const parsed = new URL(url);
  if (`${parsed.protocol}//${parsed.host}${parsed.pathname}` !== nativeCalendarReturnUrl
    || parsed.searchParams.get('feedingCalendar') !== 'return'
    || parsed.searchParams.get('state') !== expectedState) throw new Error('invalid_calendar_return');

  if (parsed.searchParams.has('error')) return null;
  const code = parsed.searchParams.get('code');
  if (!code || code.length > 2048) throw new Error('invalid_calendar_code');
  return code;
}
