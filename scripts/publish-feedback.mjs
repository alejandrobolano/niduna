import { pathToFileURL } from 'node:url';

const categories = new Map([
  ['ideas', 'DIC_kwDOTlH_t84DOtH5'],
  ['q-a', 'DIC_kwDOTlH_t84DOtH4'],
  ['general', 'DIC_kwDOTlH_t84DOtH3'],
]);

export async function publishFeedback(env, request = fetch) {
  const { SUPABASE_URL: base, SUPABASE_SECRET_KEY: key, GITHUB_TOKEN: token } = env;
  if (!base || !key || !token) throw new Error('Missing publishing configuration');

  async function queue(query, patch) {
    const response = await request(base + '/rest/v1/product_feedback?' + query, {
      method: patch ? 'PATCH' : 'GET',
      headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: patch ? JSON.stringify(patch) : undefined,
    });
    if (!response.ok) throw new Error('Feedback queue request failed: ' + response.status);
    return response.json();
  }

  const rows = await queue('status=eq.approved&select=id&order=created_at.asc&limit=10');
  let failures = 0;
  for (const { id } of rows) {
    const filter = 'id=eq.' + encodeURIComponent(id);
    const [item] = await queue(filter + '&status=eq.approved&select=category,public_title,public_body', { status: 'publishing' });
    if (!item) continue;
    try {
      const categoryId = categories.get(item.category);
      const title = item.public_title?.trim();
      const body = item.public_body?.trim();
      if (!categoryId || !title || !body || /@/.test(title + body)) throw new Error('Review required');
      const response = await request('https://api.github.com/graphql', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'mutation Publish($input: CreateDiscussionInput!) { createDiscussion(input: $input) { discussion { url } } }',
          variables: { input: { repositoryId: 'R_kgDOTlH_tw', categoryId, title, body } },
        }),
      });
      if (!response.ok) throw new Error('Discussion request failed');
      const result = await response.json();
      const url = result.data?.createDiscussion?.discussion?.url;
      if (result.errors?.length || !url?.startsWith('https://github.com/alejandrobolano/niduna/discussions/')) {
        throw new Error('Missing discussion URL');
      }
      const saved = await queue(filter + '&status=eq.publishing&select=id', { status: 'published', discussion_url: url });
      if (!saved.length) throw new Error('Missing receipt');
    } catch {
      // A timeout may happen after GitHub creates the discussion. Never retry it blindly.
      console.error('Check publishing state manually for feedback ' + id);
      failures++;
    }
  }
  if (failures) throw new Error('Some feedback needs manual review');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await publishFeedback(process.env);
}
