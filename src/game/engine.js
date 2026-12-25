// Game-state engine for the Crown & Chronicle prototype.
// The engine owns the rules and the AI; scenes own presentation.

import {
  MAX_BOARD, START_STABILITY, ERA_COSTS, LEADERS, FIGURES, EDICTS,
  CALLING_ORDER, leaderById, figureById, edictById, turningPointForRound,
  nextTurningPointAfter, figuresForEra, edictsForEra
} from '../data/cards.js';
import { simulateCombat } from './combat.js';
import { LEGACIES, HISTORY_LIMIT, heirs, rivalStrength } from './dynasty.js';

let uidCounter = 0;

// A reload resets the module counter, but saved boards and offers keep their IDs.
export function reserveFigureIds(game) {
  const figures = [...game.player.board, ...game.player.shop, ...game.rivals.flatMap(r => r.board)];
  for (const figure of figures) {
    if (figure) uidCounter = Math.max(uidCounter, Number(figure.uid.slice(4)));
  }
}

function newUid() {
  uidCounter += 1;
  return `fig-${uidCounter}`;
}

export function authorityForRound(round) {
  return Math.min(10, 2 + round);
}

export function courtSlots(era) {
  return [0, 3, 4, 5, 5, 6, 6][era] || 6;
}

export function defaultPending() {
  return {
    decree: null,
    mobilization: 0,
    borrowedArrows: 0,
    grandEmbassy: [],
    scorchedEarth: 0
  };
}

export function createFigureInstance(cardId, bonuses = {}) {
  const card = figureById(cardId);
  return {
    uid: newUid(),
    cardId: card.id,
    name: card.name,
    text: card.text,
    era: card.era,
    callings: [...card.callings],
    atk: card.atk + (bonuses.armory ?? 0),
    hp: card.hp + 2 * (bonuses.guard ?? 0),
    legend: false,
    renown: 0,
    token: !!card.token
  };
}

export function createGame(playerLeaderId, { endless = false } = {}) {
  const dynasty = endless ? { chapter: 1, completedRounds: 0, legacies: {}, offers: [] } : null;
  return createChapter(playerLeaderId, dynasty);
}

function createChapter(playerLeaderId, dynasty, heir = null) {
  const strength = rivalStrength(dynasty?.chapter ?? 1);
  const otherLeaders = shuffle(LEADERS.filter((leader) => leader.id !== playerLeaderId));
  const rivals = otherLeaders.slice(0, 3).map((leader, index) => ({
    id: `rival-${index}`,
    leaderId: leader.id,
    name: leader.name,
    title: leader.title,
    stability: START_STABILITY,
    era: 1,
    board: createAiBoard(1, strength),
    alive: true,
    momentum: 0,
    ascendedThisRound: false
  }));

  const game = {
    round: 1,
    dynasty,
    player: createPlayer(playerLeaderId),
    rivals,
    rivalId: null,
    activeTurningPoint: turningPointForRound(1),
    pendingDiscovers: [],
    // Keep battle recordings separate from the five fallen figures used by Memoirs.
    campaigns: [],
    over: false,
    result: null,
    stats: { battlesWon: 0, legends: 0, damageDealt: 0 }
  };

  if (heir) game.player.board.push(heir);
  game.player.stability += 6 * (dynasty?.legacies.citadel ?? 0);
  startPlayerTurn(game);
  return game;
}

// Validate both selections before touching the completed chapter.
export function beginNextChapter(game, uid, legacy) {
  const d = game.dynasty;
  if (!d || !game.over || game.result !== 'victory' || !d.offers.includes(legacy)) return false;
  const heir = heirs(game).find(f => f.uid === uid);
  if (!heir) return false;
  if (!heir.legend) {
    makeLegend(heir);
    game.stats.legends += 1;
  }
  const next = createChapter(game.player.leaderId, {
    chapter: d.chapter + 1,
    completedRounds: d.completedRounds + game.round,
    legacies: { ...d.legacies, [legacy]: (d.legacies[legacy] ?? 0) + 1 },
    offers: []
  }, heir);
  Object.assign(game, next, { stats: game.stats, campaigns: game.campaigns });
  return true;
}

