import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateKeyPair } from 'jose';
import { fixture, origin } from './cloudflare-fixture.mjs';
import { createGame } from '../src/game/engine.js';

let mf, sign, send, db, phone, desktop, guest;
async function device(name) {
  const jwt = await sign(name);
  const res = await send('/api/play', jwt, { headers: { 'Sec-Fetch-Site': 'cross-site' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  const html = await res.text();
  assert.ok(!html.includes(jwt) && !html.includes('@example.test'));
  const owner = html.match(/name="dynasty-owner" content="(cf1-[a-f0-9]{64})"/)?.[1];
  assert.ok(owner);
  assert.ok(html.includes('<head><base href="/">') && !html.includes('guest-login'));
  assert.match(res.headers.get('content-security-policy'), /base-uri 'self'/);
  const api = (path, body, extra) => send('/api/' + path, jwt, {
    method: body === undefined ? 'GET' : path === 'room' ? 'POST' : 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Dynasty-Owner': owner, Origin: origin, ...extra },
    body: JSON.stringify(body)
  });
  return { jwt, owner, api };
}
before(async () => {
  ({ mf, sign, send, db } = await fixture());
  phone = await device('alice');
  desktop = await device('alice');
  guest = await device('bob');
});
after(async () => mf?.dispose());

test('guest pages never contain a cloud identity or require a valid session', async () => {
  for (const path of ['/', '/index.html']) {
    for (const token of [null, 'stale', phone.jwt]) {
      const res = await send(path, token);
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.ok(html.includes('name="guest-login" content="/api/play"'));
      assert.ok(!html.includes('dynasty-owner') && !html.includes(phone.owner));
    }
    assert.equal((await send(path, null, { method: 'POST' })).status, 405);
  }
});

test('online play, cloud saves and rooms require a verified player', async () => {
  for (const path of ['/api/play', '/api/dynasty', '/api/room']) {
    const res = await send(path, null, { headers: { 'oai-authenticated-user-id': 'alice',
      'Cf-Access-Authenticated-User-Email': 'alice@example.test', 'X-Dynasty-Owner': phone.owner } });
    assert.equal(res.status, 401, path);
    assert.match(res.headers.get('cache-control'), /no-store/);
  }
});

test('rejects malformed, invalid, expired, premature, mis-scoped and non-user JWTs', async () => {
  const other = await generateKeyPair('RS256');
  const bad = ['bad', await sign('alice', {}, other.privateKey)];
  for (const claim of [{ exp: 1 }, { exp: undefined }, { nbf: 4102444800 }, { iss: 'https://other.test' },
    { aud: ['another'] }, { type: 'org' }, { sub: '' }, { email: undefined }]) bad.push(await sign('alice', claim));
  for (const jwt of bad) assert.equal((await send('/api/play', jwt)).status, 401);
});

test('configuration, host, origin, account and request size checks fail closed', async () => {
  const broken = await fixture({ ACCESS_AUD: '' });
  try { assert.equal((await broken.send('/', phone.jwt)).status, 503); }
  finally { await broken.mf.dispose(); }
  assert.equal((await mf.dispatchFetch('https://other.test/')).status, 403);
  for (const headers of [{ Origin: 'https://other.test' }, { Origin: '' }, { 'Sec-Fetch-Site': 'cross-site' },
    { 'X-Dynasty-Owner': guest.owner }]) {
    assert.equal((await phone.api('room', { action: 'create' }, headers)).status, 403);
    assert.equal((await phone.api('dynasty', {}, headers)).status, 403);
  }
  assert.equal((await phone.api('room', { action: 'create', value: 'a'.repeat(1024) })).status, 413);
});

test('public installation files load with correct MIME types and private caching', async () => {
  for (const [path, type] of [['manifest.webmanifest', 'application/manifest+json'], ['assets/icon-180.png', 'image/png'],
    ['assets/icon-192.png', 'image/png'], ['assets/icon-512.png', 'image/png'], ['assets/battle.mp3', 'audio/mpeg'],
    ['vendor/phaser.min.js', 'text/javascript'], ['src/main.js', 'text/javascript']]) {
    const r = await send('/' + path, null);
    assert.equal(r.status, 200, path);
    assert.equal(r.headers.get('content-type').split(';')[0], type);
    assert.match(r.headers.get('cache-control'), /private/);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), readFileSync(path));
  }
  for (const path of ['/worker/index.js', '/wrangler.json', '/drizzle/0000_rooms.sql', '/api/missing'])
    assert.equal((await send(path, phone.jwt)).status, 404);
});

test('R2 keeps one versioned save per user across devices, including retirement', async () => {
  assert.equal(phone.owner, desktop.owner);
  assert.notEqual(phone.owner, guest.owner);
  const save = { run: createGame('napoleon', { endless: true }), reportPending: false };
  const payload = { operation: crypto.randomUUID(), version: null, save };
  const put = await phone.api('dynasty', payload, { 'oai-authenticated-user-id': guest.owner });
  assert.equal(put.status, 200);
  const { version } = await put.json();
  assert.ok(version);
  assert.equal((await desktop.api('dynasty', payload)).status, 409);
  const read = await (await desktop.api('dynasty')).json();
  assert.deepEqual(read, JSON.parse(JSON.stringify({ ...payload, version })));
  assert.equal((await guest.api('dynasty')).status, 200);
  assert.equal((await (await guest.api('dynasty')).json()).save, null);
  assert.equal((await guest.api('dynasty', undefined, { 'X-Dynasty-Owner': phone.owner })).status, 403);
  assert.equal((await desktop.api('dynasty', { version, save: null, operation: crypto.randomUUID() })).status, 200);
  assert.equal((await phone.api('dynasty', { ...payload, version })).status, 409);
  assert.equal((await (await phone.api('dynasty')).json()).save, null);
});

test('D1 seats survive reconnect, hide identities, share recruits and expire', async () => {
  const room = async (user, cmd) => {
    const res = await user.api('room', cmd);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(!JSON.stringify(data).includes('cf1-'));
    return data;
  };
  const { code, seq, phase, round } = await room(phone, { action: 'create' });
  assert.equal((await room(desktop, { action: 'join', code })).index, 0);
  assert.equal((await guest.api('room', { action: 'poll', code })).status, 404);
  assert.equal((await room(guest, { action: 'join', code })).index, 1);
  const match = await room(desktop, { action: 'start', seq, phase, round, code });
  assert.equal(match.phase, 'prepare');
  assert.equal(match.roster.length, 4);
  assert.deepEqual((await room(guest, { action: 'poll', code })).left, match.left);
  await db.prepare('UPDATE rooms SET expires = 0 WHERE code = ?').bind(code).run();
  assert.equal((await phone.api('room', { action: 'join', code })).status, 404);
});
