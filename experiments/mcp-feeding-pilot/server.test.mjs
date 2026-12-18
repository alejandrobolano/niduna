import { afterEach, describe, expect, it, vi } from 'vitest';

import { createPilotServer } from './server.mjs';

let server;

async function start(options) {
  server = createPilotServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}${options?.endpoint ?? '/mcp'}`;
  return {
    url,
    post: (method, params, id = 1) => fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
    }),
  };
}

afterEach(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  server = undefined;
});

describe('isolated feeding MCP pilot', () => {
  it('negotiates MCP and lists exactly one input-free read-only tool', async () => {
    const { post } = await start();
    const init = await (await post('initialize', { protocolVersion: '2025-11-25' })).json();
    expect(init.result).toMatchObject({ protocolVersion: '2025-11-25', capabilities: { tools: {} } });
    const list = await (await post('tools/list')).json();
    expect(list.result.tools).toHaveLength(1);
    expect(list.result.tools[0]).toMatchObject({
      name: 'get_latest_feeding',
      inputSchema: { additionalProperties: false },
      annotations: { readOnlyHint: true },
    });
  });

  it.each([
    ['demo', { status: 'found', occurredAt: '2026-01-21T13:17:00+01:00', timeZone: 'Europe/Madrid' }],
    ['alternate', { status: 'found', occurredAt: '2026-01-21T17:43:00+01:00', timeZone: 'Europe/Madrid' }],
    ['empty', { status: 'empty' }],
  ])('returns only the expected result for %s and records the tool invocation', async (fixture, result) => {
    const audit = vi.fn();
    const { post } = await start({ fixture, audit });
    const call = await (await post('tools/call', { name: 'get_latest_feeding', arguments: {} })).json();
    expect(call.result.structuredContent).toEqual(result);
    expect(audit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ event: 'get_latest_feeding', fixture }));
  });

  it('rejects write tools, family selectors, unauthorized paths, and browser origins', async () => {
    const audit = vi.fn();
    const { post, url } = await start({ endpoint: '/mcp/0123456789abcdef0123456789abcdef', audit });
    const write = await (await post('tools/call', { name: 'save_feeding' })).json();
    const target = await (await post('tools/call', { name: 'get_latest_feeding', arguments: { familyId: 'other' } })).json();
    expect(write.error.code).toBe(-32602);
    expect(target.error.code).toBe(-32602);
    expect((await fetch(new URL('/mcp', url))).status).toBe(404);
    expect((await fetch(url, { headers: { Origin: 'https://other.example' } })).status).toBe(403);
    expect(audit).not.toHaveBeenCalled();
  });
});
