import test from 'node:test';
import assert from 'node:assert/strict';
import { dynasty } from '../worker/dynasty.js';
import { readJson } from '../worker/body.js';

test('the save handler rejects oversized declared and streamed bodies before storage', async () => {
  // Run in process so an early 413 cannot race an HTTP client still uploading 5 MiB.
  const limit = 5 * 1024 * 1024;
  for (const declared of [true, false]) {
    const headers = { 'Content-Type': 'application/json', 'X-Dynasty-Owner': 'alice' };
    if (declared) headers['Content-Length'] = String(limit + 1);
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(limit).fill(32));
        controller.enqueue(new Uint8Array([48]));
        controller.close();
      }
    });
    const request = new Request('https://court.example.test/api/dynasty', { method: 'PUT', headers, body, duplex: 'half' });
    assert.equal((await dynasty(request, {}, 'alice')).status, 413);
  }
});

test('the JSON limit counts bytes and preserves characters split across chunks', async () => {
  const bytes = new TextEncoder().encode('"♛"');
  const body = () => new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, 2));
      controller.enqueue(bytes.slice(2));
      controller.close();
    }
  });
  const request = () => new Request('https://court.example.test', { method: 'POST', body: body(), duplex: 'half' });
  assert.deepEqual(await readJson(request(), bytes.length), { value: '♛' });
  assert.deepEqual(await readJson(request(), bytes.length - 1), { status: 413 });
});
