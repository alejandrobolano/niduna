import { activeStories, readCalendar, readStorySettings } from '../src/features/family-stories/domain/story-campaign.ts';
import { prepareFeedback } from '../src/features/feedback/domain/feedback.ts';
import { getFeedbackToken } from './github-app.mjs';

const categories = {
  ideas: 'DIC_kwDOTlH_t84DOtH5',
  'q-a': 'DIC_kwDOTlH_t84DOtH4',
  general: 'DIC_kwDOTlH_t84DOtH3',
};

function reply(status, data = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function submit(request, env) {
  if (request.method !== 'POST') return reply(405);
  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return reply(401);
  if (!env.GITHUB_APP_CLIENT_ID || !env.GITHUB_APP_PRIVATE_KEY || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return reply(503);
  const size = Number(request.headers.get('Content-Length'));
  if (!Number.isSafeInteger(size) || size <= 0 || size > 20000) return reply(413);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return reply(415);
  const input = await request.json().catch(() => null);
  const draft = prepareFeedback(input);
  if (typeof draft === 'string' || input.confirmPublic !== true) return reply(400);

  const denied = await checkAccess(authorization, env);
  if (denied) return denied;
  const token = await getFeedbackToken(env.GITHUB_APP_CLIENT_ID, env.GITHUB_APP_PRIVATE_KEY).catch(() => null);
  return token ? createDiscussion(draft, token) : reply(503);
}

async function checkAccess(authorization, env) {
  const auth = await fetch(new URL('/auth/v1/user', env.SUPABASE_URL), {
    headers: { authorization, apikey: env.SUPABASE_PUBLISHABLE_KEY },
    signal: AbortSignal.timeout(6000),
  });
  if (!auth.ok) return reply(401);
  const user = await auth.json();
  if (!user?.id || user.is_anonymous || !user.email_confirmed_at) return reply(403);
  const limit = await env.FEEDBACK_LIMIT.limit({ key: user.id });
  return limit.success ? null : reply(429);
}

async function createDiscussion(draft, token) {
  const result = await fetch('https://api.github.com/graphql', {
    redirect: 'manual',
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'User-Agent': 'Niduna-Feedback',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: 'mutation Publish($input: CreateDiscussionInput!) { createDiscussion(input: $input) { discussion { url } } }',
      variables: { input: {
        repositoryId: 'R_kgDOTlH_tw', categoryId: categories[draft.category],
        title: draft.subject, body: draft.message.split('\n').map(line => '    ' + line).join('\n'),
      } },
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!result.ok) return reply(502);
  const payload = await result.json();
  const url = payload.data?.createDiscussion?.discussion?.url;
  return !payload.errors?.length && /^https:\/\/github\.com\/alejandrobolano\/niduna\/discussions\/\d+$/.test(url)
    ? reply(201, { url }) : reply(502);
}

async function storyFeed(env, version) {
  const keys = ['stories:settings', 'stories:announcements'];
  if (version === '2') keys.push('stories:calendar');
  const records = await env.STORIES?.get(keys, 'json');
  const settings = readStorySettings(records?.get('stories:settings'));
  const scheduled = records?.get('stories:announcements') ?? JSON.parse(env.NIDUNA_STORIES ?? '[]');
  const announcements = settings.announcements ? activeStories(scheduled, Date.now()) : [];
  if (version !== '2') return announcements;
  const entries = records?.get('stories:calendar');
  const calendar = settings.holidays && entries == null ? null : readCalendar(settings.holidays ? entries : []);
  return { settings, announcements, calendar };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/stories') {
      if (request.method !== 'GET') return reply(405);
      try {
        return reply(200, await storyFeed(env, url.searchParams.get('v')));
      } catch {
        return reply(503, []);
      }
    }
    if (url.pathname !== '/api/feedback') return env.ASSETS.fetch(request);
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return reply(403);
    const enabled = env.NIDUNA_FEEDBACK_ENABLED === undefined
      ? url.hostname === 'dev.niduna.com'
      : env.NIDUNA_FEEDBACK_ENABLED === 'true';
    if (request.method === 'GET') return reply(200, { enabled });
    if (!enabled) return reply(503);
    try {
      return await submit(request, env);
    } catch {
      return reply(502);
    }
  },
};
