import { dynasty, json } from './dynasty.js';
import { rooms } from './rooms.js';
// Generated at build time from the game's public files.
const assets = /* GAME_ASSETS */ {};

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const owner = encodeURIComponent(request.headers.get('oai-authenticated-user-id') || '');
    if (pathname === '/api/room') return rooms(request, env.DB, owner);
    if (pathname === '/api/dynasty') {
      try { return await dynasty(request, env.BUCKET, owner); }
      catch { return json({ error: 'Cloud storage unavailable' }, 503); }
    }
    const path = pathname === '/' ? '/index.html' : pathname;
    if (!Object.hasOwn(assets, path)) return new Response('Not found', { status: 404 });
    const [type, data] = assets[path];
    let body = data;
    if (type.startsWith('image/') || type.startsWith('audio/')) {
      const bytes = atob(data);
      body = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) body[i] = bytes.charCodeAt(i);
    }
    if (path === '/index.html') {
      const meta = '<meta name="dynasty-owner" content="' + owner + '">';
      body = body.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + meta);
    }
    return new Response(request.method === 'HEAD' ? null : body, { headers: {
      'Content-Type': type, 'Cache-Control': path === '/index.html' ? 'private, no-store' : 'private, no-cache',
      'X-Content-Type-Options': 'nosniff'
    } });
  }
};
