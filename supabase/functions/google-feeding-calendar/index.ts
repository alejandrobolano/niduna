import { createClient } from 'npm:@supabase/supabase-js@2.110.8';

import { getDesiredFeedingCalendarEvent, shouldRemoveFeedingCalendarEvent } from '../_shared/feeding-calendar-event.ts';
import { feedingCalendarCallbackPath, feedingCalendarOrigins, getFeedingCalendarCredentials, getFeedingCalendarEnvironment, nativeFeedingCalendarCallbackPath, resolveFeedingCalendarRequestEnvironment } from '../_shared/feeding-calendar-environment.ts';
import type { FeedingCalendarEnvironment } from '../_shared/feeding-calendar-environment.ts';

const scope = 'https://www.googleapis.com/auth/calendar.app.created';
const discoveryScope = 'https://www.googleapis.com/auth/calendar.calendarlist.readonly';
const googleApi = 'https://www.googleapis.com/calendar/v3';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const pkceVerifier = /^[a-zA-Z0-9._~-]{43,128}$/;

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
const credentialsFor = (environment: FeedingCalendarEnvironment) =>
  getFeedingCalendarCredentials(environment, (key) => Deno.env.get(key));
type Credentials = NonNullable<ReturnType<typeof credentialsFor>>;
type GoogleEvent = NonNullable<ReturnType<typeof getDesiredFeedingCalendarEvent>>;
type Link = { link_id: string; lease_id: string; calendar_id: string | null; refresh_token: string; cleanup: boolean };
type EventRow = { baby_id: string; event_id: string; payload: GoogleEvent | null };
type BabyRow = { baby_id: string; label: string; last_feeding: string | null; feeding_count: number; average_interval: number | null };
type OAuthOwner = { user_id: string; family_id: string };
type Token = { access_token?: string; refresh_token?: string; scope?: string; error?: string };

class SyncError extends Error {
  constructor(readonly status: number, readonly reconnect = false, readonly step = 'reconcile', readonly reason = 'unknown') { super('calendar_sync_failed'); }
}

