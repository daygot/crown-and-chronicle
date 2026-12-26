import { leaderById, ERA_NAMES } from '../data/cards.js';
import { getUpcomingTurningPoint, getRival, refreshCost, ascendCost } from '../game/engine.js';
import { COLORS, FONT_DISPLAY, cssColor, text, icon } from './widgets.js';
import { shine } from './effects.js';

function label(scene, x, y, value, size, color, display = false) {
  return text(scene, scene.root, x, y, value, {
    fontFamily: display ? FONT_DISPLAY : undefined,
    fontSize: `${size}px`, fontStyle: '700', color: cssColor(color),
    origin: 0.5, strokeThickness: 3
  });
}

export function drawStatus(scene) {
  const { run, root, uiW: w, coarse } = scene;
  const p = run.player;
  const leader = leaderById(p.leaderId);
  const compact = w < 680;
  const y = 32;
  const name = ['lincoln', 'netanyahu'].includes(leader.id) ? leader.name.split(' ').at(-1) : leader.name.split(' ')[0];
  const trim=scene.add.graphics();
  root.add(trim);
  trim.lineStyle(1,COLORS.gold,.45).lineBetween(6,57,w-6,57);
  trim.lineStyle(1,COLORS.goldLight,.85).strokeRect(9,y-21,42,42);
  trim.lineStyle(1,COLORS.goldDark,.55).strokeRect(7,y-23,46,46);
  root.add(scene.add.image(30, y, `portrait-${p.leaderId}`).setDisplaySize(38,38));
  const title = label(scene, 60, y, compact ? name : leader.name, compact ? 14 : 18, COLORS.ink, true);
  title.setOrigin(0, 0.5).setScale(Math.min(1, (compact ? 84 : 178)/title.width));
  scene.infoTarget(compact ? 72 : 117, y, compact ? 134 : 224, 46, {
    title: leader.name, meta: leader.title, body: leader.legacy, note: `Decree: ${leader.decree}` + (run.dynasty ? '\nOpen Dynasty & Save  [T]' : '')
  }, run.dynasty ? () => scene.openDynasty() : null);

  const step = compact ? 52 : 68;
  const resources = [
    ['heart', 0xff9286, p.stability, 'Stability', 'Lose all Stability and your reign ends.'],
    ['coins', COLORS.goldLight, p.authority, 'Authority', 'Spend it this round to recruit, refresh or ascend.'],
    ['crown', 0xc0b0ff, p.era, `Era ${p.era} · ${ERA_NAMES[p.era]}`, 'Ascend to unlock stronger recruits.']
  ];
  resources.forEach(([symbol, color, value, title, body], i) => {
    const x = w - 49 - (2.5 - i)*step;
    icon(scene, root, x-11, y, symbol, compact ? 16 : 19, color);
    label(scene, x+9, y, String(value), compact ? 15 : 17, COLORS.ink);
    scene.infoTarget(x, y, step, 42, { title, body });
  });
  icon(scene, root, w-23, y, 'circle-help', 20, COLORS.muted);
  scene.infoTarget(w-23, y, 42, 42, { title: 'How to play', note: coarse ? '' : 'H  ·  Help and controls' }, () => scene.openHelp());

  const active = run.activeTurningPoint;
  const event = active || getUpcomingTurningPoint(run);
  const rx = compact ? w/2 : w/2 - 12, ry = compact ? 75 : y;
  const round = `Round ${run.round}`;
  if (run.dynasty) {
    label(scene, rx, ry - 10, scene.saveFailed ? 'UNSAVED' : `CHAPTER ${run.dynasty.chapter}`,
      10, scene.saveFailed ? COLORS.red : COLORS.gold, false);
  }
  label(scene, rx, run.dynasty ? ry + 7 : ry, round, compact ? 17 : 21, COLORS.goldLight, true);
  if (event) {
    icon(scene, root, rx+60, ry, active ? 'flame' : 'clock', 15, active ? 0xff9657 : COLORS.muted);
  }
  scene.infoTarget(rx+12, ry, 126, 40, event ? {
    title: event.name, meta: `${active ? 'Active' : 'Upcoming'} · Rounds ${event.rounds.join('–')}`, body: event.text
  } : { title: round, body: 'No further Turning Points.' });
  if (run.campaigns.length) {
    icon(scene, root, rx-73, ry, 'book-open', 21, COLORS.goldLight);
    scene.infoTarget(rx-73, ry, 42, 40, {
      title: coarse ? 'Chronicle' : 'Chronicle  [C]',
      body: 'Review battle plans and replay past campaigns.'
    }, () => scene.openChronicle());
  }

  // One line of portraits doubles as the opponent selector. Only the next
  // opponent gets a name and crossed swords; the others expand on inspection.
  const rival = getRival(run);
  if (!rival) return;
  const row = compact ? 118 : 99;
  const cx = w/2;
  const spacing = compact ? 128 : 172;
  const other = run.rivals.filter(r => r !== rival);
  run.rivals.forEach((r, i) => {
    const next = r === rival;
    const x = next ? cx : cx + (other.indexOf(r) ? spacing : -spacing);
    if (next) {
      const name = label(scene, x+10, row, `${r.name}  ·  ${r.stability}`, compact ? 15 : 19, COLORS.ink, true);
      name.setScale(Math.min(1, (spacing*2-112)/name.width));
      icon(scene, root, x-name.displayWidth/2-9, row, 'swords', 19, COLORS.goldLight);
    } else {
      const img = scene.add.image(x-11, row, `portrait-${r.leaderId}`).setDisplaySize(30,30);
      root.add(img.setAlpha(r.alive ? 0.92 : 0.36));
      if (r.alive) label(scene, x+17, row, String(r.stability), 12, 0xffb1a0);
      else icon(scene, root, x+17, row, 'skull', 14, COLORS.faint);
    }
    scene.infoTarget(x, row, next ? spacing*2-82 : 66, 42, {
      title: r.name, meta: r.alive ? `${r.stability} Stability · Era ${r.era}` : 'Fallen',
      body: next ? 'Your next opponent' : `${r.board.length} figures`,
      note: `Inspect court${coarse ? '' : `  [${'JKL'[i]}]`}`
    }, () => scene.openRival(r.id));
  });
}