export function createPlayer(leaderId) {
  return {
    leaderId,
    stability: START_STABILITY,
    authority: 0,
    era: 1,
    board: [],
    shop: [],
    edictOffer: null,
    frozen: false,
    decreeUsed: false,
    edictsCastThisTurn: 0,
    refreshUsedThisTurn: 0,
    freeRefreshesThisTurn: 0,
    permanentFreeRefresh: false,
    nextTurnAuthority: 0,
    ascendDiscount: 0,
    momentum: 0,
    ascendedThisRound: false,
    pending: defaultPending(),
    chronicle: []
  };
}

export function startPlayerTurn(game) {
  const p = game.player;
  game.activeTurningPoint = turningPointForRound(game.round);

  const mansa = mansaAuthority(p.board);
  p.authority = authorityForRound(game.round) + p.nextTurnAuthority + mansa + (game.dynasty?.legacies.treasury ?? 0);
  p.nextTurnAuthority = 0;
  p.decreeUsed = false;
  p.edictsCastThisTurn = 0;
  p.refreshUsedThisTurn = 0;
  p.freeRefreshesThisTurn = game.dynasty?.legacies.scouts ?? 0;
  p.pending = defaultPending();
  p.ascendedThisRound = false;

  if (p.frozen) {
    p.frozen = false;
  } else {
    p.shop = nextOffers(game);
    p.edictOffer = p.era >= 2 ? rollEdict(p.era) : null;
  }

  game.rivalId = pickRival(game);
}

export function advanceRound(game) {
  if (game.over) return game;
  const p = game.player;

  if (p.ascendedThisRound) p.momentum = 0;
  else p.momentum = Math.min(4, p.momentum + 1);
  p.ascendedThisRound = false;

  game.round += 1;
  game.activeTurningPoint = turningPointForRound(game.round);

  for (const ai of game.rivals) {
    if (!ai.alive) continue;
    if (ai.ascendedThisRound) ai.momentum = 0;
    else ai.momentum = Math.min(4, ai.momentum + 1);
    ai.ascendedThisRound = false;
  }

  for (const ai of game.rivals) {
    if (ai.alive) recruitAi(ai, game);
  }

  startPlayerTurn(game);
  return game;
}

export function getRival(game) {
  return game.rivals.find((rival) => rival.id === game.rivalId && rival.alive) || null;
}

export function getAliveRivals(game) {
  return game.rivals.filter((rival) => rival.alive);
}

function pickRival(game) {
  const alive = getAliveRivals(game);
  if (alive.length === 0) return null;
  const previous = game.rivalId;
  const fresh = alive.filter((rival) => rival.id !== previous);
  const pool = fresh.length > 0 ? fresh : alive;
  return pickRandom(pool).id;
}

export function getUpcomingTurningPoint(game) {
  return nextTurningPointAfter(game.round);
}

// ── Shop / recruitment ──────────────────────────────────────────────────────

function nextOffers(game) {
  const { era } = game.player;
  if (game.market) return game.market.deal(era, courtSlots(era));
  return rollCourt(era, courtSlots(era), game.dynasty?.legacies);
}

export function rollCourt(era, count, bonuses) {
  const current = FIGURES.filter((figure) => figure.era === era);
  const lower = FIGURES.filter((figure) => figure.era < era);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    let card;
    if (current.length > 0 && (lower.length === 0 || Math.random() < 0.64)) {
      card = pickRandom(current);
    } else {
      card = pickRandom(lower);
    }
    out.push(createFigureInstance(card.id, bonuses));
  }
  if (era > 1 && current.length > 0 && !out.some((figure) => figure.era === era)) {
    out[0] = createFigureInstance(pickRandom(current).id, bonuses);
  }
  return out;
}

export function rollEdict(era) {
  const pool = edictsForEra(era);
  return pool.length > 0 ? pickRandom(pool) : null;
}

export function discoverChoices(era) {
  const targetEra = Math.min(6, era + 1);
  const primary = shuffle(figuresForEra(targetEra));
  const fallback = shuffle(FIGURES.filter((figure) => figure.era < targetEra));
  return [...primary, ...fallback].slice(0, 3);
}

export function figureCost(game) {
  return game.activeTurningPoint?.id === 'revolution' ? 2 : 3;
}

function hasFreeFirstRefresh(game) {
  const p = game.player;
  if (p.refreshUsedThisTurn === 0) {
    if (p.leaderId === 'cleopatra') return true;
    if (p.permanentFreeRefresh) return true;
    if (game.activeTurningPoint?.id === 'industrial') return true;
  }
  return false;
}

