import test from 'node:test';
import assert from 'node:assert/strict';
import { figureById, START_STABILITY } from '../src/data/cards.js';
import {
  createGame, createFigureInstance, makeLegend, advanceRound, getRival, preparePlayerCombat,
  resolveRound, beginNextChapter, refreshCourt, chooseDiscover, buyFigure
} from '../src/game/engine.js';
import { HISTORY_LIMIT, heirs, LEGACIES, rivalStrength } from '../src/game/dynasty.js';
import { saveDynasty, loadDynasty, clearDynasty } from '../src/game/save.js';

globalThis.Phaser = { Scene: class {} };
globalThis.window = { matchMedia: () => ({ matches: false }) };
const { GameScene } = await import('../src/scenes/GameScene.js');
const { MenuScene } = await import('../src/scenes/MenuScene.js');

function storage(t, limit = Infinity) {
  let value = null;
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    setItem(key, data) {
      if (JSON.parse(data).run.campaigns.length > limit) throw new DOMException('Full', 'QuotaExceededError');
      value = data;
    },
    getItem() { return value; },
    removeItem() { value = null; }
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
}

function gameScene(data) {
  const scene = new GameScene();
  scene.init(data);
  scene.render = scene.setField = () => {};
  scene.reduced = true;
  return scene;
}

const start = (leader = 'napoleon') => createGame(leader, { endless: true });

function win(run) {
  const rival = getRival(run);
  for (const r of run.rivals) r.alive = r === rival;
  rival.stability = 1;
  rival.board = [createFigureInstance('scribe')];
  return resolveRound(run, preparePlayerCombat(run), 'vanguard');
}

test('victory offers three distinct Legacies and keeps exactly the selected upgraded Legend', () => {
  const run = start();
  const a = createFigureInstance('alexander');
  const b = createFigureInstance('mansa_musa');
  const c = createFigureInstance('scribe');
  makeLegend(a);
  makeLegend(b);
  b.hp += 13;
  run.player.board = [a, b, c];
  Object.assign(run.player, { era: 6, frozen: true, stability: 2, momentum: 3, nextTurnAuthority: 15 });
  run.round = 14;
  const report = win(run);
  const { offers } = run.dynasty;
  assert.equal(new Set(offers).size, 3);
  assert.ok(offers.every(id => LEGACIES[id]));
  assert.deepEqual(heirs(run), [a, b]);
  const before = structuredClone(run);
  assert.equal(beginNextChapter(run, c.uid, offers[0]), false);
  assert.equal(beginNextChapter(run, b.uid, 'invalid'), false);
  assert.deepEqual(run, before);
  assert.ok(beginNextChapter(run, b.uid, offers[0]));
  assert.equal(beginNextChapter(run, b.uid, offers[0]), false);
  assert.deepEqual(run.player.board, [before.player.board[1]]);
  assert.equal(run.player.era, 1);
  assert.equal(run.player.frozen, false);
  assert.equal(run.player.momentum, 0);
  assert.equal(run.player.authority, 5 + Number(offers[0] === 'treasury'));
  assert.equal(run.player.stability, START_STABILITY + (offers[0] === 'citadel' ? 6 : 0));
  assert.equal(run.dynasty.chapter, 2);
  assert.equal(run.dynasty.completedRounds, 14);
  assert.equal(run.round, 1);
  assert.equal(run.over, false);
  assert.deepEqual(run.stats, before.stats);
  assert.equal(run.campaigns[0], report);
  assert.equal(report.chapter, 1);
  assert.ok(run.rivals.every(r => r.alive && r.board.length === 2 && r.board[0].legend));
  const hero = getRival(run).board[0];
  assert.equal(hero.atk, figureById(hero.cardId).atk * 2 + 1 + rivalStrength(2).champion);
});

test('promotion fallback, stacked bonuses, fresh offers, free refreshes and bounded history', () => {
  const run = start('cleopatra');
  const f = createFigureInstance('alexander');
  run.player.board = [f];
  const choices = ['scouts', 'scouts', 'guard', 'armory', 'citadel', 'treasury'];
  for (let i = 0; i < HISTORY_LIMIT + 3; i++) {
    win(run);
    const id = choices[i % choices.length];
    run.dynasty.offers = [id];
    assert.ok(beginNextChapter(run, f.uid, id));
    assert.equal(run.dynasty.chapter, i + 2);
    assert.ok(f.legend);
    assert.equal(run.stats.legends, 1);
  }
  assert.equal(run.campaigns.length, HISTORY_LIMIT);
  assert.equal(run.campaigns[0].chapter, 4);
  const bonuses = run.dynasty.legacies;
  assert.equal(run.player.authority, 3 + bonuses.treasury);
  assert.equal(run.player.stability, START_STABILITY + 6 * bonuses.citadel);
  for (let i = 0; i < bonuses.scouts + 1; i++) assert.equal(refreshCourt(run).cost, 0);
  assert.equal(refreshCourt(run).cost, 1);
  for (const offer of run.player.shop) {
    assert.equal(offer.atk, figureById(offer.cardId).atk + bonuses.armory);
    assert.equal(offer.hp, figureById(offer.cardId).hp + bonuses.guard * 2);
  }
  advanceRound(run);
  assert.equal(run.player.authority, 4 + bonuses.treasury);
  assert.equal(refreshCourt(run).cost, 0);
});

