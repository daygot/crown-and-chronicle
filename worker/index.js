import { rooms } from './rooms.js';
// Generated at build time from the game's public files.
const assets = /* GAME_ASSETS */ {};
const MAX_BYTES = 5 * 1024 * 1024;

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function validSave(save) {
  if (save === null) return true; // A completed run is a versioned tombstone.
  const run = save?.run;
  return typeof save?.reportPending === 'boolean' && Number.isSafeInteger(run?.dynasty?.chapter)
    && run.dynasty.chapter > 0 && Number.isSafeInteger(run.round) && run.round > 0
    && Array.isArray(run.player?.board) && Array.isArray(run.player?.shop)
    && run.rivals?.length === 3 && Array.isArray(run.campaigns) && run.campaigns.length <= 24
    && (!run.over || save.reportPending) && (!save.reportPending || !!run.campaigns.at(-1)?.replay);
}

async function dynasty(request, bucket, owner) {
  if (!owner) return json({ error: 'Sign in to sync' }, 401);
  // The header from the client is only a guard against switching accounts
  // mid-game. The storage key always comes from the platform identity.
  if (request.headers.get('x-dynasty-owner') !== owner) return json({ error: 'Account changed' }, 403);
  if (!bucket) return json({ error: 'Cloud storage unavailable' }, 503);
  const key = 'dynasty/v1/' + owner;
  if (request.method === 'GET') {
    const object = await bucket.get(key);
    if (!object) return json({ version: null, save: null, operation: null });
    const { operation, save } = await object.json();
    return json({ version: object.etag, operation, save });
  }
  if (request.method !== 'PUT') return json({ error: 'Method not allowed' }, 405);
  if (request.headers.get('sec-fetch-site') === 'cross-site') return json({}, 403);
  if (request.headers.get('content-type') !== 'application/json') return json({}, 415);
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return json({}, 413);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) return json({}, 413);
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(bytes)); }
  catch { return json({}, 400); }
  const { version, operation, save } = payload ?? {};
  if (!(version === null || typeof version === 'string' && /^[a-f0-9-]{1,100}$/i.test(version))
    || typeof operation !== 'string' || !/^[a-f0-9-]{36}$/i.test(operation) || !validSave(save)) return json({}, 400);

  // Atomic create or replace. Keeping a unique version after retirement also
  // prevents a device still holding the old run from reviving it.
  const onlyIf = version === null ? new Headers({ 'If-None-Match': '*' }) : { etagMatches: version };
  const record = JSON.stringify({ operation, save, nonce: crypto.randomUUID() });
  const updated = await bucket.put(key, record, { onlyIf });
  return updated ? json({ version: updated.etag }) : json({ error: 'Save has changed' }, 409);
}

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
