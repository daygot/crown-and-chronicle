import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceRound, createFigureInstance, createGame, getRival, preparePlayerCombat, resolveRound
} from '../src/game/engine.js';

// Exercise the actual scene transitions without starting a renderer.
globalThis.Phaser = { Scene: class {} };
globalThis.window = { matchMedia: () => ({ matches: false }) };
const { GameScene } = await import('../src/scenes/GameScene.js');
const { BattleScene } = await import('../src/scenes/BattleScene.js');

function fight(game) {
  const setup = preparePlayerCombat(game);
  assert.ok(setup.ok);
  return resolveRound(game, setup, 'phalanx');
}

function court(data) {
  const scene = new GameScene();
  scene.init(data);
  scene.render = () => {};
  scene.setField = () => {};
  scene.reduced = true;
  return scene;
}

function replay(scene, expected) {
  const snapshot = structuredClone(scene.run);
  let returned;
  scene.scene = { start(name, data) {
    assert.equal(name, 'Battle');
    assert.equal(data.report, expected);
    assert.equal(data.replaying, true);
    const battle = new BattleScene();
    battle.campaign = data;
    battle.scene = { start(next, payload) {
      assert.equal(next, 'Game');
      returned = court(payload);
    } };
    battle.finish();
  } };
  scene.onKey({ key: 'p' });
  assert.deepEqual(returned.run, snapshot);
  return returned;
}

test('recordings survive board changes and stay independent of Memoirs', () => {
  const game = createGame('napoleon');
  game.player.board = Array.from({ length: 7 }, () => createFigureInstance('alexander'));
  getRival(game).board = [{ ...createFigureInstance('alexander'), atk: 100, hp: 500 }];
  const first = fight(game);
  const saved = structuredClone(first);
  assert.equal(game.player.chronicle.length, 5);
  assert.equal(first.replay.opening[0].length, 7);
  advanceRound(game);
  game.player.board[0].atk += 10;
  const second = fight(game);
  assert.deepEqual(game.campaigns, [saved, second]);
  assert.deepEqual(createGame('napoleon').campaigns, []);
});

test('replaying the live report still allows exactly one advance', () => {
  const run = createGame('napoleon');
  run.player.board = [createFigureInstance('alexander')];
  const report = fight(run);
  const scene = replay(court({ run, report }), report);
  assert.equal(scene.modal.type, 'report');
  scene.reportContinue();
  scene.reportContinue();
  assert.equal(run.round, 2);
  assert.equal(run.campaigns.length, 1);
});

test('archived reports preserve selection and cannot advance the Court or restart the game', () => {
  const run = createGame('napoleon');
  run.player.board = [createFigureInstance('alexander')];
  const first = fight(run);
  advanceRound(run);
  fight(run);
  advanceRound(run);
  const selected = { type: 'shop', index: 0 };
  const scene = court({ run, selected });
  scene.onKey({ key: 'c' });
  scene.onKey({ key: 'ArrowRight' });
  assert.equal(scene.modal.index, 1);
  scene.onKey({ key: 'ArrowLeft' });
  scene.onKey({ key: 'ArrowLeft' });
  const back = replay(scene, first);
  back.onKey({ key: 'Enter' });
  back.onKey({ key: ' ' });
  back.reportContinue();
  assert.deepEqual(back.modal, { type: 'chronicle', index: 0 });
  assert.equal(run.round, 3);
  back.onKey({ key: 'Escape' });
  assert.equal(back.modal, null);
  assert.deepEqual(back.selected, selected);

  run.player.stability = 1;
  getRival(run).board = [{ ...createFigureInstance('alexander'), atk: 100, hp: 500 }];
  const last = fight(run);
  assert.ok(last.over);
  const results = court({ run, report: last });
  results.reportContinue();
  results.openChronicle();
  results.turnPage(-1);
  const review = replay(results, run.campaigns[1]);
  review.closeModal();
  assert.equal(review.modal.type, 'gameOver');
  assert.equal(run.result, 'defeat');
});
