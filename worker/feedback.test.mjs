import { afterEach, expect, it, vi } from 'vitest';
import worker from './feedback.mjs';

const draft = { subject: 'Test title', message: 'A new suggestion', category: 'ideas', confirmPublic: true };
const env = { SUPABASE_URL: 'https://auth.example.org', SUPABASE_PUBLISHABLE_KEY: 'test',
  GITHUB_DISCUSSIONS_TOKEN: 'server', FEEDBACK_LIMIT: { limit: async () => ({ success: true }) } };
const url = 'https://github.com/alejandrobolano/niduna/discussions/12';
function send(input, config = env) {
  const body = JSON.stringify(input);
  return worker.fetch(new Request('https://dev.niduna.com/api/feedback', {
    method: 'POST', body, headers: { authorization: 'Bearer test', 'content-type': 'application/json',
      'content-length': String(body.length) },
  }), config);
}
afterEach(() => vi.unstubAllGlobals());

it.each([['ideas','DIC_kwDOTlH_t84DOtH5'],['general','DIC_kwDOTlH_t84DOtH3'],['q-a','DIC_kwDOTlH_t84DOtH4']])('routes %s without identity fields', async (category, categoryId) => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ id: 'id', email_confirmed_at: 'date' }))
    .mockResolvedValueOnce(Response.json({ data: { createDiscussion: { discussion: { url } } } }));
  vi.stubGlobal('fetch', request);
  const response = await send({ ...draft, category, email: 'private@example.org' });
  expect(response.status).toBe(201);
  expect(JSON.parse(request.mock.calls[1][1].body).variables.input).toEqual({
    repositoryId: 'R_kgDOTlH_tw', categoryId, title: draft.subject, body: '    ' + draft.message,
  });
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