export function drawActions(scene) {
  const { run, root, uiW: w } = scene;
  const p = run.player;
  const refresh = refreshCost(run);
  const ascend = ascendCost(run);
  const empty = !p.board.length;
  const decree = p.decreeUsed ? 'Already used this round' : empty && p.leaderId !== 'zhuge' ? 'Recruit a figure first' : '';
  const buttons = [
    { symbol: 'rotate-ccw', title: 'Refresh', key: 'R', cost: refresh,
      body: 'Replace all remaining recruits.', action: () => scene.doRefresh() },
    { symbol: 'snowflake', title: p.frozen ? 'Unfreeze' : 'Freeze', key: 'F',
      body: p.frozen ? 'Allow new offers next round.' : 'Keep these offers for next round.', action: () => scene.doFreeze() },
    { symbol: 'scroll-text', title: 'Decree', key: 'D', cost: 1, reason: decree,
      body: leaderById(p.leaderId).decree, action: () => scene.doDecree() },
    { symbol: 'crown', title: 'Ascend', key: 'A', cost: ascend, reason: ascend == null ? 'Maximum Era' : '',
      body: ascend == null ? '' : `Enter ${ERA_NAMES[p.era+1]} and refresh your offers.`, action: () => scene.doAscend() },
    { symbol: 'swords', title: 'Battle', key: 'Space', reason: empty ? 'Recruit a figure first' : '',
      body: 'Choose a battle plan to end your turn.', action: () => scene.doToBattle() }
  ];
  const step = Math.min(78, (w - 36)/buttons.length);
  buttons.forEach(({symbol, title, key, body, cost, reason, action}, i) => {
    const x = w/2 + (i-2)*step, y = 611;
    const battle = symbol === 'swords';
    const frozen = symbol === 'snowflake' && p.frozen;
    const blocked = reason || (cost > p.authority ? 'Not enough Authority' : '');
    const color = blocked ? COLORS.faint : frozen ? 0x94efff : battle ? COLORS.goldLight : COLORS.ink;
    const radius = battle ? 28 : 23;
    if (!blocked && (battle || frozen)) shine(scene, root, x, y, 108, 93, frozen ? 0x76cdff : COLORS.gold, 0.36);
    const disc = scene.add.circle(x, y, radius, blocked ? COLORS.panelDark : battle ? 0x704220 : frozen ? 0x154261 : COLORS.panelLight);
    disc.setStrokeStyle(battle ? 2 : 1, blocked ? 0x484861 : battle ? COLORS.gold : frozen ? color : 0x817494);
    root.add(disc);
    icon(scene, root, x, y, symbol, battle ? 26 : 20, color);
    const band=scene.add.graphics();
    root.add(band);
    band.lineStyle(1,battle?COLORS.goldLight:COLORS.gold,blocked?.15:.6).strokeCircle(x,y,radius+3);
    if (battle && !blocked) {
      for (const d of [-1,1]) band.fillStyle(COLORS.goldLight).fillTriangle(x+d*30,y-5,x+d*35,y,x+d*30,y+5);
    }
    if (scene.lesson?.symbol === symbol) {
      band.lineStyle(3, COLORS.goldLight).strokeCircle(x, y, radius+6);
      band.fillStyle(COLORS.goldLight).fillTriangle(x-7, y-radius-19, x+7, y-radius-19, x, y-radius-10);
    }
    const meta = cost == null ? '' : cost ? `${cost} Authority` : 'Free';
    scene.infoTarget(x, y, step - 3, 58, {
      title: scene.coarse ? title : `${title}  [${key}]`, meta, body, note: blocked, noteColor: 0xffaa99
    }, blocked ? null : action);
  });
}