export function canFreeRefresh(game) {
  return game.player.freeRefreshesThisTurn > 0 || hasFreeFirstRefresh(game);
}

export function refreshCost(game) {
  return canFreeRefresh(game) ? 0 : 1;
}

export function refreshCourt(game) {
  const p = game.player;
  if (game.over) return { ok: false, reason: 'The match is over.' };
  const free = canFreeRefresh(game);
  const keepScouts = game.dynasty?.legacies.scouts && hasFreeFirstRefresh(game);
  if (!free && p.authority < 1) {
    return { ok: false, reason: 'Not enough Authority to refresh.' };
  }
  if (free && p.freeRefreshesThisTurn > 0 && !keepScouts) {
    p.freeRefreshesThisTurn -= 1;
  } else if (!free) {
    p.authority -= 1;
  }
  p.refreshUsedThisTurn += 1;
  p.shop = nextOffers(game);
  p.frozen = false;
  return { ok: true, cost: free ? 0 : 1 };
}

export function toggleFreeze(game) {
  const p = game.player;
  p.frozen = !p.frozen;
  return p.frozen;
}

export function canTriple(board, cardId) {
  return board.filter((figure) => !figure.legend && figure.cardId === cardId).length >= 2;
}

export function buyFigure(game, shopIndex) {
  const p = game.player;
  if (game.over) return { ok: false, reason: 'The match is over.' };
  const figure = p.shop[shopIndex];
  if (!figure) return { ok: false, reason: 'That offer is already gone.' };

  const cost = figureCost(game);
  if (p.authority < cost) {
    return { ok: false, reason: `Need ${cost} Authority to recruit ${figure.name}.` };
  }

  const wouldTriple = canTriple(p.board, figure.cardId);
  if (p.board.length >= MAX_BOARD && !wouldTriple) {
    return { ok: false, reason: 'Your court is full. Sell a figure first.' };
  }

  p.authority -= cost;
  p.shop[shopIndex] = null;
  p.board.push(figure);

  const triples = combineTriples(p.board);
  if (triples.length > 0) {
    game.stats.legends += triples.length;
    for (const triple of triples) {
      game.pendingDiscovers = game.pendingDiscovers || [];
      game.pendingDiscovers.push({
        source: triple.name,
        choices: game.market ? game.market.discover(triple.era) : discoverChoices(triple.era)
      });
    }
  }

  return { ok: true, cost, triples };
}

export function chooseDiscover(game, cardId) {
  const pending = game.pendingDiscovers?.[0];
  if (!pending) return { ok: false, reason: 'There is no discovery to resolve.' };
  if (!pending.choices.some((choice) => choice.id === cardId)) {
    return { ok: false, reason: 'That figure is not part of this discovery.' };
  }
  if (game.player.board.length >= MAX_BOARD) {
    return { ok: false, reason: 'Your court is full.' };
  }
  const figure = createFigureInstance(cardId, game.dynasty?.legacies);
  game.player.board.push(figure);
  const triples = combineTriples(game.player.board);
  if (triples.length > 0) {
    game.stats.legends += triples.length;
    for (const triple of triples) {
      game.pendingDiscovers.push({
        source: triple.name,
        choices: game.market ? game.market.discover(triple.era) : discoverChoices(triple.era)
      });
    }
  }
  game.pendingDiscovers.shift();
  if (game.pendingDiscovers.length === 0) game.pendingDiscovers = [];
  return { ok: true, figure, triples };
}

export function sellFigure(game, uid) {
  const p = game.player;
  const index = p.board.findIndex((figure) => figure.uid === uid);
  if (index < 0) return { ok: false, reason: 'That figure is not in your court.' };
  const figure = p.board[index];
  let gain = figure.legend ? 3 : 1;
  if (game.activeTurningPoint?.id === 'revolution') gain += 1;
  p.board.splice(index, 1);
  p.authority += gain;
  return { ok: true, gain, figure };
}

export function moveFigure(game, uid, direction) {
  const board = game.player.board;
  const index = board.findIndex((figure) => figure.uid === uid);
  if (index < 0) return { ok: false };
  const target = index + direction;
  if (target < 0 || target >= board.length) return { ok: false };
  [board[index], board[target]] = [board[target], board[index]];
  return { ok: true };
}

// ── Ascension ───────────────────────────────────────────────────────────────

export function qinDiscount(board) {
  return board
    .filter((figure) => figure.cardId === 'qin')
    .reduce((sum, figure) => sum + (figure.legend ? 6 : 3), 0);
}

