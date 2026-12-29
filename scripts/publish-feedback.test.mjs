import { expect, it, vi } from 'vitest';
import { publishFeedback } from './publish-feedback.mjs';

const env = { SUPABASE_URL: 'https://example.org', SUPABASE_SECRET_KEY: 'test', GITHUB_TOKEN: 'test' };
const item = { public_title: 'Reviewed', public_body: 'Reviewed message', contact_email: 'secret@example.org', message: 'private' };

it.each([['ideas','DIC_kwDOTlH_t84DOtH5'],['general','DIC_kwDOTlH_t84DOtH3'],['q-a','DIC_kwDOTlH_t84DOtH4']])('routes %s after claiming approval', async (category, categoryId) => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json([{ id: '1' }]))
    .mockResolvedValueOnce(Response.json([{ ...item, category }]))
    .mockResolvedValueOnce(Response.json({ data: { createDiscussion: { discussion: { url: 'https://github.com/alejandrobolano/niduna/discussions/1' } } } }))
    .mockResolvedValueOnce(Response.json([{ id: '1' }]));
  await publishFeedback(env, request);
  expect(request.mock.calls[1][0]).toContain('status=eq.approved');
  expect(JSON.parse(request.mock.calls[2][1].body).variables.input).toEqual({
    repositoryId: 'R_kgDOTlH_tw', categoryId, title: item.public_title, body: item.public_body,
  });
  expect(request.mock.calls[3][0]).toContain('status=eq.publishing');
});

it('does not publish an already claimed item', async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json([{ id: '1' }])).mockResolvedValueOnce(Response.json([]));
  await publishFeedback(env, request);
  expect(request).toHaveBeenCalledTimes(2);
});
