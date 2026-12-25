import { LEADERS, leaderById, turningPointForRound } from '../src/data/cards.js';
import { createPlayer, reserveFigureIds, startPlayerTurn, refreshCourt, buyFigure, buyEdict,
  chooseDiscover, moveFigure, sellFigure, ascend, useDecree, toggleFreeze, zhugeChoices,
  castZhugeEdict, applyPermanentBuffs, awardRenownByUid, counterPlan, pickAiPlan,
  figureCost, ascendCost, canTriple } from '../src/game/engine.js';
import { simulateCombat } from '../src/game/combat.js';
import { stock, marketFor } from './market.js';

const plans = ['vanguard', 'phalanx', 'envelopment'];
const living = room => room.seats.filter(s => s.player.stability > 0);
const has = (s, id) => s.player.board.some(c => c.cardId === id);
const pick = items => items[Math.floor(Math.random() * items.length)];

function addSeat(room, owner) {
  const free = LEADERS.filter(l => !room.seats.some(s => s.leaderId === l.id));
  room.seats.push({ owner, leaderId: pick(free).id, seq: 0, pending: [], plan: null });
}

export function createRoom(code, owner) {
  const room = { code, phase: 'lobby', round: 0, deadline: null, seats: [], battles: [] };
  addSeat(room, owner);
  return room;
}

function gameFor(room, seat) {
  return { player: seat.player, round: room.round, rivals: [], stats: seat.stats,
    pendingDiscovers: seat.pending, market: marketFor(room, seat),
    activeTurningPoint: turningPointForRound(room.round) };
}

function act(room, seat, action, value) {
  const game = gameFor(room, seat), p = game.player;
  if (seat.pending.length && action !== 'discover') return 'Choose your discovery first.';
  let result;
  switch (action) {
    case 'buy': if (!Number.isInteger(value)) return 'Invalid offer.';
      result = buyFigure(game, value); break;
    case 'refresh': result = refreshCourt(game); break;
    case 'freeze': toggleFreeze(game); return;
    case 'sell': result = sellFigure(game, value); break;
    case 'left': case 'right': result = moveFigure(game, value, action === 'left' ? -1 : 1); break;
    case 'ascend': result = ascend(game); break;
    case 'discover': result = chooseDiscover(game, value); break;
    case 'edict': result = buyEdict(game); break;
    case 'decree': result = useDecree(game); break;
    case 'zhuge': {
      const option = seat.edicts?.find(c => c.edict.id === value);
      if (!option || seat.leaderId !== 'zhuge') return 'Invalid Edict.';
      result = castZhugeEdict(game, option.edict);
      break;
    }
    case 'ready':
      if (!plans.includes(value)) return 'Choose a Battle Plan.';
      if (!p.board.length) return 'Recruit a figure first.';
      seat.plan = value;
      return;
    default: return 'Unknown order.';
  }
  if (!result.ok) return result.reason || 'Cannot move there.';
  seat.pending = game.pendingDiscovers.filter(d => d.choices.length);
}

// Bots and timed-out players spend from the same offers and budget as humans.
function autoPlay(room, s) {
  const p = s.player, game = gameFor(room, s);
  if (!s.pending.length && p.board.length >= Math.min(2 + p.era, 5) &&
      p.era < 6 && p.authority >= ascendCost(game)) act(room, s, 'ascend');
  for (let i = 0; i < 35; i++) {
    if (s.pending.length) {
      if (act(room, s, 'discover', s.pending[0].choices[0].id)) break;
      continue;
    }
    if (p.authority < figureCost(game)) break;
    const offers = p.shop.filter(Boolean).sort((a, b) =>
      (Number(canTriple(p.board, b.cardId)) - Number(canTriple(p.board, a.cardId))) || b.era - a.era);
    const best = offers[0];
    if (!best) break;
    if (p.board.length === 7 && !canTriple(p.board, best.cardId)) {
      const weak = p.board.find(c => !c.legend && c.era < best.era);
      if (!weak) break;
      act(room, s, 'sell', weak.uid);
    }
    if (act(room, s, 'buy', p.shop.indexOf(best))) break;
  }
  if (p.authority && p.board.length && !p.decreeUsed) act(room, s, 'decree');
  s.plan = pickAiPlan(p, room.seats[s.enemy]?.player.board || []);
}