export function ascendCost(game) {
  const p = game.player;
  if (p.era >= 6) return null;
  const base = ERA_COSTS[p.era];
  const industrial = game.activeTurningPoint?.id === 'industrial' ? 1 : 0;
  const cost = base - p.momentum - p.ascendDiscount - qinDiscount(p.board) - industrial;
  return Math.max(3, cost);
}

export function ascend(game) {
  const p = game.player;
  if (game.over) return { ok: false, reason: 'The match is over.' };
  const cost = ascendCost(game);
  if (cost == null) return { ok: false, reason: 'You already stand in the Modern Age.' };
  if (p.authority < cost) return { ok: false, reason: `Need ${cost} Authority to Ascend.` };

  p.authority -= cost;
  p.era += 1;
  p.ascendedThisRound = true;
  p.momentum = 0;
  p.ascendDiscount = 0;
  p.frozen = false;

  p.shop = nextOffers(game);
  p.edictOffer = p.era >= 2 ? rollEdict(p.era) : null;

  let authorityGain = 0;
  for (const figure of p.board) {
    if (figure.cardId === 'augustus') {
      authorityGain += figure.legend ? 4 : 2;
    }
  }
  p.authority += authorityGain;

  return { ok: true, cost, authorityGain, era: p.era };
}

// ── Edicts and Decrees ──────────────────────────────────────────────────────

export function leonardoDiscount(board) {
  return board
    .filter((figure) => figure.cardId === 'leonardo')
    .reduce((sum, figure) => sum + (figure.legend ? 2 : 1), 0);
}

export function edictCost(game, edict, opts = {}) {
  const p = game.player;
  let reductions = 0;
  if (p.leaderId === 'zhuge' && p.edictsCastThisTurn === 0) reductions += 1;
  reductions += leonardoDiscount(p.board);
  if (game.activeTurningPoint?.id === 'industrial') reductions += 1;
  if (opts.extraReduction) reductions += opts.extraReduction;
  const minimum = opts.allowZero ? 0 : 1;
  return Math.max(minimum, edict.cost - reductions);
}

export function canCastEdict(game, edict) {
  if (!edict) return false;
  const p = game.player;
  if (edict.id === 'memoirs') return p.chronicle.length > 0 && p.board.length < MAX_BOARD &&
    (!game.market || game.market.available(p.chronicle.at(-1).cardId));
  if (edict.id === 'the_long_march') return p.board.length > 0;
  if (edict.id === 'mobilization' || edict.id === 'borrowed_arrows' || edict.id === 'grand_embassy') {
    return p.board.length > 0;
  }
  return true;
}

export function buyEdict(game) {
  const p = game.player;
  if (game.over) return { ok: false, reason: 'The match is over.' };
  const edict = p.edictOffer;
  if (!edict) return { ok: false, reason: 'The Archive is empty.' };
  if (!canCastEdict(game, edict)) {
    return { ok: false, reason: 'That Edict has no legal target right now.' };
  }
  const cost = edictCost(game, edict);
  if (p.authority < cost) {
    return { ok: false, reason: `Need ${cost} Authority to cast ${edict.name}.` };
  }
  p.authority -= cost;
  p.edictOffer = null;
  castEdictInternal(game, edict);
  return { ok: true, cost, edict };
}

export function zhugeChoices(game) {
  const p = game.player;
  const pool = shuffle(edictsForEra(p.era));
  const cheap = pool.filter((edict) => edict.cost === 1);
  const rest = pool.filter((edict) => edict.cost !== 1);
  const picks = [];
  if (cheap.length > 0) picks.push(cheap[0]);
  for (const edict of [...rest, ...cheap.slice(1)]) {
    if (picks.length >= 3) break;
    if (!picks.includes(edict)) picks.push(edict);
  }
  return shuffle(picks).map((edict) => ({
    edict,
    cost: edictCost(game, edict, { allowZero: true, extraReduction: 1 }),
    legal: canCastEdict(game, edict)
  }));
}

export function castZhugeEdict(game, edict) {
  const p = game.player;
  if (p.decreeUsed) return { ok: false, reason: 'Your Decree has already been used this turn.' };
  if (!canCastEdict(game, edict)) return { ok: false, reason: 'That Edict has no legal target.' };
  const cost = edictCost(game, edict, { allowZero: true, extraReduction: 1 });
  const total = 1 + cost;
  if (p.authority < total) return { ok: false, reason: `Need ${total} Authority for the Decree and Edict.` };
  p.authority -= total;
  p.decreeUsed = true;
  castEdictInternal(game, edict);
  return { ok: true, total, cost, edict };
}

