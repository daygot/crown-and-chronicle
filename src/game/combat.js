// Auto-combat resolver. Pure logic: no Phaser objects and no UI.
// Both sides receive cloned combatants; original board figures are only
// touched by the caller through the returned permanentBuffs / renown ids.

import { MAX_BOARD, TOKENS } from '../data/cards.js';

let tokenCounter = 0;

export function simulateCombat(leftInput, rightInput, opts = {}) {
  const log = [];
  const say = (message) => log.push(message);

  const sides = {
    left: makeSide('left', leftInput),
    right: makeSide('right', rightInput)
  };
  sides.left.enemy = sides.right;
  sides.right.enemy = sides.left;

  // 1. Side-wide opening effects.
  for (const side of [sides.left, sides.right]) {
    applyOpeningBuffs(side, opts);
  }

  // 2. Cross-side debuffs resolve after both boards have their buffs.
  for (const side of [sides.left, sides.right]) {
    const count = side.pending.scorchedEarth || 0;
    if (count > 0) {
      for (const fig of side.enemy.queue) {
        fig.atk = Math.max(0, fig.atk - count);
      }
      say(`Scorched Earth gives the enemy -${count} Attack.`);
    }
  }

  // Capture the real queues, including all opening buffs, before the first blow.
  // Each snapshot is detached from later damage and post-combat upgrades.
  const formation = () => ['left', 'right'].map(key => sides[key].queue.map(fig => ({
    ...publicCombatant(fig), taunt: fig.taunt, shield: fig.divineShield
  })));
  const replay = opts.record ? { opening: formation(), strikes: [] } : null;

  // 3. Attack loop.
  let turn = 'left';
  let guard = 0;
  while (sides.left.queue.length > 0 && sides.right.queue.length > 0 && guard < 240) {
    guard += 1;
    const side = sides[turn];
    const enemy = side.enemy;
    if (side.queue.length === 0 || enemy.queue.length === 0) break;

    const attacker = side.queue.shift();
    if (attacker.hp <= 0) {
      turn = other(turn);
      continue;
    }

    const target = chooseTarget(side, enemy, attacker);
    if (!target) {
      side.queue.unshift(attacker);
      break;
    }

    side.attacksMade += 1;

    // Alexander rallies other Conquerors before dealing damage.
    if (attacker.cardId === 'alexander') {
      const bonus = attacker.legend ? 2 : 1;
      for (const friend of side.queue) {
        if (friend !== attacker && friend.callings.includes('conqueror')) {
          friend.atk += bonus;
        }
      }
      say(`${attacker.name} rallies the Conquerors (+${bonus} Attack).`);
    }

    // Borrowed Arrows applies to the first attack made by this side.
    let bonusDamage = 0;
    if (side.attacksMade === 1 && side.firstAttackBonus > 0) {
      bonusDamage = side.firstAttackBonus;
    }

    const atkBefore = attacker.atk;
    const defBefore = target.atk;
    const strikes = [];
    const hit = (fig, amount, defender, source, dealer) => {
      if (amount > 0 && replay) strikes.push({ uid: fig.uid, amount, blocked: fig.divineShield });
      applyDamage(fig, amount, defender, source, dealer);
    };
    let targetDied = false;

    if (bonusDamage > 0) {
      say(`Borrowed Arrows deals ${bonusDamage} to ${target.name} first.`);
      hit(target, bonusDamage, enemy, side, attacker);
      if (target.hp <= 0) {
        targetDied = true;
      }
    }

    if (!targetDied) {
      // Simultaneous combat damage.
      hit(target, atkBefore, enemy, side, attacker);
      hit(attacker, defBefore, side, enemy, target);
      say(`${attacker.name} (${atkBefore} ATK) strikes ${target.name} (${defBefore} ATK).`);
      if (target.hp <= 0) targetDied = true;
    }

    const attackerDied = attacker.hp <= 0;

    // Genghis gains a permanent buff only if it survives the exchange.
    if (attacker.cardId === 'genghis' && !attackerDied && targetDied) {
      const bonus = attacker.legend ? 2 : 1;
      attacker.atk += bonus;
      attacker.hp += bonus;
      attacker.permAtk += bonus;
      attacker.permHp += bonus;
      say(`${attacker.name} gains +${bonus}/+${bonus} permanently.`);
    }

    if (targetDied) {
      removeFromQueue(enemy.queue, target);
      say(`${target.name} falls.`);
      handleDeath(target, enemy, side, say);
    }

    if (attackerDied) {
      say(`${attacker.name} falls.`);
      handleDeath(attacker, side, enemy, say);
    } else {
      side.queue.push(attacker);
    }

    replay?.strikes.push({
      attacker: attacker.uid, target: target.uid, arrows: bonusDamage,
      hits: strikes, after: formation()
    });
    if (sides.left.queue.length === 0 || sides.right.queue.length === 0) break;
    turn = other(turn);
  }

  // 4. Resolve survivors and damage.
  const leftSurvivors = sides.left.queue.map(publicCombatant);
  const rightSurvivors = sides.right.queue.map(publicCombatant);
  const leftAlive = leftSurvivors.length > 0;
  const rightAlive = rightSurvivors.length > 0;

  let winner = 'draw';
  if (leftAlive && !rightAlive) winner = 'left';
  else if (rightAlive && !leftAlive) winner = 'right';
  else if (leftAlive && rightAlive) {
    // Extremely unlikely guard fallback: compare remaining board weight.
    const leftWeight = leftSurvivors.reduce((sum, f) => sum + f.atk + f.hp, 0);
    const rightWeight = rightSurvivors.reduce((sum, f) => sum + f.atk + f.hp, 0);
    if (leftWeight > rightWeight) winner = 'left';
    else if (rightWeight > leftWeight) winner = 'right';
  }

  const cap = opts.damageCap ?? 15;
  let damage = 0;
  if (winner === 'left') {
    damage = Math.min(cap, leftSurvivors.reduce((sum, f) => sum + f.era, 0));
  } else if (winner === 'right') {
    damage = Math.min(cap, rightSurvivors.reduce((sum, f) => sum + f.era, 0));
  }

  return {
    replay,
    winner,
    damage,
    leftSurvivors,
    rightSurvivors,
    leftRenownUid: highestOriginalSurvivor(sides.left.queue),
    rightRenownUid: highestOriginalSurvivor(sides.right.queue),
    permanentBuffs: {
      left: permanentBuffsFor(sides.left.queue),
      right: permanentBuffsFor(sides.right.queue)
    },
    log
  };
}