function prepare(room, now) {
  room.phase = 'prepare';
  room.deadline = now + 60000;
  room.round++;
  room.battles = [];
  const seats = living(room);
  // Release all unfrozen offers before any seat draws. Rotate first pick.
  for (const s of seats) {
    s.enemy = null;
    s.plan = null;
    s.insight = null;
    const p = s.player;
    if (!p.frozen) p.shop = [];
    if (room.round > 1) p.momentum = p.ascendedThisRound ? 0 : Math.min(4, p.momentum + 1);
  }
  const offset = (room.round - 1) % seats.length;
  const order = seats.slice(offset).concat(seats.slice(0, offset));
  for (const s of order) {
    const game = gameFor(room, s);
    startPlayerTurn(game);
    if (s.leaderId === 'zhuge') s.edicts = zhugeChoices(game);
  }
  // Round robin for four, rotating bye for three, head to head for two.
  const pairs = seats.length === 4
    ? [[[0,1],[2,3]], [[0,2],[1,3]], [[0,3],[1,2]]][(room.round - 1) % 3]
    : [[0,1]];
  const sides = seats.length === 3 ? order : seats;
  for (const [a,b] of pairs) {
    sides[a].enemy = room.seats.indexOf(sides[b]);
    sides[b].enemy = room.seats.indexOf(sides[a]);
  }
  for (const s of order) if (!s.owner) autoPlay(room, s);
}

function reward(s, side, result) {
  const p = s.player;
  if (result.winner !== 'draw' && result.winner !== side)
    p.stability = Math.max(0, p.stability - result.damage);
  const uid = result[side + 'RenownUid'];
  if (uid) awardRenownByUid(p.board, uid, s, 'player');
  applyPermanentBuffs(p.board, result.permanentBuffs[side]);
  const survivors = new Set(result[side + 'Survivors'].map(f => f.sourceUid));
  for (const f of p.board) {
    if (!survivors.has(f.uid)) p.chronicle.push({ cardId: f.cardId, name: f.name, era: f.era });
    else if (f.cardId === 'saladin' && result.winner === side) p.nextTurnAuthority += f.legend ? 2 : 1;
    else if (f.cardId === 'mandela') p.ascendDiscount += f.legend ? 2 : 1;
  }
  p.chronicle = p.chronicle.slice(-5);
}

function fight(room, now) {
  const totalWar = turningPointForRound(room.round)?.id === 'total_war';
  const input = s => ({ ...s.player, plan: s.plan, decree: s.player.pending.decree });
  for (const s of living(room)) {
    const i = room.seats.indexOf(s);
    if (s.enemy == null || s.enemy < i) continue;
    const rival = room.seats[s.enemy];
    const [a,b] = Math.random() < .5 ? [s,rival] : [rival,s];
    const result = simulateCombat(input(a), input(b), {
      record: true, round: room.round, totalWar, damageCap: totalWar ? 20 : room.round < 6 ? 10 : 15
    });
    reward(a, 'left', result);
    reward(b, 'right', result);
    room.battles.push({ round: room.round, playerLeaderId: a.leaderId, rivalLeaderId: b.leaderId,
      playerPlan: a.plan, aiPlan: b.plan, winner: result.winner, damage: result.damage, replay: result.replay });
  }
  room.phase = living(room).length <= 1 ? 'finished' : 'battle';
  room.deadline = room.phase === 'finished' ? null : now + 16000;
}

