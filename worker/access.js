import { createRemoteJWKSet, jwtVerify } from 'jose';

export function configured({ ACCESS_ISSUER, ACCESS_AUD, GAME_ORIGIN }) {
  return /^https:\/\/[a-z0-9][a-z0-9-]*\.cloudflareaccess\.com$/.test(ACCESS_ISSUER)
    && ACCESS_ISSUER !== 'https://replace-me.cloudflareaccess.com'
    && /^[a-f0-9]{64}$/.test(ACCESS_AUD)
    && /^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(GAME_ORIGIN)
    && !GAME_ORIGIN.endsWith('.invalid');
}

let issuer, keys;

export async function player(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return null;
  if (issuer !== env.ACCESS_ISSUER) {
    // Only use the operator's team URL. jose caches and refreshes the public keys.
    keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', env.ACCESS_ISSUER));
    issuer = env.ACCESS_ISSUER;
  }
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ['RS256'], issuer: env.ACCESS_ISSUER, audience: env.ACCESS_AUD,
    requiredClaims: ['exp', 'iat', 'sub', 'email', 'type']
  });
  if (payload.type !== 'app' || typeof payload.sub !== 'string' || !payload.sub.trim()
      || typeof payload.email !== 'string' || !payload.email.trim()
      || payload.iat > Math.floor(Date.now() / 1000) + 30) return null;
  // The same Access user gets the same opaque identifier on every device.
  const bytes = new TextEncoder().encode(JSON.stringify([payload.iss, payload.sub]));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return 'cf1-' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}