function makeSide(key, input) {
  return {
    key,
    leaderId: input.leaderId || null,
    stability: input.stability ?? 30,
    plan: input.plan || 'vanguard',
    decree: input.decree || null,
    edictsCastThisTurn: input.edictsCastThisTurn || 0,
    pending: {
      mobilization: input.pending?.mobilization || 0,
      borrowedArrows: input.pending?.borrowedArrows || 0,
      grandEmbassy: input.pending?.grandEmbassy || [],
      scorchedEarth: input.pending?.scorchedEarth || 0
    },
    queue: (input.board || []).map((fig) => makeCombatant(fig, false)),
    attacksMade: 0,
    firstAttackBonus: 0,
    enemy: null
  };
}

function makeCombatant(fig, summoned, overrides = {}) {
  return {
    uid: fig.uid || `summon-${++tokenCounter}`,
    sourceUid: summoned ? null : fig.uid || null,
    cardId: fig.cardId,
    name: fig.name,
    era: fig.era,
    callings: [...(fig.callings || [])],
    atk: fig.atk,
    hp: fig.hp,
    legend: !!fig.legend,
    renown: fig.renown || 0,
    token: !!fig.token,
    summoned: !!summoned,
    taunt: false,
    divineShield: false,
    ignoresTaunt: fig.cardId === 'hannibal',
    divineShieldTriggered: false,
    permAtk: 0,
    permHp: 0,
    ...overrides
  };
}

