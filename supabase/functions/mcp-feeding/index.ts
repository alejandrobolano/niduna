import { createClient } from 'npm:@supabase/supabase-js@2.110.8';
import {
  careHistoryDescription, createCareHistoryResult, createFeedingRhythmResult, createLatestFeedingResult,
  feedingRhythmDescription, latestFeedingDescription,
} from '../_shared/mcp-feeding-result.ts';

const legacyScope = 'feeding:latest';
const historyScope = 'care:history';
const historyInputSchema = {
  type: 'object',
  properties: {
    from: { type: 'string', format: 'date-time', description: 'Inicio incluido, con zona horaria.' },
    to: { type: 'string', format: 'date-time', description: 'Fin excluido, con zona horaria.' },
  },
  required: ['from', 'to'],
  additionalProperties: false,
};
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const pkcePattern = /^[A-Za-z0-9_-]{43}$/;
const verifierPattern = /^[A-Za-z0-9._~-]{43,128}$/;
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const versions = ['2025-11-25', '2025-06-18', '2025-03-26'];
const encoder = new TextEncoder();
const noCache = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const chatgptClient = 'https://chatgpt.com/oauth/client.json';
const chatgptRedirect = 'https://chatgpt.com/connector_platform_oauth_redirect';
const museRedirects = ['https://agent.meta.ai/api/hatch/oauth/callback', 'https://muse.ai/api/hatch/oauth/callback'];

function json(value: unknown, status = 200, headers: HeadersInit = {}) {
  return Response.json(value, { status, headers: { ...noCache, ...headers } });
}

function token() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function digest(value: string) {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function timestamp(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) ? milliseconds : undefined;
}

function clients() {
  return (['chatgpt', 'muse'] as const).flatMap((provider) => {
    const prefix = `NIDUNA_MCP_${provider.toUpperCase()}`;
    const id = Deno.env.get(`${prefix}_CLIENT_ID`);
    const redirect = Deno.env.get(`${prefix}_REDIRECT_URI`);
    return id && redirect && redirect.startsWith('https://') ? [{ provider, id, redirect }] : [];
  });
}