export function useDecree(game) {
  const p = game.player;
  if (game.over) return { ok: false, reason: 'The match is over.' };
  if (p.decreeUsed) return { ok: false, reason: 'Your Decree has already been used this turn.' };
  if (p.leaderId === 'zhuge') return { ok: false, reason: 'Zhuge Liang chooses an Edict to discover.' };
  if (p.board.length === 0) return { ok: false, reason: 'Recruit a figure before issuing a Decree.' };
  if (p.authority < 1) return { ok: false, reason: 'Need 1 Authority to issue a Decree.' };
  p.authority -= 1;
  p.decreeUsed = true;
  p.pending.decree = p.leaderId;
  return { ok: true, leaderId: p.leaderId };
}

function castEdictInternal(game, edict) {
  const p = game.player;
  p.edictsCastThisTurn += 1;

  if (edict.id === 'tax_reform') {
    p.authority += 1;
    p.freeRefreshesThisTurn += 1;
  } else if (edict.id === 'mobilization') {
    p.pending.mobilization += 1;
  } else if (edict.id === 'borrowed_arrows') {
    p.pending.borrowedArrows += 1;
  } else if (edict.id === 'grand_embassy') {
    const calling = mostCommonCalling(p.board);
    if (calling) p.pending.grandEmbassy.push(calling);
  } else if (edict.id === 'memoirs') {
    const last = p.chronicle[p.chronicle.length - 1];
    if (last && p.board.length < MAX_BOARD) {
      p.board.push(createFigureInstance(last.cardId, game.dynasty?.legacies));
      const triples = combineTriples(p.board);
      if (triples.length > 0) {
        game.stats.legends += triples.length;
        game.pendingDiscovers = game.pendingDiscovers || [];
        for (const triple of triples) {
          game.pendingDiscovers.push({
            source: triple.name,
            choices: game.market ? game.market.discover(triple.era) : discoverChoices(triple.era)
          });
        }
      }
    }
  } else if (edict.id === 'scorched_earth') {
    p.pending.scorchedEarth += 1;
  } else if (edict.id === 'industrialize') {
    p.permanentFreeRefresh = true;
  } else if (edict.id === 'the_long_march') {
    const strongest = strongestFigure(p.board);
    if (strongest) {
      const bonus = p.board.length <= 4 ? 4 : 2;
      strongest.atk += bonus;
      strongest.hp += bonus;
    }
  }

  // Edict-payoff figures trigger after the Edict resolves.
  const scribes = p.board.filter((figure) => figure.cardId === 'scribe');
  for (const scribe of scribes) {
    const bonus = scribe.legend ? 2 : 1;
    scribe.atk += bonus;
    scribe.hp += bonus;
  }

  const catherines = p.board.filter((figure) => figure.cardId === 'catherine');
  for (const catherine of catherines) {
    if (p.board.length === 0) break;
    const target = p.board[Math.floor(Math.random() * p.board.length)];
    const bonus = catherine.legend ? 2 : 1;
    target.atk += bonus;
    target.hp += bonus;
  }

  const hypatias = p.board.filter((figure) => figure.cardId === 'hypatia');
  for (const hypatia of hypatias) {
    p.nextTurnAuthority += hypatia.legend ? 2 : 1;
  }
}

export function mostCommonCalling(board) {
  if (!board || board.length === 0) return null;
  const counts = {};
  for (const figure of board) {
    for (const calling of figure.callings) {
      counts[calling] = (counts[calling] || 0) + 1;
    }
  }
  let best = null;
  let bestCount = -1;
  for (const calling of CALLING_ORDER) {
    const count = counts[calling] || 0;
    if (count > bestCount) {
      best = calling;
      bestCount = count;
    }
  }
  return bestCount > 0 ? best : null;
}

// ── Combat preparation and resolution ───────────────────────────────────────