function applyOpeningBuffs(side, opts) {
  const { queue } = side;

  if (opts.totalWar) {
    for (const fig of queue) fig.atk += 2;
  }

  if (queue.length === 0) return;

  const unique = new Set();
  for (const fig of queue) for (const c of fig.callings) unique.add(c);
  const uniqueCount = unique.size;

  // Battle Plan.
  if (side.plan === 'vanguard') {
    let bonus = 2;
    if (side.leaderId === 'napoleon') bonus = Math.max(bonus, 3);
    for (const fig of queue) {
      if (fig.cardId === 'charlemagne') bonus = Math.max(bonus, fig.legend ? 8 : 4);
    }
    queue[0].atk += bonus;
    // The plan log is emitted by the caller's report; keep the line short.
  } else if (side.plan === 'phalanx') {
    queue[queue.length - 1].taunt = true;
    queue[queue.length - 1].hp += 3;
    for (const fig of queue) fig.hp += 1;
  }
  // Envelopment needs no stat change; the first attack reads side.plan.

  // Leader passives.
  if (side.leaderId === 'netanyahu') {
    const bonus = Math.min(3, uniqueCount);
    if (bonus > 0) for (const fig of queue) fig.hp += bonus;
  }
  if (side.leaderId === 'lincoln' && queue.length >= 4) {
    for (const fig of queue) {
      fig.atk += 1;
      fig.hp += 1;
    }
  }

  // Figure auras.
  for (const fig of queue) {
    if (fig.cardId === 'churchill' && side.stability < 15) {
      const bonus = fig.legend ? 4 : 2;
      for (const friend of queue) {
        friend.atk += bonus;
        friend.hp += bonus;
      }
    }
  }

  for (const fig of queue) {
    if (fig.cardId === 'ashoka') {
      const per = fig.legend ? 2 : 1;
      const bonus = uniqueCount * per;
      for (const friend of queue) {
        friend.atk += bonus;
        friend.hp += bonus;
      }
    }
  }

  if (uniqueCount >= 3) {
    for (const fig of queue) {
      if (fig.cardId === 'pericles') {
        const bonus = fig.legend ? 2 : 1;
        for (const friend of queue) friend.hp += bonus;
      }
    }
  }

  for (const fig of queue) {
    if (fig.cardId === 'tokugawa') {
      const rightmost = queue[queue.length - 1];
      rightmost.taunt = true;
      rightmost.hp += fig.legend ? 4 : 2;
    }
  }

  for (const fig of queue) {
    if (fig.cardId === 'border_envoy') {
      const target = queue[Math.floor(Math.random() * queue.length)];
      target.hp += fig.legend ? 2 : 1;
    }
  }

  // Leader Decree and queued Edict effects (player side).
  if (side.decree === 'napoleon') {
    queue[0].atk += 2;
    queue[0].hp += 1;
  } else if (side.decree === 'netanyahu') {
    const rightmost = queue[queue.length - 1];
    rightmost.taunt = true;
    rightmost.hp += 2;
  } else if (side.decree === 'cleopatra') {
    const strongest = strongestFigure(queue);
    const bonus = 1 + side.edictsCastThisTurn;
    strongest.atk += bonus;
    strongest.hp += bonus;
  } else if (side.decree === 'lincoln') {
    for (const fig of queue) fig.hp += 1;
  } else if (side.decree === 'joan') {
    strongestFigure(queue).divineShield = true;
  }

  const mobilization = side.pending.mobilization || 0;
  if (mobilization > 0) {
    for (const fig of queue) {
      fig.atk += mobilization;
      fig.hp += mobilization;
    }
  }

  const embassies = side.pending.grandEmbassy || [];
  for (const calling of embassies) {
    for (const fig of queue) {
      if (fig.callings.includes(calling)) {
        fig.atk += 1;
        fig.hp += 1;
      }
    }
  }

  side.firstAttackBonus = (side.pending.borrowedArrows || 0) * 2;
}