Deno.serve(async (request) => {
  const issuer = Deno.env.get('NIDUNA_MCP_ISSUER')?.replace(/\/$/, '');
  const consent = Deno.env.get('NIDUNA_MCP_CONSENT_URL');
  if (Deno.env.get('NIDUNA_MCP_FEEDING_ENABLED') !== 'true' || !issuer?.startsWith('https://') ||
      !consent?.startsWith('https://')) return json({ error: 'unavailable' }, 404);
  const historyEnabled = issuer === 'https://dev.niduna.com/mcp' &&
    consent === 'https://dev.niduna.com/settings';
  const scope = historyEnabled ? historyScope : legacyScope;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/(?:functions\/v1\/)?mcp-feeding(?=\/|$)/, '');
  const appOrigin = new URL(consent).origin;
  const origin = request.headers.get('Origin');
  if (origin && (origin !== appOrigin || route !== '/approve')) return json({ error: 'forbidden' }, 403);
  const cors = origin ? {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  } : undefined;
  if (request.method === 'OPTIONS' && cors) return new Response(null, { status: 204, headers: cors });
  const resource = issuer;
  const resourceMetadata = `${new URL(issuer).origin}/.well-known/oauth-protected-resource/mcp`;
  const configured = [
    { provider: 'chatgpt', id: chatgptClient, redirect: chatgptRedirect },
    ...museRedirects.map((redirect, index) => ({ provider: 'muse', id: `niduna-muse-preview-${index}`, redirect })),
    ...clients(),
  ];
  const unavailable = () => json({ error: 'unavailable' }, 503, cors);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const userKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serverKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !userKey || !serverKey || !configured.length) return unavailable();
  const auth = { persistSession: false, autoRefreshToken: false };
  const server = createClient(supabaseUrl, serverKey, { auth });

  if (request.method === 'GET') {
    if (route === '/.well-known/oauth-protected-resource/mcp') {
      return json({ resource, authorization_servers: [issuer], scopes_supported: [scope], bearer_methods_supported: ['header'] });
    }
    if (route === '/.well-known/oauth-authorization-server') {
      return json({
        issuer, authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token`,
        registration_endpoint: `${issuer}/register`, client_id_metadata_document_supported: true,
        scopes_supported: [scope], response_types_supported: ['code'],
        grant_types_supported: ['authorization_code'], code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'], authorization_response_iss_parameter_supported: true,
      });
    }
    if (route === '/authorize') {
      const p = url.searchParams;
      const client = configured.find(({ id, redirect }) => p.get('client_id') === id && p.get('redirect_uri') === redirect);
      if (!client || p.get('resource') !== resource || p.get('response_type') !== 'code' ||
          p.get('scope') !== scope || p.get('code_challenge_method') !== 'S256' ||
          !pkcePattern.test(p.get('code_challenge') ?? '') ||
          !p.get('state') || p.get('state')!.length > 512) return json({ error: 'invalid_request' }, 400);
      const destination = new URL(consent);
      for (const name of ['client_id', 'redirect_uri', 'code_challenge', 'state']) {
        destination.searchParams.set(name, p.get(name) ?? '');
      }
      destination.searchParams.set('provider', client.provider);
      destination.searchParams.set('scope', scope);
      return new Response(null, { status: 302, headers: { ...noCache, Location: destination.href, 'Referrer-Policy': 'no-referrer' } });
    }
    return json({ error: 'not_found' }, route === '/mcp' ? 405 : 404);
  }
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors);
  if (!(url.pathname.length < 2048) || Number(request.headers.get('Content-Length') ?? 0) > 8192) {
    return json({ error: 'invalid_request' }, 413, cors);
  }
  const raw = await request.text();
  if (raw.length > 8192) return json({ error: 'invalid_request' }, 413, cors);

  if (route === '/register') {
    let b: unknown;
    try { b = JSON.parse(raw); } catch { return json({ error: 'invalid_client_metadata' }, 400); }
    if (!record(b) || !Array.isArray(b.redirect_uris) || !b.redirect_uris.length ||
        !b.redirect_uris.every((uri) => museRedirects.includes(uri)) ||
        (b.token_endpoint_auth_method !== undefined && b.token_endpoint_auth_method !== 'none')) {
      return json({ error: 'invalid_client_metadata' }, 400);
    }
    const redirect = b.redirect_uris[0];
    return json({
      client_id: `niduna-muse-preview-${museRedirects.indexOf(redirect)}`, redirect_uris: [redirect],
      token_endpoint_auth_method: 'none', grant_types: ['authorization_code'], response_types: ['code'],
      scope,
    }, 201);
  }

  if (route === '/approve') {
    const bearer = request.headers.get('Authorization');
    if (!bearer?.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401, cors);
    let b: unknown;
    try { b = JSON.parse(raw); } catch { return json({ error: 'invalid_request' }, 400, cors); }
    if (!record(b)) return json({ error: 'invalid_request' }, 400, cors);
    const client = configured.find(({ id, redirect, provider }) =>
      b.client_id === id && b.redirect_uri === redirect && b.provider === provider);
    if (!client || typeof b.challenge !== 'string' || !pkcePattern.test(b.challenge) ||
        typeof b.state !== 'string' || !b.state || b.state.length > 512 ||
        typeof b.familyId !== 'string' || !uuidPattern.test(b.familyId) ||
        typeof b.babyId !== 'string' || !uuidPattern.test(b.babyId)) return json({ error: 'invalid_request' }, 400, cors);
    const user = createClient(supabaseUrl, userKey, { auth, global: { headers: { Authorization: bearer } } });
    const { data: identity, error: authError } = await user.auth.getUser(bearer.slice(7));
    if (authError || !identity.user || identity.user.is_anonymous) return json({ error: 'unauthorized' }, 401, cors);
    if (b.scope !== scope && (historyEnabled || b.scope !== undefined)) return json({ error: 'invalid_scope' }, 400, cors);
    const code = token();
    const args = {
      target_family_id: b.familyId, target_baby_id: b.babyId, target_provider: client.provider,
      hash: await digest(code), client: client.id, redirect: client.redirect, pkce: b.challenge,
    };
    const { data, error } = historyEnabled
      ? await server.rpc('issue_mcp_care_history_code', { ...args, actor_id: identity.user.id })
      : await user.rpc('issue_mcp_feeding_code', args);
    if (error || (historyEnabled && data !== true)) return json({ error: 'cannot_connect' }, 409, cors);
    const callback = new URL(client.redirect);
    callback.searchParams.set('code', code);
    callback.searchParams.set('state', b.state);
    callback.searchParams.set('iss', issuer);
    return json({ redirect: callback.href }, 200, cors);
  }

  if (route === '/token') {
    const p = new URLSearchParams(raw);
    const client = configured.find(({ id, redirect }) => p.get('client_id') === id && p.get('redirect_uri') === redirect);
    const code = p.get('code') ?? '';
    const verifier = p.get('code_verifier') ?? '';
    if (!client || p.get('grant_type') !== 'authorization_code' || p.get('resource') !== resource ||
        !pkcePattern.test(code) || !verifierPattern.test(verifier)) return json({ error: 'invalid_grant' }, 400);
    const access = token();
    const { data, error } = await server.rpc(historyEnabled ? 'exchange_mcp_care_history_code' : 'exchange_mcp_feeding_code', {
      code_digest: await digest(code), client: client.id, redirect: client.redirect,
      pkce: await digest(verifier), token_digest: await digest(access),
    });
    if (error) return unavailable();
    if (data !== true) return json({ error: 'invalid_grant' }, 400);
    return json({ access_token: access, token_type: 'Bearer', expires_in: 3600, scope });
  }
  if (route !== '/mcp') return json({ error: 'not_found' }, 404);
  const unauthorized = () => json({ error: 'unauthorized' }, 401, {
    'WWW-Authenticate': `Bearer resource_metadata="${resourceMetadata}", scope="${scope}"`,
  });
  const bearer = request.headers.get('Authorization') ?? '';
  if (!bearer.startsWith('Bearer ') || !pkcePattern.test(bearer.slice(7))) return unauthorized();
  const tokenDigest = await digest(bearer.slice(7));
  const readHistory = (kind: string, from: string | null = null, to: string | null = null) =>
    server.rpc('read_mcp_care_history_token', {
      token_digest: tokenDigest, request_kind: kind, from_time: from, to_time: to,
    }).maybeSingle();
  const historyAccess = historyEnabled ? await readHistory('check') : undefined;
  if (historyAccess?.error) return unavailable();
  let legacyRow: Record<string, unknown> | undefined;
  const hasHistory = historyAccess?.data != null;
  if (!hasHistory) {
    const { data, error } = await server.rpc('read_mcp_feeding_token', { token_digest: tokenDigest });
    if (error) return unavailable();
    const row: unknown = Array.isArray(data) ? data[0] : undefined;
    if (!record(row)) return unauthorized();
    legacyRow = row;
  }
  let message: unknown;
  try { message = JSON.parse(raw); } catch { return json({ error: 'invalid_request' }, 400); }
  if (!record(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return json({ error: 'invalid_request' }, 400);
  }
  const { id, method, params } = message;
  if (id === undefined && method === 'notifications/initialized') return new Response(null, { status: 202 });
  if (typeof id !== 'string' && !Number.isInteger(id)) return json({ error: 'invalid_request' }, 400);
  const reply = (result: unknown) => json({ jsonrpc: '2.0', id, result });
  if (method === 'initialize') {
    const version = record(params) && typeof params.protocolVersion === 'string' && versions.includes(params.protocolVersion)
      ? params.protocolVersion : versions[0];
    return reply({
      protocolVersion: version, capabilities: { tools: {} },
      serverInfo: { name: 'niduna-feeding', version: '0.1.1' },
      instructions: hasHistory ? careHistoryDescription : latestFeedingDescription,
    });
  }
  if (method === 'ping') return reply({});
  if (method === 'tools/list') return reply({ tools: [{
    name: 'get_latest_feeding',
    description: hasHistory ? 'Consulta la fecha y hora de la última toma registrada en el perfil vinculado de Niduna. No predice la próxima toma.' : latestFeedingDescription,
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: readOnly,
  }, ...(hasHistory ? [{
    name: 'list_care_history',
    description: `${careHistoryDescription} Devuelve hasta 50 registros en un intervalo de hasta 31 días; si hay más, consulta intervalos más pequeños.`,
    inputSchema: historyInputSchema,
    annotations: readOnly,
  }, {
    name: 'get_feeding_rhythm',
    description: feedingRhythmDescription,
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: readOnly,
  }] : [])] });
  if (method === 'tools/call' && record(params) && params.name === 'get_latest_feeding' &&
      (params.arguments === undefined || (record(params.arguments) && !Object.keys(params.arguments).length))) {
    if (legacyRow) return reply(createLatestFeedingResult(legacyRow, new Date()));
    const { data, error } = await readHistory('feeding');
    if (error) return unavailable();
    if (!data) return unauthorized();
    if (!record(data) || !Array.isArray(data.items)) return unavailable();
    return reply(createCareHistoryResult(data.items));
  }
  if (hasHistory && method === 'tools/call' && record(params) && params.name === 'list_care_history') {
    const args = params.arguments;
    const from = record(args) ? timestamp(args.from) : undefined;
    const to = record(args) ? timestamp(args.to) : undefined;
    if (!record(args) || Object.keys(args).length !== 2 || from === undefined || to === undefined ||
        to <= from || to - from > 31 * 86400000) {
      return json({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Provide a valid date range with offsets, up to 31 days.' } });
    }
    const fromIso = new Date(from).toISOString();
    const toIso = new Date(to).toISOString();
    const { data, error } = await readHistory('history', fromIso, toIso);
    if (error) return unavailable();
    if (!data) return unauthorized();
    if (!record(data) || !Array.isArray(data.items)) return unavailable();
    return reply(createCareHistoryResult(data.items, fromIso, toIso));
  }
  if (hasHistory && method === 'tools/call' && record(params) && params.name === 'get_feeding_rhythm' &&
      (params.arguments === undefined || (record(params.arguments) && !Object.keys(params.arguments).length))) {
    const { data, error } = await readHistory('feeding_rhythm');
    if (error) return unavailable();
    if (!data) return unauthorized();
    if (!record(data) || !Array.isArray(data.items) || !record(data.items[0])) return unavailable();
    return reply(createFeedingRhythmResult(data.items[0], new Date()));
  }
  return json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not available' } });
});