export function preparePlayerCombat(game) {
  const p = game.player;
  if (game.over) return { ok: false, reason: 'The match is over.' };
  if (p.board.length === 0) {
    return { ok: false, reason: 'Recruit at least one figure before marching to battle.' };
  }
  const rival = getRival(game);
  if (!rival) return { ok: false, reason: 'There is no rival left to face.' };

  const aiPlan = pickAiPlan(rival, p.board);
  const playerHasSunTzu = p.board.some((figure) => figure.cardId === 'sun_tzu');
  const rivalHasMachiavelli = rival.board.some((figure) => figure.cardId === 'machiavelli');
  const insight = playerHasSunTzu && !rivalHasMachiavelli ? aiPlan : null;

  const rivalHasSunTzu = rival.board.some((figure) => figure.cardId === 'sun_tzu');
  const playerHasMachiavelli = p.board.some((figure) => figure.cardId === 'machiavelli');
  const aiWillCounter = rivalHasSunTzu && !playerHasMachiavelli && !playerHasSunTzu;

  return {
    ok: true, rival, aiPlan, insight, aiWillCounter,
    playerHasSunTzu, rivalHasMachiavelli, rivalHasSunTzu, playerHasMachiavelli
  };
}

export function resolveRound(game, setup, playerPlan) {
  const p = game.player;
  const rival = setup.rival;

  let aiPlan = setup.aiPlan;
  if (setup.aiWillCounter) {
    aiPlan = counterPlan(playerPlan);
  }

  const totalWar = game.activeTurningPoint?.id === 'total_war';
  const damageCap = totalWar ? 20 : (game.round < 6 ? 10 : 15);

  const leftInput = {
    leaderId: p.leaderId,
    board: p.board,
    stability: p.stability,
    plan: playerPlan,
    decree: p.pending.decree,
    edictsCastThisTurn: p.edictsCastThisTurn,
    pending: p.pending
  };
  const rightInput = {
    leaderId: rival.leaderId,
    board: rival.board,
    stability: rival.stability,
    plan: aiPlan,
    decree: null,
    pending: defaultPending()
  };

  const result = simulateCombat(leftInput, rightInput, {
    record: true,
    round: game.round,
    totalWar,
    damageCap
  });

  const world = [];

  // Apply the player's campaign.
  let rivalDamage = 0;
  let playerDamage = 0;
  if (result.winner === 'left') {
    rivalDamage = result.damage;
    rival.stability = Math.max(0, rival.stability - rivalDamage);
    game.stats.damageDealt += rivalDamage;
    game.stats.battlesWon += 1;
    if (rival.stability <= 0) rival.alive = false;
  } else if (result.winner === 'right') {
    playerDamage = result.damage;
    p.stability = Math.max(0, p.stability - playerDamage);
  }

  // Renown and permanent buffs.
  const playerRenown = result.leftRenownUid
    ? awardRenownByUid(p.board, result.leftRenownUid, game, 'player')
    : null;
  if (result.rightRenownUid) {
    awardRenownByUid(rival.board, result.rightRenownUid, game, 'rival');
  }
  applyPermanentBuffs(p.board, result.permanentBuffs.left);
  applyPermanentBuffs(rival.board, result.permanentBuffs.right);

  // Post-combat figure triggers (only survivors trigger).
  const playerSurvivors = new Set(
    result.leftSurvivors.map((figure) => figure.sourceUid).filter(Boolean)
  );
  for (const figure of p.board) {
    if (!playerSurvivors.has(figure.uid)) continue;
    if (figure.cardId === 'saladin' && result.winner === 'left') {
      p.nextTurnAuthority += figure.legend ? 2 : 1;
    }
    if (figure.cardId === 'mandela') {
      p.ascendDiscount += figure.legend ? 2 : 1;
    }
  }

  // Chronicle the player's fallen figures.
  for (const figure of p.board) {
    if (!playerSurvivors.has(figure.uid)) {
      p.chronicle.push({ cardId: figure.cardId, name: figure.name, era: figure.era });
    }
  }
  if (p.chronicle.length > 5) p.chronicle = p.chronicle.slice(-5);

  if (p.stability <= 0) {
    game.over = true;
    game.result = 'defeat';
  }

  // Other campaigns happen only if the player is still alive.
  if (!game.over) {
    const others = shuffle(getAliveRivals(game).filter((ai) => ai.id !== rival.id));
    for (let i = 0; i + 1 < others.length; i += 2) {
      const a = others[i];
      const b = others[i + 1];
      const planA = pickAiPlan(a, b.board);
      const planB = pickAiPlan(b, a.board);
      const otherResult = simulateCombat(
        {
          leaderId: a.leaderId, board: a.board, stability: a.stability, plan: planA,
          decree: null, pending: defaultPending()
        },
        {
          leaderId: b.leaderId, board: b.board, stability: b.stability, plan: planB,
          decree: null, pending: defaultPending()
        },
        { round: game.round, totalWar, damageCap }
      );
      let aDamage = 0;
      let bDamage = 0;
      if (otherResult.winner === 'left') {
        bDamage = otherResult.damage;
        b.stability = Math.max(0, b.stability - bDamage);
        if (b.stability <= 0) b.alive = false;
      } else if (otherResult.winner === 'right') {
        aDamage = otherResult.damage;
        a.stability = Math.max(0, a.stability - aDamage);
        if (a.stability <= 0) a.alive = false;
      }
      if (otherResult.leftRenownUid) awardRenownByUid(a.board, otherResult.leftRenownUid, game, 'rival');
      if (otherResult.rightRenownUid) awardRenownByUid(b.board, otherResult.rightRenownUid, game, 'rival');
      applyPermanentBuffs(a.board, otherResult.permanentBuffs.left);
      applyPermanentBuffs(b.board, otherResult.permanentBuffs.right);

      let line;
      if (otherResult.winner === 'left') line = `${a.name} defeats ${b.name} — ${bDamage} damage.`;
      else if (otherResult.winner === 'right') line = `${b.name} defeats ${a.name} — ${aDamage} damage.`;
      else line = `${a.name} and ${b.name} fight to a draw.`;
      if (!b.alive) line += ` ${b.name} is eliminated.`;
      if (!a.alive) line += ` ${a.name} is eliminated.`;
      world.push(line);
    }

    if (getAliveRivals(game).length === 0) {
      game.over = true;
      game.result = 'victory';
      if (game.dynasty) game.dynasty.offers = shuffle(Object.keys(LEGACIES)).slice(0, 3);
    }
  }

  const report = {
    chapter: game.dynasty?.chapter,
    round: game.round,
    rivalName: rival.name,
    rivalLeaderId: rival.leaderId,
    playerLeaderId: p.leaderId,
    playerPlan,
    aiPlan,
    winner: result.winner,
    damage: result.damage,
    playerDamage,
    rivalDamage,
    playerRenown,
    replay: result.replay,
    log: result.log,
    world,
    playerStability: p.stability,
    rivalStability: rival.stability,
    rivalEliminated: !rival.alive,
    over: game.over,
    result: game.result,
    nextRound: game.round + 1
  };
  game.campaigns.push(report);
  if (game.dynasty && game.campaigns.length > HISTORY_LIMIT) game.campaigns.shift();
  return report;
}

