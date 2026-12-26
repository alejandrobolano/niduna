export const feedingCalendarOrigins = {
  development: 'https://dev.niduna.com',
  production: 'https://app.niduna.com',
} as const;

export type FeedingCalendarEnvironment = keyof typeof feedingCalendarOrigins;

export function getFeedingCalendarEnvironment(origin: string | null): FeedingCalendarEnvironment | undefined {
  if (origin === feedingCalendarOrigins.development) return 'development';
  if (origin === feedingCalendarOrigins.production) return 'production';
}

export function resolveFeedingCalendarRequestEnvironment(
  origin: string | null,
  action: unknown,
  requestedEnvironment: unknown,
): FeedingCalendarEnvironment | undefined {
  if (origin !== null) {
    if (action === 'begin-native' || action === 'finish-native') return undefined;
    return getFeedingCalendarEnvironment(origin);
  }

  // Originless clients can manage existing links, but OAuth stays in the web flow.
  switch (action) {
    case 'status':
    case 'sync':
    case 'retention':
    case 'disconnect':
    case 'begin-native':
    case 'finish-native':
      return requestedEnvironment === 'development' || requestedEnvironment === 'production'
        ? requestedEnvironment : undefined;
  }
}

export const feedingCalendarCallbackPath = '/settings?feedingCalendar=return';
export const nativeFeedingCalendarCallbackPath = '/calendar-native-return.html';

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
