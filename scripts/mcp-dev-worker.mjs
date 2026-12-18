const upstream = 'https://rctmjaessvhwscwqteox.supabase.co/functions/v1/mcp-feeding';
const routes = new Map([
  ['/mcp', '/mcp'],
  ['/mcp/authorize', '/authorize'],
  ['/mcp/approve', '/approve'],
  ['/mcp/register', '/register'],
  ['/mcp/token', '/token'],
  ['/mcp/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-protected-resource/mcp'],
  ['/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-protected-resource/mcp'],
  ['/.well-known/oauth-authorization-server/mcp', '/.well-known/oauth-authorization-server'],
  ['/mcp/.well-known/oauth-authorization-server', '/.well-known/oauth-authorization-server'],
]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const route = routes.get(url.pathname);
    if (!route) return env.ASSETS.fetch(request);
    if (url.origin !== 'https://dev.niduna.com') return new Response(null, { status: 404 });

    const headers = new Headers();
    for (const name of ['authorization', 'content-type', 'accept', 'origin', 'mcp-protocol-version']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    return fetch(upstream + route + url.search, {
      method: request.method,
      headers,
      body: request.body,
      redirect: 'manual',
    });
  },
};