export function awardRenownByUid(board, uid, game, side) {
  const figure = board.find((entry) => entry.uid === uid);
  if (!figure) return null;
  if (figure.legend) {
    figure.atk += 1;
    figure.hp += 1;
    return { name: figure.name, legend: true, becameLegend: false, renown: 0 };
  }
  figure.renown += 1;
  if (figure.renown >= 3) {
    makeLegend(figure);
    if (side === 'player') game.stats.legends += 1;
    return { name: figure.name, legend: true, becameLegend: true, renown: 0 };
  }
  return { name: figure.name, legend: false, becameLegend: false, renown: figure.renown };
}

export function makeLegend(figure) {
  const card = figureById(figure.cardId);
  const bonusAtk = figure.atk - card.atk;
  const bonusHp = figure.hp - card.hp;
  figure.legend = true;
  figure.renown = 0;
  figure.atk = card.atk * 2 + bonusAtk;
  figure.hp = card.hp * 2 + bonusHp;
}

export function applyPermanentBuffs(board, buffs) {
  for (const buff of buffs || []) {
    const figure = board.find((entry) => entry.uid === buff.uid);
    if (!figure) continue;
    figure.atk += buff.atk;
    figure.hp += buff.hp;
  }
}

export function counterPlan(plan) {
  if (plan === 'vanguard') return 'phalanx';
  if (plan === 'phalanx') return 'envelopment';
  return 'vanguard';
}

// ── AI ──────────────────────────────────────────────────────────────────────

function recruitRivalFigure(era, bonus) {
  const figure = createFigureInstance(aiPickFigure(era).id);
  figure.atk += bonus;
  figure.hp += bonus;
  return figure;
}

