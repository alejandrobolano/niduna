import type { Feedback } from '@/features/feedback/domain/feedback';
import { supabase } from '@/shared/infrastructure/supabase/client';

const endpoint = __DEV__ || process.env.EXPO_PUBLIC_WEB_ENV === 'development'
  ? 'https://dev.niduna.com/api/feedback' : 'https://app.niduna.com/api/feedback';

export async function isFeedbackEnabled(signal: AbortSignal): Promise<boolean> {
  const response = await fetch(endpoint, { signal });
  if (!response.ok) return false;
  const data: unknown = await response.json();
  return !!data && typeof data === 'object' && 'enabled' in data && data.enabled === true;
}

export async function publishFeedback(draft: Feedback) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return 'session';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...draft, confirmPublic: true }),
  });
  if (response.status === 401 || response.status === 403) return 'session';
  if (response.status === 429) return 'limit';
  if (response.status === 503) return 'disabled';
  if (response.status !== 201) return 'unknown';
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object' || !('url' in data) || typeof data.url !== 'string' ||
      !/^https:\/\/github\.com\/alejandrobolano\/niduna\/discussions\/\d+$/.test(data.url)) return 'unknown';
  return { url: data.url };
}
