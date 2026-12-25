import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';
import { CloudSlot } from '../src/game/cloud.js';
import { decodeDynasty } from '../src/game/save.js';
import { createGame, buyFigure, resolveRound, preparePlayerCombat, advanceRound } from '../src/game/engine.js';

const fixture = () => ({ run: createGame('napoleon', { endless: true }), reportPending: false });

function network() {
  const objects = new Map();
  const BUCKET = {
    get(key) {
      const o = objects.get(key);
      return o && { etag: o.etag, json: () => JSON.parse(o.body) };
    },
    put(key, body, { onlyIf }) {
      const current = objects.get(key);
      if (onlyIf instanceof Headers) {
        assert.equal(onlyIf.get('if-none-match'), '*');
        if (current) return null;
      } else if (!current || onlyIf.etagMatches !== current.etag) return null;
      const etag = crypto.randomUUID().replaceAll('-', '');
      objects.set(key, { etag, body });
      return { etag };
    }
  };
  return (identity, path, options = {}) => {
    const headers = new Headers(options.headers);
    if (identity) headers.set('oai-authenticated-user-id', identity);
    return worker.fetch(new Request('https://game.test' + path, { ...options, headers }), { BUCKET });
  };
}

function device(net, overrides = {}) {
  const map = new Map();
  const storage = { getItem: k => map.get(k), setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
  return new CloudSlot('alice', {
    storage, interval: 0, validate: decodeDynasty, request: (...args) => net('alice', ...args),
    choose() { throw Error('Unexpected conflict'); }, ...overrides
  });
}

const open = slot => slot.sync({ refresh: true, atMenu: true });

test('phone → computer → phone preserves a pending report, the Court and the next round', async () => {
  const net = network(), phone = device(net), computer = device(net);
  const save = fixture();
  assert.ok(buyFigure(save.run, 0).ok);
  resolveRound(save.run, preparePlayerCombat(save.run), 'phalanx');
  save.reportPending = true;
  phone.checkpoint(save);
  assert.ok(await phone.sync());
  assert.ok(await open(computer));
  const resumed = decodeDynasty(structuredClone(computer.state.save));
  assert.equal(resumed.report.round, 1);
  assert.deepEqual(resumed.run, save.run);
  advanceRound(resumed.run);
  computer.checkpoint({ run: resumed.run, reportPending: false });
  assert.ok(await computer.sync());
  assert.ok(await open(phone));
  assert.deepEqual(phone.state.save.run, resumed.run);
  assert.equal(phone.state.save.reportPending, false);
});

test('a concurrent first save cannot overwrite the other device without a choice', async () => {
  const net = network();
  let conflicts = 0;
  const choose = () => { conflicts++; return 'cloud'; };
  const a = device(net, { choose }), b = device(net, { choose });
  a.checkpoint(fixture());
  b.checkpoint(fixture());
  assert.deepEqual(await Promise.all([a.sync(), b.sync()]), [true, true]);
  assert.equal(conflicts, 1);
  assert.deepEqual(a.state.save, b.state.save);
});

test('retirement blocks a stale client and recording a new run works after the deletion', async () => {
  const net = network(), a = device(net);
  let prompted = false;
  const b = device(net, { choose(local, remote) {
    prompted = true;
    assert.equal(remote, null);
    assert.ok(local.run);
    return 'cloud';
  } });
  a.checkpoint(fixture());
  await a.sync();
  await open(b);
  a.checkpoint(null);
  await a.sync();
  b.checkpoint(fixture());
  assert.ok(await b.sync());
  assert.equal(prompted, true);
  assert.equal(b.state.save, null);
  b.checkpoint(fixture());
  assert.ok(await b.sync());
  await open(a);
  assert.deepEqual(a.state.save, b.state.save);
});

test('two accounts on one browser are isolated and a changed session fails closed', async () => {
  const net = network(), a = device(net);
  a.checkpoint(fixture());
  await a.sync();
  const b = new CloudSlot('bob', { storage: a.storage, validate: decodeDynasty,
    request: (...args) => net('bob', ...args) });
  assert.equal(b.state.save, null);
  assert.ok(await open(b));
  assert.equal(b.state.save, null);
  assert.equal((await net(null, '/api/dynasty')).status, 401);
  assert.equal((await net('bob', '/api/dynasty', { headers: { 'x-dynasty-owner': 'alice' } })).status, 403);
  a.request = b.request;
  a.checkpoint(fixture());
  assert.equal(await a.sync(), false);
  assert.equal(a.state.pending, true);
});

test('offline edits persist across a reload and reconnect to the same account', async () => {
  const net = network(), a = device(net);
  a.checkpoint(fixture());
  await a.sync();
  a.request = async () => { throw Error('offline'); };
  const edited = fixture();
  buyFigure(edited.run, 0);
  a.checkpoint(edited);
  assert.equal(await a.sync(), false);
  assert.equal(a.status, 'offline');
  const reload = device(net, { storage: a.storage });
  assert.ok(await open(reload));
  const other = device(net);
  await open(other);
  assert.deepEqual(other.state.save, edited);
});

test('choosing a local save during a conflict checks the reviewed version again', async () => {
  const net = network(), a = device(net);
  let count = 0;
  const b = device(net, { choose: async () => {
    if (++count === 1) {
      a.checkpoint(fixture());
      await a.sync();
      return 'local';
    }
    return 'cloud';
  } });
  a.checkpoint(fixture());
  await a.sync();
  b.checkpoint(fixture());
  assert.ok(await b.sync());
  assert.equal(count, 2);
  assert.deepEqual(a.state.save, b.state.save);
});

test('local-only runs require a migration decision and never replace cloud silently', async () => {
  const net = network(), legacy = fixture();
  let imported = 0;
  const a = device(net, { choose: (local, remote, importing) => {
    assert.ok(importing);
    assert.equal(remote, null);
    assert.deepEqual(local, legacy);
    imported++;
    return 'local';
  } });
  a.storage.setItem(a.legacyKey, JSON.stringify(legacy));
  assert.ok(await open(a));
  assert.equal(imported, 1);
  assert.equal(a.storage.getItem(a.legacyKey), undefined);
  const b = device(net);
  await open(b);
  assert.deepEqual(b.state.save, legacy);
});

test('queued edits are detached, coalesced and acknowledged in order', async () => {
  const net = network(), a = device(net), save = fixture();
  let writes = 0;
  a.request = async (url, opts) => {
    if (opts.method === 'PUT' && ++writes === 1) {
      save.run.round = 2;
      a.checkpoint(save);
      save.run.round = 3;
      a.checkpoint(save);
      save.run.round = 4;
    }
    return net('alice', url, opts);
  };
  a.checkpoint(save);
  assert.ok(await a.sync());
  assert.equal(writes, 2);
  const b = device(net);
  await open(b);
  assert.equal(b.state.save.run.round, 3);
});

test('lost acknowledgement is reconciled without replaying the write', async () => {
  const net = network(), a = device(net);
  a.request = async (...args) => { await net('alice', ...args); throw Error('lost response'); };
  a.checkpoint(fixture());
  assert.equal(await a.sync(), false);
  const restored = device(net, { storage: a.storage });
  assert.ok(await open(restored));
  assert.equal(restored.state.pending, false);
  assert.deepEqual(restored.state.save, a.state.save);
});
