import { describe, expect, it } from 'vitest';

import {
  getFeedingCalendarCredentials,
  getFeedingCalendarEnvironment,
  resolveFeedingCalendarRequestEnvironment,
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

  it('only accepts supported originless calls with an explicit, valid environment', () => {
    for (const action of ['status', 'sync', 'retention', 'disconnect', 'begin-native', 'finish-native']) {
      expect(resolveFeedingCalendarRequestEnvironment(null, action, 'development')).toBe('development');
      expect(resolveFeedingCalendarRequestEnvironment(null, action, 'production')).toBe('production');
      expect(resolveFeedingCalendarRequestEnvironment(null, action, undefined)).toBeUndefined();
    }
    for (const action of ['begin', 'finish', 'worker', undefined]) {
      expect(resolveFeedingCalendarRequestEnvironment(null, action, 'production')).toBeUndefined();
    }
    expect(resolveFeedingCalendarRequestEnvironment(null, 'status', 'staging')).toBeUndefined();
  });

  it('uses the allowed browser origin instead of any environment in the request', () => {
    expect(resolveFeedingCalendarRequestEnvironment('https://dev.niduna.com', 'begin', 'production')).toBe('development');
    expect(resolveFeedingCalendarRequestEnvironment('https://app.niduna.com', 'finish', 'development')).toBe('production');
    expect(resolveFeedingCalendarRequestEnvironment('https://app.niduna.com', 'finish-native', 'production')).toBeUndefined();
    expect(resolveFeedingCalendarRequestEnvironment('https://example.org', 'status', 'production')).toBeUndefined();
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
