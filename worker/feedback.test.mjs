import { Buffer } from 'node:buffer';
import { generateKeyPairSync, verify } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import worker from './feedback.mjs';

const draft = { subject: 'Test title', message: 'A new suggestion', category: 'ideas', confirmPublic: true };
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = { SUPABASE_URL: 'https://auth.example.org', SUPABASE_PUBLISHABLE_KEY: 'test',
  GITHUB_APP_CLIENT_ID: 'test-client', GITHUB_APP_PRIVATE_KEY: privateKey.export({ format: 'pem', type: 'pkcs1' }),
  FEEDBACK_LIMIT: { limit: async () => ({ success: true }) } };
const url = 'https://github.com/alejandrobolano/niduna/discussions/12';
function send(input, config = env) {
  const body = JSON.stringify(input);
  return worker.fetch(new Request('https://dev.niduna.com/api/feedback', {
    method: 'POST', body, headers: { authorization: 'Bearer test', 'content-type': 'application/json',
      'content-length': String(body.length) },
  }), config);
}
afterEach(() => vi.unstubAllGlobals());

it.each([
  ['dev.niduna.com', undefined, true],
  ['dev.niduna.com', 'false', false],
  ['app.niduna.com', undefined, false],
  ['app.niduna.com', 'true', true],
  ['dev.niduna.com', 'invalid', false],
])('reports availability on %s with flag %s', async (host, flag, enabled) => {
  const config = { ...env, NIDUNA_FEEDBACK_ENABLED: flag };
  const response = await worker.fetch(new Request(`https://${host}/api/feedback`), config);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(await response.json()).toEqual({ enabled });
});

it('blocks direct posts when feedback is off without contacting any provider', async () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  expect((await send(draft, { ...env, NIDUNA_FEEDBACK_ENABLED: 'false' })).status).toBe(503);
  expect(request).not.toHaveBeenCalled();
});

it.each([['ideas','DIC_kwDOTlH_t84DOtH5'],['general','DIC_kwDOTlH_t84DOtH3'],['q-a','DIC_kwDOTlH_t84DOtH4']])('routes %s without identity fields', async (category, categoryId) => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ id: 'id', email_confirmed_at: 'date' }))
    .mockResolvedValueOnce(Response.json({ id: 123 }))
    .mockResolvedValueOnce(Response.json({ token: 'installation-token' }))
    .mockResolvedValueOnce(Response.json({ data: { createDiscussion: { discussion: { url } } } }));
  vi.stubGlobal('fetch', request);
  const response = await send({ ...draft, category, email: 'private@example.org' });
  expect(response.status).toBe(201);
  const [, [lookup, app], [exchange, scope], [endpoint, post]] = request.mock.calls;
  for (const options of [app, scope, post]) expect(options.redirect).toBe('manual');
  expect(lookup).toBe('https://api.github.com/repos/alejandrobolano/niduna/installation');
  const [header, claims, signature] = app.headers.Authorization.slice(7).split('.');
  expect(verify('RSA-SHA256', Buffer.from(header + '.' + claims), publicKey, Buffer.from(signature, 'base64url'))).toBe(true);
  expect(JSON.parse(Buffer.from(claims, 'base64url').toString()).iss).toBe('test-client');
  expect(exchange).toBe('https://api.github.com/app/installations/123/access_tokens');
  expect(JSON.parse(scope.body)).toEqual({ repositories: ['niduna'], permissions: { discussions: 'write' } });
  expect(endpoint).toBe('https://api.github.com/graphql');
  expect(post.headers.Authorization).toBe('Bearer installation-token');
  expect(JSON.parse(post.body).variables.input).toEqual({
    repositoryId: 'R_kgDOTlH_tw', categoryId, title: draft.subject, body: '    ' + draft.message,
  });
});

it('stops on an installation redirect before requesting a token', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ id: 'id', email_confirmed_at: 'date' }))
    .mockResolvedValueOnce(Response.redirect('https://example.org/'));
  vi.stubGlobal('fetch', request);
  expect((await send(draft)).status).toBe(503);
  expect(request).toHaveBeenCalledTimes(2);
});

it('never falls back to a personal token when the app is unavailable', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ id: 'id', email_confirmed_at: 'date' }))
    .mockResolvedValueOnce(Response.json({ id: 123 }))
    .mockResolvedValueOnce(new Response(null, { status: 403 }));
  vi.stubGlobal('fetch', request);
  const config = { ...env, GITHUB_DISCUSSIONS_TOKEN: 'legacy' };
  expect((await send(draft, { ...config, GITHUB_APP_PRIVATE_KEY: '' })).status).toBe(503);
  expect(request).not.toHaveBeenCalled();
  expect((await send(draft, config)).status).toBe(503);
  expect(request).toHaveBeenCalledTimes(3);
});

it.each([{ confirmPublic: false }, { category: 'announcements' }, { message: 'contact@example.org' }, { subject: '' }])('rejects unsafe submissions', async change => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  expect((await send({ ...draft, ...change })).status).toBe(400);
  expect(request).not.toHaveBeenCalled();
});

it('stops before GitHub when not authenticated or rate limited', async () => {
  const request = vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ id: 'id', email_confirmed_at: 'date' }));
  vi.stubGlobal('fetch', request);
  expect((await send(draft)).status).toBe(401);
  expect((await send(draft, { ...env, FEEDBACK_LIMIT: { limit: async () => ({ success: false }) } })).status).toBe(429);
  expect(request).toHaveBeenCalledTimes(2);
});
