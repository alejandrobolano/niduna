import { describe, expect, it } from 'vitest';

import { readAssistantAuthorization } from './assistant-authorization';

const request = {
  provider: 'muse',
  client_id: 'muse-client',
  redirect_uri: 'https://muse.ai/api/hatch/oauth/callback',
  code_challenge: 'A'.repeat(43),
  state: 'opaque-state',
  scope: 'care:history',
};

describe('assistant authorization routing', () => {
  it('preserves the provider return parameters but drops unrelated values', () => {
    expect(readAssistantAuthorization({ ...request, familyId: 'ignored' })).toEqual(request);
  });

  it('does not open consent for invalid, partial or repeated parameters', () => {
    for (const params of [
      { provider: 'muse' },
      { ...request, provider: 'unknown' },
      { ...request, state: ['one', 'two'] },
      { ...request, scope: 'unrecognized' },
      { ...request, redirect_uri: 'http://example.test' },
    ]) expect(readAssistantAuthorization(params)).toBeUndefined();
  });
});
