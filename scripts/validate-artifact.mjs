import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../dist/server/index.js';

for (const path of ['/', '/src/main.js', '/src/game/cloud.js', '/vendor/phaser.min.js', '/styles/main.css']) {
  const res = await worker.fetch(new Request('https://game.test' + path), {});
  assert.equal(res.status, 200, path);
}
// Compare the bundled assets byte for byte with the artist exports.
for (const name of ['court.mp3','battle.mp3','sun.webp','fields.webp','leaders.webp','court.webp','icon-180.png','icon-192.png','icon-512.png']) {
  const path = 'assets/' + name;
  const res = await worker.fetch(new Request('https://game.test/' + path), {});
  assert.equal(res.status, 200, path);
  assert.equal(res.headers.get('content-type'), name.endsWith('.mp3') ? 'audio/mpeg' : 'image/' + name.split('.').pop());
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), readFileSync(new URL('../' + path, import.meta.url)), path);
}
const page = await worker.fetch(new Request('https://game.test/', {
  headers: { 'oai-authenticated-user-id': 'player/one' }
}), {});
assert.ok((await page.text()).includes('<meta name="dynasty-owner" content="player%2Fone">'));
assert.equal(page.headers.get('Cache-Control'), 'private, no-store');
const response = await worker.fetch(new Request('https://game.test/api/dynasty'), {});
assert.equal(response.status, 401);
console.log('Game assets and authentication check passed.');

const { DB } = await import('./preview-db.mjs');
const roomRequest = async (id, body) => {
  const response = await worker.fetch(new Request('https://game.test/api/room', {
    method: 'POST', headers: { 'Content-Type':'application/json', 'oai-authenticated-user-id':id, 'X-Dynasty-Owner':id },
    body: JSON.stringify(body)
  }), { DB });
  assert.equal(response.status, 200);
  return response.json();
};
const room = await roomRequest('host',{ action:'create' });
const { code, phase, seq, round } = room;
const guest = await roomRequest('guest',{ action:'join', code });
assert.equal(guest.index, 1);
const game = await roomRequest('host',{ action:'start', code, phase, seq, round });
assert.equal(game.roster.length,4);
assert.equal(game.left.scribe + game.left.border_envoy,18);
console.log('Packaged multiplayer lobby, database and shared shop checks passed.');