Deno.serve(async (request) => {
  const url = new URL(request.url);
  const isWorker = url.searchParams.get('worker') === '1';
  const workerKey = Deno.env.get('FEEDING_CALENDAR_WORKER_SECRET');
  const projectUrl = Deno.env.get('SUPABASE_URL');
  const serverKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const origin = request.headers.get('Origin');
  const environment = getFeedingCalendarEnvironment(origin);
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    ...(environment && origin ? { 'Access-Control-Allow-Origin': origin } : {}), 'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', Vary: 'Origin' };
  const response = (data: unknown, status = 200) => Response.json(data, { status, headers });

  if (origin && !environment) return response({ error: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (!projectUrl || !serverKey || !anonKey || !workerKey) return response({ error: 'unavailable' }, 503);

  const server = createClient(projectUrl, serverKey, { auth: { persistSession: false, autoRefreshToken: false } });
  async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await server.rpc(name, args);
    if (error) throw new SyncError(500, false, name, /^[A-Z0-9]{5,8}$/.test(error.code) ? error.code : 'unknown');
    return data as T;
  }

  async function token(credentials: Credentials, values: Record<string, string>) {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', body: new URLSearchParams({ client_id: credentials.clientId, client_secret: credentials.clientSecret, ...values }),
      signal: AbortSignal.timeout(6000),
    });
    const data: Token = await res.json();
    if (!res.ok || !data.access_token) throw new SyncError(res.status, data.error === 'invalid_grant', 'google_token', data.error === 'invalid_grant' ? 'invalid_grant' : 'token_error');
    return data;
  }

  async function google(access: string, path: string, method: string, payload?: object) {
    return await fetch(googleApi + path, { method,
      headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
      body: payload ? JSON.stringify(payload) : undefined, signal: AbortSignal.timeout(5000) });
  }

  async function sync(link: Link, credentials: Credentials, target: FeedingCalendarEnvironment) {
    const lease = { link: link.link_id, claim: link.lease_id };
    const maintain = (action: string, remote_calendar?: string) =>
      rpc<boolean>('feeding_calendar_maintain', { ...lease, action, ...(remote_calendar ? { remote_calendar } : {}) });
    const readEvents = (action: string, baby?: string, event_payload?: GoogleEvent) =>
      rpc<EventRow[]>('feeding_calendar_event_rows', { ...lease, action, ...(baby ? { baby } : {}),
        ...(event_payload ? { event_payload } : {}) });
    try {
      let access: string;
      try {
        access = (await token(credentials, { grant_type: 'refresh_token', refresh_token: link.refresh_token })).access_token!;
      } catch (error) {
        if (link.cleanup && error instanceof SyncError && error.reconnect) { await maintain('forget'); return; }
        throw error;
      }
      let calendar = link.calendar_id;
      if (link.cleanup) {
        const rows = await readEvents('list');
        for (const row of rows) {
          if (calendar) {
            const res = await google(access, '/calendars/' + encodeURIComponent(calendar) + '/events/' + row.event_id.replaceAll('-', ''), 'DELETE');
            if (!res.ok && res.status !== 404 && res.status !== 410) throw new SyncError(res.status);
          }
          await readEvents('remove', row.baby_id);
        }
        await maintain('forget');
        return;
      }

      const deadline = Date.now() + 38_000;
      const requireTime = () => { if (Date.now() > deadline) throw new SyncError(503); };
      const babies = await rpc<BabyRow[]>('feeding_calendar_snapshot', lease);
      const desired = new Map<string, GoogleEvent>();
      const now = new Date();
      for (const baby of babies) {
        const event = getDesiredFeedingCalendarEvent({
          latestFeedingAt: baby.last_feeding ?? undefined,
          averageIntervalMinutes: baby.average_interval ?? undefined,
          feedingCount: baby.feeding_count,
        }, baby.label, now);
        if (event) desired.set(baby.baby_id, event);
      }

      if (!calendar && desired.size > 0) {
        const marker = 'Niduna integration ' + link.link_id;
        const list = await google(access, '/users/me/calendarList?maxResults=250', 'GET');
        // A calendar may already exist if the previous sync stopped after Google created it.
        if (!list.ok) throw new SyncError(list.status, false, 'google_calendar_list');
        let page: { items?: { id: string; description?: string }[]; nextPageToken?: string } = await list.json();
        while (true) {
          requireTime();
          calendar = page.items?.find((item) => item.description === marker)?.id ?? null;
          if (calendar || !page.nextPageToken) break;
          const next = await google(access, '/users/me/calendarList?maxResults=250&pageToken=' + encodeURIComponent(page.nextPageToken), 'GET');
          if (!next.ok) throw new SyncError(next.status);
          page = await next.json();
        }
        if (!calendar) {
          const res = await google(access, '/calendars', 'POST', { summary: target === 'development' ? 'Niduna (dev)' : 'Niduna', description: marker });
          if (!res.ok) throw new SyncError(res.status, false, 'google_calendar_create');
          calendar = (await res.json() as { id: string }).id;
        }
        if (!calendar || !await maintain('calendar', calendar)) throw new SyncError(500);
      }
      if (!calendar) { await maintain('success'); return; }

      const eventsPath = '/calendars/' + encodeURIComponent(calendar) + '/events';
      const rows = await readEvents('list');
      const retained = rows.some((row) => row.payload && !desired.has(row.baby_id))
        ? new Set((await rpc<{ baby_id: string }[]>('feeding_calendar_retained_babies', lease)).map((row) => row.baby_id))
        : new Set<string>();
      for (const row of rows) {
        requireTime();
        if (!shouldRemoveFeedingCalendarEvent(desired.has(row.baby_id), retained.has(row.baby_id),
          row.payload?.end.dateTime, now)) continue;
        const res = await google(access, eventsPath + '/' + row.event_id.replaceAll('-', ''), 'DELETE');
        if (!res.ok && res.status !== 404 && res.status !== 410) throw new SyncError(res.status);
        await readEvents('remove', row.baby_id);
      }

      for (const [baby, event] of desired) {
        requireTime();
        const row = rows.find((item) => item.baby_id === baby) ?? (await readEvents('reserve', baby))[0];
        if (!row) throw new SyncError(500);
        if (row.payload && row.payload.summary === event.summary && row.payload.description === event.description &&
            row.payload.start.dateTime === event.start.dateTime && row.payload.end.dateTime === event.end.dateTime) continue;
        const id = row.event_id.replaceAll('-', '');
        let res = row.payload ? await google(access, eventsPath + '/' + id, 'PATCH', event)
          : await google(access, eventsPath, 'POST', { ...event, id });
        if (res.status === 409) res = await google(access, eventsPath + '/' + id, 'PATCH', event);
        if (res.status === 404 || res.status === 410) {
          const check = await google(access, '/calendars/' + encodeURIComponent(calendar), 'GET');
          if (check.status === 404 || check.status === 410) {
            await maintain('calendar');
            for (const old of await readEvents('list')) await readEvents('remove', old.baby_id);
            throw new SyncError(503);
          }
          if (row.payload) {
            // Google keeps deleted event identifiers as tombstones; reserve a fresh one.
            await readEvents('remove', baby);
            throw new SyncError(503);
          }
        }
        if (!res.ok) throw new SyncError(res.status);
        await readEvents('confirm', baby, event);
      }
      await maintain('success');
    } catch (error) {
      // App state, tokens and provider payloads must not be written to logs.
      const known = error instanceof SyncError ? error : undefined;
      console.warn('feeding_calendar_sync_failed', JSON.stringify({
        step: known?.step ?? 'transport', status: known?.status ?? 0, reason: known?.reason ?? 'unknown',
      }));
      await maintain(known?.reconnect && !link.cleanup ? 'reconnect' : 'retry');
      return false;
    }
  }

  if (isWorker) {
    if (request.method !== 'POST' || request.headers.get('X-Niduna-Worker') !== workerKey) return response({ error: 'forbidden' }, 403);
    try {
      const targets = ['development', 'production'] as const;
      const batches = await Promise.all(targets.map(async (target) => {
        const credentials = credentialsFor(target);
        if (!credentials) return [];
        const links = await rpc<Link[]>('feeding_calendar_claim', { target_environment: target });
        return Promise.all(links.map((link) => sync(link, credentials, target)));
      }));
      const results = batches.flat();
      const failed = results.filter((result) => result === false).length;
      return response({ processed: results.length, failed }, failed ? 502 : 200);
    } catch { return response({ error: 'sync_failed' }, 500); }
  }

  if (request.method !== 'POST') return response({ error: 'forbidden' }, 403);
  const bearer = request.headers.get('Authorization');
  if (!bearer?.startsWith('Bearer ')) return response({ error: 'unauthorized' }, 401);
  try {
    const auth = createClient(projectUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error } = await auth.auth.getUser(bearer.slice(7));
    if (error || !user || user.is_anonymous) return response({ error: 'unauthorized' }, 401);
    const raw = await request.text();
    if (raw.length > 4096) return response({ error: 'invalid' }, 400);
    const { familyId, action, state, code, keepExpiredEvent, verifier, environment: requestedEnvironment } = JSON.parse(raw);
    const target = resolveFeedingCalendarRequestEnvironment(origin, action, requestedEnvironment);
    if (!target) return response({ error: 'forbidden' }, 403);
    const credentials = credentialsFor(target);
    if (!credentials) return response({ error: 'unavailable' }, 503);
    const nativeOAuth = action === 'begin-native' || action === 'finish-native';
    const callback = feedingCalendarOrigins[target] + (nativeOAuth ? nativeFeedingCalendarCallbackPath : feedingCalendarCallbackPath);
    const environmentArgs = { target_environment: target };
    if (action === 'finish' || action === 'finish-native') {
      if (typeof state !== 'string' || !uuid.test(state) || typeof code !== 'string' || !code || code.length > 2048)
        return response({ error: 'invalid' }, 400);
      if (nativeOAuth && (typeof verifier !== 'string' || !pkceVerifier.test(verifier)))
        return response({ error: 'invalid' }, 400);
      const [owner] = await rpc<OAuthOwner[]>('feeding_calendar_consume', { ...environmentArgs, oauth_state: state, actor: user.id });
      if (!owner) return response({ error: 'invalid' }, 400);
      const data = await token(credentials, { grant_type: 'authorization_code', code, redirect_uri: callback,
        ...(nativeOAuth ? { code_verifier: verifier } : {}) });
      const granted = data.scope?.split(' ') ?? [];
      if (!data.refresh_token || !granted.includes(scope) || !granted.includes(discoveryScope))
        return response({ error: 'permissions_required' }, 400);
      const saved = await rpc<boolean>('feeding_calendar_save', {
        ...environmentArgs, actor: user.id, family: owner.family_id, refresh_token: data.refresh_token,
      });
      return response(saved ? { status: 'active' } : { error: 'cannot_link' }, saved ? 200 : 409);
    }
    if (typeof familyId !== 'string' || !uuid.test(familyId) || !['status', 'begin', 'begin-native', 'disconnect', 'sync', 'retention'].includes(action)) {
      return response({ error: 'invalid' }, 400);
    }
    if (action === 'retention') {
      if (typeof keepExpiredEvent !== 'boolean') return response({ error: 'invalid' }, 400);
      const preference = await rpc<boolean | null>('feeding_calendar_retention_preference',
        { ...environmentArgs, actor: user.id, family: familyId, keep_expired: keepExpiredEvent });
      return preference === null ? response({ error: 'cannot_update_retention' }, 403)
        : response({ keepExpiredEvent: preference });
    }
    const result = await rpc<{ status?: string; state?: string; syncRequestedAt?: string } | null>('feeding_calendar_connection',
      { ...environmentArgs, actor: user.id, family: familyId, action: action === 'begin-native' ? 'begin' : action });
    if (!result) return response({ error: 'forbidden' }, 403);
    if (action === 'sync') return response(result, result.syncRequestedAt ? 202 : 409);
    if (action === 'status' && result.status === 'active') {
      const preference = await rpc<boolean | null>('feeding_calendar_retention_preference',
        { ...environmentArgs, actor: user.id, family: familyId });
      return response({ ...result, keepExpiredEvent: preference });
    }
    if ((action !== 'begin' && action !== 'begin-native') || !result.state) return response(result);
    const googleUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    googleUrl.search = new URLSearchParams({
      client_id: credentials.clientId, redirect_uri: callback, response_type: 'code', access_type: 'offline',
      prompt: 'consent', scope: scope + ' ' + discoveryScope, state: result.state,
    }).toString();
    if (nativeOAuth) {
      const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
      const challenge = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
      googleUrl.searchParams.set('code_challenge', base64Url(new Uint8Array(challenge)));
      googleUrl.searchParams.set('code_challenge_method', 'S256');
      return response({ authorizeUrl: googleUrl.href, state: result.state, verifier });
    }
    return response({ authorizeUrl: googleUrl.href, state: result.state });
  } catch { return response({ error: 'failed' }, 503); }
});
