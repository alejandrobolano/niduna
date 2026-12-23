import { describe, expect, it } from 'vitest';

import { parseAuthLink } from '../../auth/infrastructure/auth-link';

describe('Google Calendar authorization return', () => {
  it('does not send the Google code to the Niduna sign-in service', () => {
    expect(parseAuthLink('https://dev.niduna.com/settings?feedingCalendar=return&code=google-code&state=state').code).toBeUndefined();
  });

  it('still recognizes an ordinary email sign-in code', () => {
    expect(parseAuthLink('https://dev.niduna.com/?code=login-code').code).toBe('login-code');
  });
});