function lock(room, now) {
  const seats = living(room);
  for (const s of seats) if (!s.plan) autoPlay(room, s);
  for (const s of seats) {
    const enemy = room.seats[s.enemy];
    if (!enemy || !has(s, 'sun_tzu') || has(enemy, 'machiavelli')) continue;
    if (s.owner) s.insight = enemy.plan;
  }
  if (seats.some(s => s.insight)) {
    room.phase = 'insight';
    room.deadline = now + 8000;
  } else finishInsight(room, now);
}

function finishInsight(room, now) {
  for (const s of living(room)) {
    const enemy = room.seats[s.enemy];
    if (!s.owner && enemy && has(s, 'sun_tzu') && !has(enemy, 'machiavelli') && !has(enemy, 'sun_tzu'))
      s.plan = counterPlan(enemy.plan);
  }
  fight(room, now);
}

// A timer transition is committed separately from any late command.
export function updateRoom(room, owner, cmd, now) {
  let seat = room.seats.find(s => s.owner === owner);
  if (!seat) {
    if (cmd.action !== 'join' || room.phase !== 'lobby' || room.seats.length >= 4)
      return { denied: true };
    addSeat(room, owner);
    return { changed: true };
  }
  for (const s of room.seats) if (s.player) reserveFigureIds(gameFor(room, s));
  if (room.deadline && now >= room.deadline) {
    if (room.phase === 'prepare') lock(room, now);
    else if (room.phase === 'insight') finishInsight(room, now);
    else prepare(room, now);
    return { changed: true };
  }
  const { action, value } = cmd;
  if (action === 'join' || action === 'poll') return {};
  if (cmd.seq !== seat.seq || cmd.round !== room.round || cmd.phase !== room.phase)
    return { error: 'The table changed. Check your current orders.' };
  if (room.phase === 'lobby') {
    if (action === 'leader' && LEADERS.some(l => l.id === value) && !room.seats.some(s => s.leaderId === value))
      seat.leaderId = value;
    else if (action === 'start' && room.seats[0] === seat) {
      while (room.seats.length < 4) addSeat(room, null);
      for (const s of room.seats) {
        s.player = createPlayer(s.leaderId);
        s.stats = { legends: 0 };
      }
      prepare(room, now);
    } else if (action === 'leave') {
      room.seats.splice(room.seats.indexOf(seat), 1);
      return { changed: true, left: true };
    } else return { error: 'That leader or action is unavailable.' };
  } else if (room.phase === 'prepare' && seat.player.stability && !seat.plan) {
    const error = act(room, seat, action, value);
    if (error) return { error };
    if (living(room).every(s => s.plan)) lock(room, now);
  } else if (room.phase === 'insight' && seat.insight && seat.player.stability &&
      action === 'counter' && plans.includes(value)) {
    seat.plan = value;
    seat.insight = null;
    if (living(room).every(s => !s.insight)) finishInsight(room, now);
  } else return { error: 'Orders are locked.' };
  seat.seq++;
  return { changed: true };
}

// Explicit public projection. Never send account IDs, rival shops or unrevealed plans.
export function view(room, owner, now) {
  const me = room.seats.find(s => s.owner === owner);
  const roster = room.seats.map((s,i) => ({
    id: i, leaderId: s.leaderId, name: leaderById(s.leaderId).name, title: leaderById(s.leaderId).title,
    bot: !s.owner, ready: !!s.plan, stability: s.player?.stability, era: s.player?.era,
    board: s.player?.board, alive: !s.player || s.player.stability > 0
  }));
  const index = room.seats.indexOf(me);
  const data = { code: room.code, phase: room.phase, round: room.round, deadline: room.deadline,
    now, roster, index, seq: me.seq, battles: room.battles };
  if (me.player) {
    data.left = stock(room);
    data.insight = room.phase === 'insight' ? me.insight : null;
    data.edicts = me.edicts;
    data.run = { round: room.round, player: me.player, pendingDiscovers: me.pending,
      rivalId: me.enemy, campaigns: [], rivals: roster.filter(r => r.id !== index),
      activeTurningPoint: turningPointForRound(room.round) };
  }
  return data;
}
