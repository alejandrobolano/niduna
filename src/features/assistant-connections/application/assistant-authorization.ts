export function readAssistantAuthorization(params: Record<string, string | string[] | undefined>) {
  const { provider, client_id, redirect_uri, code_challenge, state, scope } = params;
  if ((provider !== 'chatgpt' && provider !== 'muse') ||
      typeof client_id !== 'string' || !client_id ||
      typeof redirect_uri !== 'string' || !redirect_uri.startsWith('https://') ||
      typeof code_challenge !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(code_challenge) ||
      typeof state !== 'string' || !state || state.length > 512 ||
      (scope !== undefined && scope !== 'care:history' && scope !== 'feeding:latest')) return;
  return { provider, client_id, redirect_uri, code_challenge, state, scope } as const;
}

export type AssistantAuthorization = NonNullable<ReturnType<typeof readAssistantAuthorization>>;
