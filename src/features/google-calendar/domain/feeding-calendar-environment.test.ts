import { describe, expect, it } from 'vitest';

import {
  getFeedingCalendarCredentials,
  getFeedingCalendarEnvironment,
} from '../../../../supabase/functions/_shared/feeding-calendar-environment';

describe('Google Calendar deployment isolation', () => {
  const dev = {
    FEEDING_CALENDAR_ENABLED: 'true',
    FEEDING_CALENDAR_GOOGLE_CLIENT_ID: 'dev-client',
    FEEDING_CALENDAR_GOOGLE_CLIENT_SECRET: 'dev-secret',
  };
  const prod = {
    FEEDING_CALENDAR_ENABLED_PROD: 'true',
    FEEDING_CALENDAR_GOOGLE_CLIENT_ID_PROD: 'prod-client',
    FEEDING_CALENDAR_GOOGLE_CLIENT_SECRET_PROD: 'prod-secret',
  };
  const reader = (settings: Record<string, string>) => (key: string) => settings[key];

  it('accepts only the two exact web origins', () => {
    expect(getFeedingCalendarEnvironment('https://dev.niduna.com')).toBe('development');
    expect(getFeedingCalendarEnvironment('https://app.niduna.com')).toBe('production');
    expect(getFeedingCalendarEnvironment('https://app.niduna.com.example.org')).toBeUndefined();
    expect(getFeedingCalendarEnvironment(null)).toBeUndefined();
  });

  it('keeps pilot credentials and never falls back to them for production', () => {
    expect(getFeedingCalendarCredentials('development', reader(dev))).toEqual({
      clientId: 'dev-client', clientSecret: 'dev-secret',
    });
    expect(getFeedingCalendarCredentials('production', reader(dev))).toBeUndefined();
    expect(getFeedingCalendarCredentials('production', reader({ ...dev, ...prod }))).toEqual({
      clientId: 'prod-client', clientSecret: 'prod-secret',
    });
    expect(getFeedingCalendarCredentials('production', reader({
      ...dev, ...prod, FEEDING_CALENDAR_GOOGLE_CLIENT_ID_PROD: 'dev-client',
    }))).toBeUndefined();
    expect(getFeedingCalendarCredentials('production', reader({
      ...dev, ...prod, FEEDING_CALENDAR_ENABLED_PROD: 'false',
    }))).toBeUndefined();
  });
});