test('resume a victory without rolling new choices or double-awarding a Legacy', t => {
  storage(t);
  const run = start();
  run.player.board = [createFigureInstance('alexander')];
  win(run);
  assert.ok(saveDynasty(run, true));
  const restored = gameScene(loadDynasty());
  assert.equal(restored.modal.type, 'report');
  restored.reportContinue();
  assert.equal(restored.modal.type, 'succession');
  assert.deepEqual(restored.run.dynasty.offers, run.dynasty.offers);
  restored.onKey({ key: 'Enter' });
  assert.equal(restored.run.dynasty.chapter, 1);
  restored.onKey({ key: '2' });
  restored.onKey({ key: 'Enter' });
  restored.continueDynasty();
  const saved = loadDynasty();
  assert.equal(saved.report, null);
  assert.equal(saved.run.dynasty.chapter, 2);
  assert.deepEqual(saved.run.dynasty.legacies, { [run.dynasty.offers[1]]: 1 });
  assert.equal(saved.run.campaigns.length, 1);
});

test('a pending discovery and high figure IDs survive a page reload', t => {
  storage(t);
  const run = start();
  run.player.board = [createFigureInstance('scribe'), createFigureInstance('scribe')];
  run.player.shop[0] = createFigureInstance('scribe');
  run.player.shop[2].uid = 'fig-900000';
  assert.ok(buyFigure(run, 0).ok);
  assert.ok(saveDynasty(run));
  const scene = gameScene(loadDynasty());
  assert.equal(scene.modal.type, 'discover');
  const choice = scene.run.pendingDiscovers[0].choices[0];
  const found = chooseDiscover(scene.run, choice.id);
  assert.ok(Number(found.figure.uid.slice(4)) > 900000);
});

test('retirement requires confirmation and defeat ends the dynasty', t => {
  storage(t);
  const run = start();
  run.player.board = [createFigureInstance('alexander')];
  const report = win(run);
  saveDynasty(run, true);
  const scene = gameScene({ run, report });
  scene.reportContinue();
  scene.retireDynasty();
  assert.ok(loadDynasty());
  scene.onKey({ key: 'Escape' });
  assert.equal(scene.modal.retiring, false);
  scene.retireDynasty();
  scene.retireDynasty();
  assert.equal(scene.modal.type, 'gameOver');
  assert.equal(loadDynasty(), null);

  const other = start();
  other.player.stability = 1;
  other.player.board = [createFigureInstance('scribe')];
  getRival(other).board = [createFigureInstance('alexander')];
  const loss = resolveRound(other, preparePlayerCombat(other), 'vanguard');
  saveDynasty(other, true);
  const defeat = gameScene(loadDynasty());
  assert.equal(loss.result, 'defeat');
  defeat.reportContinue();
  assert.equal(defeat.modal.type, 'gameOver');
  assert.equal(loadDynasty(), null);
});

test('Classic leaves the Endless slot untouched and replacement can be cancelled', t => {
  storage(t);
  const run = start();
  saveDynasty(run);
  const classic = createGame('napoleon');
  classic.player.board = [createFigureInstance('alexander')];
  const scene = gameScene({ run: classic, report: win(classic) });
  scene.reportContinue();
  assert.equal(scene.modal.type, 'gameOver');
  assert.equal(beginNextChapter(classic, classic.player.board[0].uid, 'armory'), false);
  assert.deepEqual(loadDynasty().run, run);
  const menu = new MenuScene();
  Object.assign(menu, { layout() {}, saved: loadDynasty(), endless: true });
  menu.choose(0);
  assert.equal(menu.replacing, 0);
  menu.onKey({ key: 'Escape' });
  assert.equal(menu.replacing, null);
  assert.deepEqual(loadDynasty().run, run);
});

test('low storage drops older recordings only from the saved copy', t => {
  storage(t, 1);
  const run = start();
  run.player.board = [createFigureInstance('alexander')];
  win(run);
  beginNextChapter(run, run.player.board[0].uid, run.dynasty.offers[0]);
  win(run);
  assert.ok(saveDynasty(run, true));
  assert.equal(run.campaigns.length, 2);
  const restored = loadDynasty();
  assert.equal(restored.run.campaigns.length, 1);
  assert.equal(restored.report.chapter, 2);
  clearDynasty();
  assert.equal(loadDynasty(), null);
});

test('failed storage never forces a player out of an active run', t => {
  storage(t);
  const scene = gameScene({ run: start() });
  localStorage.setItem = () => { throw new Error('Storage disabled'); };
  scene.openDynasty();
  scene.saveAndQuit();
  assert.equal(scene.saveFailed, true);
  assert.equal(scene.modal.type, 'dynasty');
  assert.equal(loadDynasty(), null);
  scene.closeModal();
  assert.equal(scene.modal, null);
});
