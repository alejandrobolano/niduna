import { Buffer } from 'node:buffer';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const protocolVersions = ['2025-11-25', '2025-06-18', '2025-03-26'];
const tool = {
  name: 'get_latest_feeding',
  description: 'Consulta la fecha y hora de la última toma registrada en la familia ficticia de Niduna. Si no hay registros, no deduzcas ni inventes una hora.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
};

const fixtures = {
  demo: ['2026-01-21T13:17:00+01:00', '2026-01-21T09:42:00+01:00'],
  alternate: ['2026-01-21T17:43:00+01:00', '2026-01-21T09:42:00+01:00'],
  empty: [],
};
const timeZone = 'Europe/Madrid';

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function send(response, status, body, headers = {}) {
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    ...headers,
  });
  response.end(body === undefined ? undefined : JSON.stringify(body));
}

function rpcError(response, id, code, message, status = 200) {
  send(response, status, { jsonrpc: '2.0', id, error: { code, message } });
}

function readMessage(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    request.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes <= 8192) chunks.push(chunk);
      else reject(new RangeError('Request too large'));
    });
    request.on('error', reject);
    request.on('end', () => {
      if (bytes > 8192) return;
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (error) { reject(error); }
    });
  });
}

export function createPilotServer({ fixture = 'demo', endpoint = '/mcp', audit = () => {} } = {}) {
  if (!Object.hasOwn(fixtures, fixture)) throw new Error('Unknown pilot fixture');
  if (!/^\/mcp(?:\/[a-f0-9]{32,64})?$/.test(endpoint)) throw new Error('Invalid pilot endpoint');
  const latest = fixtures[fixture].reduce((current, value) =>
    current && Date.parse(current) > Date.parse(value) ? current : value, null);

  return createServer(async (request, response) => {
    if (request.headers.origin !== undefined) return send(response, 403);
    if (request.url !== endpoint) return send(response, 404);
    if (request.method !== 'POST') return send(response, 405, undefined, { Allow: 'POST' });
    if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
      return send(response, 415);
    }

    let message;
    try { message = await readMessage(request); }
    catch (error) {
      if (error instanceof RangeError) return send(response, 413);
      if (error instanceof SyntaxError) return rpcError(response, null, -32700, 'Parse error', 400);
      return send(response, 400);
    }

    if (!isObject(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
      return rpcError(response, null, -32600, 'Invalid request', 400);
    }
    const { id, method, params } = message;
    if (id === undefined) {
      return method.startsWith('notifications/') ? send(response, 202) : send(response, 400);
    }
    if (typeof id !== 'string' && !Number.isInteger(id)) {
      return rpcError(response, null, -32600, 'Invalid request ID', 400);
    }
    const reply = (result) => send(response, 200, { jsonrpc: '2.0', id, result });
    const version = request.headers['mcp-protocol-version'];
    if (method !== 'initialize' && version && !protocolVersions.includes(version)) {
      return rpcError(response, id, -32600, 'Unsupported protocol version', 400);
    }

    switch (method) {
      case 'initialize':
        if (!isObject(params) || typeof params.protocolVersion !== 'string') {
          return rpcError(response, id, -32602, 'Invalid initialization parameters');
        }
        return reply({
          protocolVersion: protocolVersions.includes(params.protocolVersion) ? params.protocolVersion : protocolVersions[0],
          capabilities: { tools: {} },
          serverInfo: { name: 'niduna-feeding-pilot', version: '0.1.0' },
        });
      case 'ping':
        return reply({});
      case 'tools/list':
        return reply({ tools: [tool] });
      case 'tools/call': {
        if (!isObject(params) || params.name !== tool.name ||
          (params.arguments !== undefined && (!isObject(params.arguments) || Object.keys(params.arguments).length > 0))) {
          return rpcError(response, id, -32602, 'Only get_latest_feeding without arguments is allowed');
        }
        const structuredContent = latest ? { status: 'found', occurredAt: latest, timeZone } : { status: 'empty' };
        audit({ event: tool.name, fixture, status: structuredContent.status, at: new Date().toISOString() });
        return reply({ structuredContent, content: [{ type: 'text', text: JSON.stringify(structuredContent) }] });
      }
      default:
        return rpcError(response, id, -32601, 'Method not found');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , fixture = 'demo'] = process.argv;
  const endpoint = process.env.NIDUNA_PILOT_PATH ?? '/mcp';
  const port = Number(process.env.NIDUNA_PILOT_PORT ?? 8755);
  const server = createPilotServer({ fixture, endpoint, audit: (entry) => console.log(JSON.stringify(entry)) });
  server.listen(port, '127.0.0.1', () => console.log(`MCP pilot listening on 127.0.0.1:${server.address().port}`));
}
