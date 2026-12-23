export const feedingCalendarOrigins = {
  development: 'https://dev.niduna.com',
  production: 'https://app.niduna.com',
} as const;

export type FeedingCalendarEnvironment = keyof typeof feedingCalendarOrigins;

export function getFeedingCalendarEnvironment(origin: string | null): FeedingCalendarEnvironment | undefined {
  if (origin === feedingCalendarOrigins.development) return 'development';
  if (origin === feedingCalendarOrigins.production) return 'production';
}

export const feedingCalendarCallbackPath = '/settings?feedingCalendar=return';

export function getFeedingCalendarCredentials(
  environment: FeedingCalendarEnvironment,
  read: (key: string) => string | undefined,
) {
  const suffix = environment === 'production' ? '_PROD' : '';
  if (read('FEEDING_CALENDAR_ENABLED' + suffix) !== 'true') return undefined;
  const clientId = read('FEEDING_CALENDAR_GOOGLE_CLIENT_ID' + suffix);
  const clientSecret = read('FEEDING_CALENDAR_GOOGLE_CLIENT_SECRET' + suffix);
  if (!clientId || !clientSecret) return undefined;
  if (environment === 'production' && clientId === read('FEEDING_CALENDAR_GOOGLE_CLIENT_ID')) return undefined;
  return { clientId, clientSecret };
}
