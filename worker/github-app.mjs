import { Buffer } from 'node:buffer';
import { sign } from 'node:crypto';

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function appJwt(clientId, privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: 'RS256', typ: 'JWT' });
  const claims = encode({ iss: clientId.trim(), iat: now - 60, exp: now + 300 });
  const input = header + '.' + claims;
  const signature = sign('RSA-SHA256', Buffer.from(input), privateKey.trim().replaceAll('\\n', '\n'));
  return input + '.' + signature.toString('base64url');
}

export async function getFeedbackToken(clientId, privateKey) {
  const options = {
    headers: {
      Authorization: 'Bearer ' + appJwt(clientId, privateKey),
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Niduna-Feedback',
      'Content-Type': 'application/json',
    },
    redirect: 'manual',
    signal: AbortSignal.timeout(8000),
  };
  const installation = await fetch('https://api.github.com/repos/alejandrobolano/niduna/installation', options);
  if (!installation.ok) return null;
  const { id } = await installation.json();
  if (!Number.isSafeInteger(id) || id <= 0) return null;

  const result = await fetch(`https://api.github.com/app/installations/${id}/access_tokens`, {
    ...options,
    method: 'POST',
    body: JSON.stringify({ repositories: ['niduna'], permissions: { discussions: 'write' } }),
  });
  if (!result.ok) return null;
  const { token } = await result.json();
  return typeof token === 'string' && token.length ? token : null;
}
