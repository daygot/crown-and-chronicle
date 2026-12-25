import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';

for (const path of ['/', '/src/main.js', '/src/game/cloud.js', '/vendor/phaser.min.js', '/styles/main.css']) {
  const res = await worker.fetch(new Request('https://game.test' + path), {});
  assert.equal(res.status, 200, path);
}
const page = await worker.fetch(new Request('https://game.test/', {
  headers: { 'oai-authenticated-user-id': 'player/one' }
}), {});
assert.ok((await page.text()).includes('<meta name="dynasty-owner" content="player%2Fone">'));
assert.equal(page.headers.get('Cache-Control'), 'private, no-store');
const response = await worker.fetch(new Request('https://game.test/api/dynasty'), {});
assert.equal(response.status, 401);
console.log('Game assets and authentication check passed.');