function chooseTarget(side, enemy, attacker) {
  const living = enemy.queue.filter((f) => f.hp > 0);
  if (living.length === 0) return null;

  if (side.attacksMade === 0 && side.plan === 'envelopment') {
    let best = living[0];
    for (const fig of living) {
      if (fig.hp < best.hp) best = fig;
    }
    return best;
  }

  if (attacker.ignoresTaunt) {
    const nonTaunt = living.filter((f) => !f.taunt);
    return pickRandom(nonTaunt.length > 0 ? nonTaunt : living);
  }

  const taunts = living.filter((f) => f.taunt);
  return pickRandom(taunts.length > 0 ? taunts : living);
}

function applyDamage(target, amount, targetSide, sourceSide, source) {
  if (amount <= 0 || target.hp <= 0) return;

  if (target.divineShield) {
    target.divineShield = false;
    target.divineShieldTriggered = true;
    if (targetSide.leaderId === 'joan') {
      target.atk += 1;
      target.hp += 1;
      target.permAtk += 1;
      target.permHp += 1;
    }
    return;
  }

  target.hp -= amount;
}

function removeFromQueue(queue, target) {
  const index = queue.indexOf(target);
  if (index >= 0) queue.splice(index, 1);
}

function handleDeath(dead, deadSide, enemySide, say) {
  // Summoned copies do not recurse their own deathrattles.
  if (dead.summoned) return;

  if (dead.cardId === 'boudica') {
    const count = dead.legend ? 2 : 1;
    let summoned = 0;
    for (let i = 0; i < count; i++) {
      if (deadSide.queue.length >= MAX_BOARD) break;
      const token = TOKENS.rebel;
      deadSide.queue.push(makeCombatant({
        uid: `rebel-${++tokenCounter}`,
        cardId: token.id,
        name: token.name,
        era: token.era,
        callings: token.callings,
        atk: token.atk,
        hp: token.hp,
        token: true,
        legend: false
      }, true));
      summoned += 1;
    }
    if (summoned > 0) say(`Boudica's deathrattle summons ${summoned} Rebel${summoned > 1 ? 's' : ''}.`);
  }

  if (dead.cardId === 'unknown_soldier') {
    const count = dead.legend ? 2 : 1;
    let summoned = 0;
    for (let i = 0; i < count; i++) {
      if (deadSide.queue.length >= MAX_BOARD) break;
      deadSide.queue.push(makeCombatant({
        uid: `echo-${++tokenCounter}`,
        cardId: 'unknown_soldier',
        name: dead.name,
        era: dead.era,
        callings: dead.callings,
        atk: dead.atk,
        hp: 1,
        legend: false,
        token: true
      }, true));
      summoned += 1;
    }
    if (summoned > 0) say(`The Unknown Soldier leaves ${summoned} echo${summoned > 1 ? 'es' : ''} behind.`);
  }
}

function publicCombatant(fig) {
  return {
    uid: fig.uid,
    sourceUid: fig.sourceUid,
    cardId: fig.cardId,
    name: fig.name,
    era: fig.era,
    atk: fig.atk,
    hp: fig.hp,
    legend: fig.legend,
    summoned: fig.summoned
  };
}

function highestOriginalSurvivor(queue) {
  let best = null;
  for (const fig of queue) {
    if (!fig.sourceUid) continue;
    if (!best || fig.atk > best.atk) best = fig;
  }
  return best ? best.sourceUid : null;
}

function permanentBuffsFor(queue) {
  return queue
    .filter((fig) => fig.sourceUid && (fig.permAtk > 0 || fig.permHp > 0))
    .map((fig) => ({ uid: fig.sourceUid, atk: fig.permAtk, hp: fig.permHp }));
}

function strongestFigure(queue) {
  let best = queue[0];
  for (const fig of queue) {
    if (fig.atk > best.atk) best = fig;
  }
  return best;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function other(sideKey) {
  return sideKey === 'left' ? 'right' : 'left';
}
