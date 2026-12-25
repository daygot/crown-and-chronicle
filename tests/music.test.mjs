import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as flush } from 'node:timers/promises';
import { Score } from '../src/music.js';

function setup(request = async path => ({ ok: true, arrayBuffer: () => path })) {
  const sources = [];
  const context = {
    currentTime: 2,
    createGain: () => ({
      connect() {}, disconnect() {},
      gain: { setTargetAtTime(value) { this.target = value; } }
    }),
    createBufferSource: () => ({
      connect(node) { this.gain = node.gain; },
      start() { sources.push(this); },
      stop(time) { this.stopped = time; }
    }),
    decodeAudioData: async data => data,
    resume: async () => { context.state = 'running'; },
    suspend: async () => { context.state = 'suspended'; }
  };
  return { score: new Score(context, () => {}, request), sources, context };
}

test('combat crossfades, keeps one Court loop and restarts the march on replay', async () => {
  const { score, sources } = setup();
  await score.start();
  await flush();
  const [court] = sources;
  assert.equal(court.buffer, 'assets/court.mp3');
  assert.equal(court.loop, true);
  score.setBattle(true);
  score.setBattle(true);
  assert.equal(sources.length, 2);
  const march = sources[1];
  assert.equal(march.buffer, 'assets/battle.mp3');
  assert.equal(court.gain.target, 0);
  assert.equal(march.gain.target, 1);
  score.setBattle(false);
  assert.equal(court.gain.target, 1);
  assert.equal(march.gain.target, 0);
  assert.ok(march.stopped > 2);
  score.setBattle(true);
  assert.equal(sources.length, 3);
  assert.equal(sources[2].buffer, march.buffer);
  assert.equal(score.court.source, court);
});

test('skipping before the march decodes cannot start a late battle', async () => {
  const pending = Promise.withResolvers();
  const { score, sources } = setup(async path => ({
    ok: true, arrayBuffer: () => path.includes('battle') ? pending.promise : path
  }));
  await score.start();
  score.setBattle(true);
  score.setBattle(false);
  pending.resolve('march');
  await flush();
  assert.deepEqual(sources.map(source => source.buffer), ['assets/court.mp3']);
  assert.equal(sources[0].gain.target, 1);
});

test('muting during loading prevents playback until the player returns', async () => {
  const { score, sources, context } = setup();
  await score.start();
  await score.pause();
  score.setBattle(true);
  await flush();
  assert.equal(context.state, 'suspended');
  assert.equal(sources.length, 0);
  await score.start();
  assert.equal(context.state, 'running');
  assert.equal(score.march.gain.target, 1);
  await score.pause();
  score.setBattle(false);
  await score.start();
  assert.equal(score.court.gain.target, 1);
  assert.equal(score.march, null);
  assert.equal(sources.length, 2);
});
