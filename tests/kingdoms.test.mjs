import test from 'node:test';
import assert from 'node:assert/strict';
import { DB, sqlite } from '../scripts/preview-db.mjs';
import worker from '../worker/index.js';
import { createRoom, updateRoom, view } from '../worker/match.js';
import { stock } from '../worker/market.js';
import { createFigureInstance as fig, makeLegend } from '../src/game/engine.js';

const host = 'test-host', guest = 'test-guest';
function order(r, who, action, value, time = 1000) {
  return updateRoom(r, who, { seq:r.seats.find(s => s.owner === who)?.seq, phase:r.phase, round:r.round, action, value }, time);
}
function match() {
  const r = createRoom('ABCDEF', host);
  order(r, guest, 'join');
  order(r, host, 'start');
  return r;
}
function api(id, action, snapshot = {}, value, owner = id) {
  const { code, phase, round, seq } = snapshot;
  return worker.fetch(new Request('https://game.test/api/room', {
    method:'POST', headers:{ 'Content-Type':'application/json', 'oai-authenticated-user-id':id, 'x-dynasty-owner':owner },
    body:JSON.stringify({ action, value, code, phase, round, seq })
  }), { DB });
}

test('lobby checks identity, assigns unique seats, transfers hosting and closes at four', async () => {
  const r = await (await api(host,'create')).json();
  assert.match(r.code,/^[A-Z2-9]{6}$/);
  assert.equal((await api(guest,'join',r,null,host)).status,403);
  assert.equal((await api(guest,'poll',r)).status,404);
  const g = await (await api(guest,'join',r)).json();
  assert.equal((await (await api(guest,'start',g)).json()).phase,'lobby');
  await api(host,'leave',r);
  assert.equal((await (await api(guest,'join',r)).json()).index,0);
  await Promise.all(['two','three','four'].map(p => api(p,'join',r)));
  const full = await (await api(guest,'poll',r)).json();
  assert.equal(new Set(full.roster.map(s => s.leaderId)).size,4);
  assert.equal((await api('five','join',r)).status,404);
  assert.ok(!JSON.stringify(full).includes(guest));
});

test('simultaneous rolls cannot reserve the last Ashoka twice, even when stale orders retry', async () => {
  const lobby = await (await api(host,'create')).json();
  await api(guest,'join',lobby);
  const a = await (await api(host,'start',lobby)).json();
  const b = await (await api(guest,'poll',lobby)).json();
  const r = JSON.parse(sqlite.prepare('SELECT state FROM rooms WHERE code = ?').get(a.code).state);
  for (const seat of r.seats.slice(0,2)) seat.player.era = 6;
  // Reserve all late figures except one. Each first draw prefers the current era.
  for (const [i,id] of ['ashoka','mansa_musa','charlemagne','unknown_soldier'].entries()) {
    const player = r.seats[i].player;
    player.board = [{ ...fig(id), legend:true, copies:3 }];
    if (i) player.board.push(fig(id));
  }
  sqlite.prepare('UPDATE rooms SET state = ? WHERE code = ?').run(JSON.stringify(r),a.code);
  const requests = await Promise.all([api(host,'refresh',a),api(guest,'refresh',b)]);
  const results = await Promise.all(requests.map(res => res.json()));
  assert.equal(results.flatMap(d => d.run.player.shop).filter(f => f.cardId === 'ashoka').length,1);
  const stale = await (await api(host,'refresh',a)).json();
  assert.ok(stale.error);
  assert.equal(stale.left.ashoka,0);
  assert.deepEqual(stale.run.player.shop,results[0].run.player.shop);
  assert.equal((await api('outsider','join',a)).status,404);
});

test('a triple retains three copies, a Renown legend retains one and discoveries reserve until picked', () => {
  const r = match(), s = r.seats[0], p = s.player;
  p.shop = [fig('hannibal')];
  p.board = [fig('hannibal'),fig('hannibal')];
  order(r,host,'buy',0);
  assert.equal(stock(r).hannibal,7);
  assert.equal(p.board[0].copies,3);
  const choices = s.pending[0].choices;
  assert.equal(choices.length,3);
  for (const c of choices) assert.equal(stock(r)[c.id],7);
  order(r,host,'discover',choices[0].id);
  assert.equal(stock(r)[choices[0].id],7);
  assert.equal(stock(r)[choices[1].id],8);
  order(r,host,'sell',p.board[0].uid);
  assert.equal(stock(r).hannibal,10);
  makeLegend(p.board[0]);
  assert.equal(stock(r)[choices[0].id],7);
  p.stability = 0;
  assert.equal(stock(r)[choices[0].id],8);
});

test('freeze holds unsold copies, plans stay secret, both clients see the same result', () => {
  const r = match();
  assert.equal(stock(r).scribe + stock(r).border_envoy,18);
  order(r,host,'buy',0);
  order(r,host,'freeze');
  const offers = structuredClone(r.seats[0].player.shop);
  order(r,host,'ready','envelopment');
  const theirView = view(r,guest,1000);
  assert.equal(theirView.run.rivals[0].shop,undefined);
  assert.equal(theirView.run.rivals[0].plan,undefined);
  assert.equal(theirView.insight,null);
  assert.ok(order(r,host,'refresh').error);
  order(r,guest,'buy',1);
  order(r,guest,'ready','phalanx');
  assert.equal(r.phase,'battle');
  assert.equal(r.battles.length,2);
  assert.deepEqual(view(r,host,1000).battles,view(r,guest,1000).battles);
  order(r,host,'poll',null,r.deadline);
  assert.equal(r.round,2);
  assert.deepEqual(r.seats[0].player.shop,offers);
  assert.equal(r.seats[0].enemy,2);
});

test('Sun Tzu grants one timed counter, blocked by Machiavelli', () => {
  for (const blocked of [false,true]) {
    const r = match();
    r.seats[0].player.board = [fig('sun_tzu')];
    r.seats[1].player.board = [fig(blocked?'machiavelli':'hypatia')];
    order(r,host,'ready','vanguard');
    order(r,guest,'ready','phalanx');
    assert.equal(r.phase,blocked?'battle':'insight');
    if (!blocked) {
      assert.equal(view(r,host,1000).insight,'phalanx');
      assert.equal(view(r,guest,1000).insight,null);
      assert.ok(order(r,guest,'counter','envelopment').error);
      order(r,host,'counter','envelopment');
      assert.equal(r.phase,'battle');
    }
  }
});

test('timeout runs AI from the same pool, rotates byes and allows reconnects', () => {
  const r = match();
  r.seats[3].player.stability = 0;
  const byes = new Set();
  for (let i=0;i<3;i++) {
    order(r,guest,'poll',null,r.deadline);
    assert.equal(r.phase,'battle');
    assert.ok(r.seats[0].player.board.length);
    assert.equal(r.seats.length,4);
    order(r,host,'join',null,r.deadline);
    assert.equal(r.phase,'prepare');
    byes.add(r.seats.findIndex(s => s.enemy === null && s.player.stability));
    assert.ok(Object.values(stock(r)).every(n => n >= 0));
  }
  assert.equal(byes.size,3);
});
