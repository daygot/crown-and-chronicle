import assert from 'node:assert/strict';
import test from 'node:test';
import { startTutorial, lessonFor } from '../src/game/tutorial.js';
import {
  buyFigure, toggleFreeze, preparePlayerCombat, resolveRound, advanceRound, useDecree, createGame
} from '../src/game/engine.js';

for (const plan of ['vanguard', 'phalanx', 'envelopment']) {
  test(`Tutorial reaches a playable second round with ${plan}`, () => {
    const run = startTutorial();
    const p = run.player;
    const kept = p.shop[0].uid;
    const selected = index => ({ type: 'shop', index });
    assert.equal(run.dynasty, null);
    assert.equal(p.authority, 3);
    assert.equal(lessonFor(run).step, 1);
    assert.equal(lessonFor(run, selected(0)).step, 1);
    assert.equal(lessonFor(run, selected(1)).step, 2);
    assert.ok(buyFigure(run, 1).ok);
    assert.equal(p.authority, 0);
    assert.equal(lessonFor(run).step, 3);
    assert.ok(toggleFreeze(run));
    assert.equal(lessonFor(run).step, 4);
    const setup = preparePlayerCombat(run);
    assert.ok(setup.ok);
    assert.equal(lessonFor(run, null, { type: 'battlePlan' }).step, 5);
    const report = resolveRound(run, setup, plan);
    const result = lessonFor(run, null, { type: 'report', report });
    assert.equal(result.step, 6);
    assert.ok(result.body.includes(report.rivalDamage ? `rival lost ${report.rivalDamage}`
      : report.playerDamage ? `You lost ${report.playerDamage}` : 'draw'));

    advanceRound(run);
    assert.equal(p.shop[0].uid, kept);
    assert.equal(p.authority, 4);
    assert.equal(lessonFor(run).step, 7);
    assert.equal(lessonFor(run, selected(0)).step, 8);
    assert.ok(buyFigure(run, 0).ok);
    assert.equal(p.authority, 1);
    assert.equal(lessonFor(run).step, 9);
    assert.ok(useDecree(run).ok);
    assert.equal(p.authority, 0);
    assert.equal(p.pending.decree, 'napoleon');
    assert.ok(lessonFor(run).done);
    assert.deepEqual(p.board.map(card => card.cardId), ['border_envoy', 'border_envoy']);
    assert.ok(preparePlayerCombat(run).ok);
  });
}

test('Retry starts fresh and ordinary games do not enter the tutorial', () => {
  const first = startTutorial();
  buyFigure(first, 1);
  const retry = startTutorial();
  assert.equal(retry.player.board.length, 0);
  assert.equal(lessonFor(retry).step, 1);
  assert.equal(retry.tutorial, true);
  assert.equal(createGame('napoleon').tutorial, undefined);
  assert.equal(createGame('napoleon', { endless: true }).tutorial, undefined);
});
