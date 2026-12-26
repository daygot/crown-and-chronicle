import page from '../index.html';
import { configured, player } from './access.js';
import { dynasty, json } from './dynasty.js';
import { rooms } from './rooms.js';

const policy = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "media-src 'self' blob:", "object-src 'none'",
  "base-uri 'self'", "frame-ancestors 'none'", "form-action 'none'"
].join('; ');

async function route(request, env) {
  if (!configured(env)) return json({ error: 'Access is not configured.' }, 503);
  const { origin, pathname } = new URL(request.url);
  if (origin !== env.GAME_ORIGIN) return json({ error: 'Wrong game address.' }, 403);

  const method = request.method;
  let owner = null;
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    owner = await player(request, env).catch(() => null);
    if (!owner) return json({ error: 'Reload and sign in again.' }, 401);
  }

  // Access redirects the browser back to the signed-in document across sites.
  // Only data requests must originate inside the game.
  if (owner && pathname !== '/api/play') {
    const site = request.headers.get('Sec-Fetch-Site');
    const source = request.headers.get('Origin');
    if ((site && site !== 'same-origin') || (source && source !== origin)
        || (method !== 'GET' && source !== origin)) return json({ error: 'Invalid origin.' }, 403);
    if (pathname === '/api/dynasty') return dynasty(request, env.BUCKET, owner);
    if (pathname === '/api/room') return rooms(request, env.DB, owner);
    return json({ error: 'Not found.' }, 404);
  }

  if (!['GET', 'HEAD'].includes(method)) return json({ error: 'Method not allowed.' }, 405);
  if (pathname === '/' || pathname === '/index.html' || pathname === '/api/play') {
    const meta = owner
      ? '<base href="/"><meta name="dynasty-owner" content="' + owner + '">'
      : '<meta name="guest-login" content="/api/play">';
    return new Response(method === 'HEAD' ? null : page.replace('<head>', '<head>' + meta), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': policy,
        'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' }
    });
  }
  const asset = await env.ASSETS.fetch(request);
  const response = new Response(asset.body, asset);
  response.headers.set('Cache-Control', 'private, no-cache');
  return response;
}

export default {
  async fetch(request, env) {
    const response = await route(request, env).catch(() => json({ error: 'Game service unavailable.' }, 503));
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
    return response;
  }
};