function createAiBoard(era, { count, bonus, champion }) {
  const board = [];
  for (let i = 0; i < count; i += 1) {
    board.push(recruitRivalFigure(era, bonus));
  }
  if (champion) {
    makeLegend(board[0]);
    board[0].atk += champion;
    board[0].hp += champion;
  }
  return board;
}

function aiPickFigure(era) {
  const current = FIGURES.filter((figure) => figure.era === era);
  const lower = FIGURES.filter((figure) => figure.era < era);
  if (current.length > 0 && (lower.length === 0 || Math.random() < 0.68)) {
    return pickRandom(current);
  }
  return pickRandom(lower.length > 0 ? lower : current);
}

export function pickAiPlan(ai, enemyBoard) {
  const ownAtk = ai.board.reduce((sum, figure) => sum + figure.atk, 0);
  const enemyHp = enemyBoard.reduce((sum, figure) => sum + figure.hp, 0);
  if (ownAtk >= enemyHp * 0.8) return 'vanguard';
  if (enemyBoard.some((figure) => figure.atk >= 5) && ai.board.length >= 3) return 'phalanx';
  const roll = Math.random();
  if (roll < 0.4) return 'vanguard';
  if (roll < 0.7) return 'phalanx';
  return 'envelopment';
}

function recruitAi(ai, game) {
  const { bonus } = rivalStrength(game.dynasty?.chapter ?? 1);
  let authority = authorityForRound(game.round) + mansaAuthority(ai.board);
  const tp = game.activeTurningPoint;
  const cost = tp?.id === 'revolution' ? 2 : 3;

  if (ai.era < 6) {
    const ascCost = Math.max(3, ERA_COSTS[ai.era] - ai.momentum - (tp?.id === 'industrial' ? 1 : 0));
    const required = Math.min(5, ai.era + 2);
    if (authority >= ascCost && ai.board.length >= required) {
      authority -= ascCost;
      ai.era += 1;
      ai.momentum = 0;
      ai.ascendedThisRound = true;
      for (const figure of ai.board) {
        if (figure.cardId === 'augustus') {
          authority += figure.legend ? 4 : 2;
        }
      }
    }
  }

  let guard = 0;
  while (authority >= cost && ai.board.length < MAX_BOARD && guard < 12) {
    guard += 1;
    authority -= cost;
    ai.board.push(recruitRivalFigure(ai.era, bonus));
    const triples = combineTriples(ai.board);
    for (const triple of triples) {
      if (ai.board.length < MAX_BOARD) {
        const targetEra = Math.min(6, triple.era + 1);
        ai.board.push(recruitRivalFigure(targetEra, bonus));
      }
    }
  }
}

function mansaAuthority(board) {
  return board
    .filter((figure) => figure.cardId === 'mansa_musa')
    .reduce((sum, figure) => sum + (figure.legend ? 2 : 1), 0);
}

// ── Shared helpers ──────────────────────────────────────────────────────────

export function combineTriples(board) {
  const triples = [];
  let changed = true;
  let guard = 0;
  while (changed && guard < 8) {
    guard += 1;
    changed = false;
    const groups = new Map();
    for (const figure of board) {
      if (figure.legend) continue;
      if (!groups.has(figure.cardId)) groups.set(figure.cardId, []);
      groups.get(figure.cardId).push(figure);
    }
    for (const [cardId, figures] of groups) {
      if (figures.length < 3) continue;
      const copies = figures.slice(0, 3);
      const card = figureById(cardId);
      const insertIndex = board.indexOf(copies[0]);
      const bonusAtk = copies.reduce((sum, figure) => sum + (figure.atk - card.atk), 0);
      const bonusHp = copies.reduce((sum, figure) => sum + (figure.hp - card.hp), 0);
      const legend = {
        ...copies[0],
        copies: 3,
        legend: true,
        renown: 0,
        atk: card.atk * 2 + bonusAtk,
        hp: card.hp * 2 + bonusHp
      };
      for (const copy of copies) {
        const index = board.indexOf(copy);
        if (index >= 0) board.splice(index, 1);
      }
      board.splice(Math.min(insertIndex, board.length), 0, legend);
      triples.push({ cardId, name: card.name, era: card.era });
      changed = true;
      break;
    }
  }
  return triples;
}

function strongestFigure(board) {
  let best = board[0];
  for (const figure of board) {
    if (figure.atk > best.atk) best = figure;
  }
  return best;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
