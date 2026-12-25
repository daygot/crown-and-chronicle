// Modal dialogs for the game scene: Battle Plans, discoveries, reports, and info.

import { CALLINGS, leaderById } from '../data/cards.js';
import { fieldKey } from '../sprites/landscape.js';
import { FIELDS } from '../sprites/palette.js';
import { LEGACIES, heirs, rivalStrength } from '../game/dynasty.js';
import { cloud, syncMessage } from '../game/save.js';
import { shine } from './effects.js';
import {
  panel, text, icon, button, drawCard, COLORS, FONT_DISPLAY, cssColor
} from './widgets.js';

export function renderModal(scene, root, modal, uiW, designH) {
  const { width, height } = scene.scale.gameSize;
  const overlay = scene.add.rectangle(uiW / 2, designH / 2, width / scene.uiScale + 4, height / scene.uiScale + 4, 0x050619, 0.76);
  overlay.setInteractive();
  root.add(overlay);

  if (modal.type === 'succession') return renderSuccession(scene, root, modal, uiW, designH);
  if (modal.type === 'dynasty') return renderDynasty(scene, root, uiW, designH);
  if (modal.type === 'battlePlan') return renderBattlePlan(scene, root, modal, uiW, designH);
  if (modal.type === 'discover') return renderDiscover(scene, root, modal, uiW, designH);
  if (modal.type === 'zhuge') return renderZhuge(scene, root, modal, uiW, designH);
  if (modal.type === 'report' || modal.type === 'chronicle') return renderReport(scene, root, modal, uiW, designH);
  if (modal.type === 'gameOver') return renderGameOver(scene, root, modal, uiW, designH);
  if (modal.type === 'rival') return renderRival(scene, root, modal, uiW, designH);
  if (modal.type === 'help') return renderHelp(scene, root, modal, uiW, designH);
}

function frame(scene, root, uiW, designH, mh, maxW = 480, stroke = COLORS.goldDark) {
  const mw = Math.min(uiW - 24, maxW);
  const mx = (uiW - mw) / 2;
  const my = (designH - mh) / 2;
  panel(scene, root, mx, my, mw, mh, {
    fill: COLORS.panelLight,
    stroke,
    strokeWidth: 1,
    radius: 14,
    shadow: true,
    shadowAlpha: 0.45
  });
  const line = scene.add.graphics();
  line.lineStyle(1, COLORS.goldDark, 0.7);
  line.strokeRect(mx + 5, my + 5, mw - 10, mh - 10);
  for (const x of [mx, mx + mw]) for (const y of [my, my + mh]) {
    line.fillStyle(COLORS.gold, 1);
    line.fillTriangle(x,y,x + (x === mx ? 17 : -17),y,x,y + (y === my ? 17 : -17));
  }
  root.add(line);
  return { mx, my, mw, mh };
}

function closeButton(scene, root, x, y) {
  button(scene, root, {
    x, y, w: 34, h: 34, iconName: 'x', iconColor: COLORS.muted,
    fill: COLORS.panelDark, stroke: COLORS.faint,
    onClick: () => scene.closeModal()
  });
}

function rowHit(scene, root, x, y, w, h, onClick) {
  const hit = scene.add.rectangle(x, y, w, h, COLORS.goldLight, 0.001);
  hit.setInteractive({ useHandCursor: true });
  hit.on('pointerover', () => hit.setAlpha(0.105));
  hit.on('pointerout', () => hit.setAlpha(0.001));
  hit.on('pointerdown', onClick);
  root.add(hit);
  return hit;
}

function planName(plan) {
  if (plan === 'vanguard') return 'Vanguard';
  if (plan === 'phalanx') return 'Phalanx';
  return 'Envelopment';
}

function vanguardBonus(game) {
  let bonus = 2;
  if (game.player.leaderId === 'napoleon') bonus = Math.max(bonus, 3);
  for (const figure of game.player.board) {
    if (figure.cardId === 'charlemagne') bonus = Math.max(bonus, figure.legend ? 8 : 4);
  }
  return bonus;
}

function renderBattlePlan(scene, root, modal, uiW, designH) {
  const setup = modal.setup;
  const rival = setup.rival;
  const mh = 512;
  const { mx, my, mw } = frame(scene, root, uiW, designH, mh, 500);
  fieldBanner(scene, root, mx, my, mw, scene.field);
  text(scene,root,mx+mw/2,my+33,`ROUND ${scene.run.round}   /   ${FIELDS[scene.field].name.toUpperCase()}`,{
    fontSize:'11px',fontStyle:'700',letterSpacing:1,origin:0.5,color:'#fff2d4',strokeThickness:3
  });
  text(scene,root,mx+mw/2,my+60,'Choose a Battle Plan',{
    fontFamily:FONT_DISPLAY,fontSize:'23px',fontStyle:'700',origin:0.5,strokeThickness:4
  });
  text(scene,root,mx+mw/2,my+91,`${rival.name}   ·   ${rival.stability} Stability`,{
    fontSize:'12px',origin:0.5,strokeThickness:3
  });
  const miniW = 32;
  const miniH = 44;
  const gap = 3;
  const n = rival.board.length;
  const total = n * miniW + Math.max(0, n - 1) * gap;
  let cardX = mx + (mw - total) / 2 + miniW / 2;
  for (const figure of rival.board) {
    drawCard(scene, root, {
      cx: cardX, cy: my + 148, w: miniW, h: miniH, figure, mini: true
    });
    cardX += miniW + gap;
  }

  let insight = 'Plans are revealed together. Choose carefully.';
  if (setup.insight) insight = `Sun Tzu's insight: the rival plans ${planName(setup.insight)}.`;
  else if (setup.playerHasSunTzu && setup.rivalHasMachiavelli) insight = 'Machiavelli hides the rival’s Battle Plan.';
  else if (setup.aiWillCounter) insight = 'The rival has Sun Tzu and will adapt after you choose.';
  else if (setup.rivalHasSunTzu && setup.playerHasMachiavelli) insight = 'Machiavelli hides your plan; the rival’s Sun Tzu cannot read it.';

  panel(scene, root, mx + 16, my + 180, mw - 32, 35, {
    fill: COLORS.panelDark, stroke: 0x33445f, radius: 8
  });
  text(scene, root, mx + mw/2, my + 197, insight, {
    fontSize: '10.5px', color: cssColor(setup.insight ? COLORS.goldLight : COLORS.muted),
    origin:0.5, align:'center', wordWrap: mw - 48
  });

  const plans = [
    {
      id: 'vanguard', name: 'Vanguard', icon: 'swords', color: 0xc94b4b, light: 0xff9a8a,
      desc: `Your leftmost figure gains +${vanguardBonus(scene.run)} Attack.`
    },
    {
      id: 'phalanx', name: 'Phalanx', icon: 'shield', color: 0x4f9a8f, light: 0x8ed6c8,
      desc: 'Your rightmost figure gains Taunt and +3 Health. All your figures gain +1 Health.'
    },
    {
      id: 'envelopment', name: 'Envelopment', icon: 'target', color: 0x6d72c9, light: 0xa9adff,
      desc: 'Your first attack targets the lowest-Health enemy (ties: leftmost), ignoring Taunt.'
    }
  ];

  let y = my + 232;
  plans.forEach((plan, index) => {
    const rowX = mx + 16;
    const rowW = mw - 32;
    panel(scene, root, rowX, y, rowW, 66, {
      fill: COLORS.panelDark, stroke: plan.color, radius: 10
    });
    shine(scene,root,rowX+24,y+33,65,65,plan.color,0.55);
    icon(scene, root, rowX + 24, y + 33, plan.icon, 24, plan.light);
    text(scene, root, rowX + 46, y + 6, plan.name, {
      fontFamily: FONT_DISPLAY, fontSize: '15px', fontStyle: '700', color: cssColor(plan.light)
    });
    text(scene, root, rowX + 46, y + 26, plan.desc, {
      fontSize: '10.5px', color: cssColor(COLORS.ink),
      wordWrap: rowW - 70, lineSpacing: -1
    });
    const badge = scene.add.circle(rowX + rowW - 18, y + 18, 10, 0x0d1420, 1);
    badge.setStrokeStyle(1, plan.color, 1);
    root.add(badge);
    text(scene, root, rowX + rowW - 18, y + 18, `${index + 1}`, {
      fontSize: '10px', fontStyle: '700', color: cssColor(COLORS.ink), origin: 0.5
    });
    rowHit(scene, root, rowX + rowW / 2, y + 33, rowW, 66, () => scene.choosePlan(plan.id));
    y += 72;
  });

  text(scene, root, mx + mw / 2, my + mh - 30, scene.coarse ? 'Tap a plan to march' : 'Click a plan or press 1, 2 or 3', {
    fontSize: '11px', color: cssColor(COLORS.muted), origin: 0.5
  });
}

function renderDiscover(scene, root, modal, uiW, designH) {
  const pending = scene.run.pendingDiscovers[0];
  if (!pending) return;
  const mh = 380;
  const { mx, my, mw } = frame(scene, root, uiW, designH, mh, 500);

  text(scene, root, mx + 20, my + 16, 'LEGACY DISCOVERED', {
    fontFamily: FONT_DISPLAY, fontSize: '17px', fontStyle: '700', color: cssColor(COLORS.goldLight)
  });
  text(scene, root, mx + 20, my + 40, `Three copies of ${pending.source} became a Legend. Choose a figure for your Court.`, {
    fontSize: '9px', color: cssColor(COLORS.muted), wordWrap: mw - 40
  });

  let y = my + 68;
  pending.choices.forEach((choice, index) => {
    const rowX = mx + 16;
    const rowW = mw - 32;
    const primary = CALLINGS[choice.callings[0]] || CALLINGS.sage;
    panel(scene, root, rowX, y, rowW, 82, {
      fill: COLORS.panelDark, stroke: primary.color, radius: 10
    });
    if (scene.textures.exists(`portrait-${choice.id}`)) {
      const img = scene.add.image(rowX + 32, y + 41, `portrait-${choice.id}`).setDisplaySize(52, 52);
      root.add(img);
    }
    text(scene, root, rowX + 66, y + 8, choice.name, {
      fontSize: '11px', fontStyle: '700', color: cssColor(COLORS.ink)
    });
    text(scene, root, rowX + 66, y + 24, `Era ${choice.era} · ${choice.atk}/${choice.hp} · ${choice.callings.map((c) => CALLINGS[c]?.name).join(' / ')}`, {
      fontSize: '8px', color: cssColor(primary.light)
    });
    text(scene, root, rowX + 66, y + 38, choice.text, {
      fontSize: '8px', color: cssColor(COLORS.muted), wordWrap: rowW - 78, lineSpacing: -1
    });
    const badge = scene.add.circle(rowX + rowW - 18, y + 18, 10, 0x0d1420, 1);
    badge.setStrokeStyle(1, COLORS.gold, 1);
    root.add(badge);
    text(scene, root, rowX + rowW - 18, y + 18, `${index + 1}`, {
      fontSize: '10px', fontStyle: '700', color: cssColor(COLORS.goldLight), origin: 0.5
    });
    rowHit(scene, root, rowX + rowW / 2, y + 41, rowW, 82, () => scene.chooseDiscoverCard(choice.id));
    y += 88;
  });

  text(scene, root, mx + mw / 2, my + mh - 18, 'Press 1, 2, or 3 — or tap a figure', {
    fontSize: '8px', color: cssColor(COLORS.muted), origin: 0.5
  });
}

function renderZhuge(scene, root, modal, uiW, designH) {
  const mh = 380;
  const { mx, my, mw } = frame(scene, root, uiW, designH, mh, 500);
  closeButton(scene, root, mx + mw - 26, my + 24);

  text(scene, root, mx + 20, my + 16, 'ZHUGE LIANG’S DECREE', {
    fontFamily: FONT_DISPLAY, fontSize: '16px', fontStyle: '700', color: cssColor(COLORS.goldLight)
  });
  text(scene, root, mx + 20, my + 40, 'Decree costs 1 Authority. Choose one Edict to cast; its reduced cost is shown.', {
    fontSize: '8.5px', color: cssColor(COLORS.muted), wordWrap: mw - 40
  });

  const p = scene.run.player;
  let y = my + 68;
  modal.choices.forEach((choice, index) => {
    const rowX = mx + 16;
    const rowW = mw - 32;
    const affordable = p.authority >= 1 + choice.cost;
    const enabled = choice.legal && affordable;
    panel(scene, root, rowX, y, rowW, 82, {
      fill: enabled ? COLORS.panelDark : 0x0d131e,
      stroke: enabled ? 0x6d72c9 : 0x2b3446, radius: 10
    });
    icon(scene, root, rowX + 26, y + 41, 'scroll-text', 22, enabled ? COLORS.purple : COLORS.faint);
    text(scene, root, rowX + 48, y + 8, choice.edict.name, {
      fontSize: '11px', fontStyle: '700', color: cssColor(enabled ? COLORS.ink : COLORS.faint)
    });
    const costText = `${choice.cost} Authority`;
    text(scene, root, rowX + rowW - 34, y + 10, costText, {
      fontSize: '8px', fontStyle: '700', color: cssColor(enabled ? COLORS.goldLight : COLORS.faint),
      origin: { x: 1, y: 0 }
    });
    text(scene, root, rowX + 48, y + 26, choice.edict.text, {
      fontSize: '8px', color: cssColor(enabled ? COLORS.muted : COLORS.faint),
      wordWrap: rowW - 64, lineSpacing: -1
    });
    if (!enabled) {
      text(scene, root, rowX + 48, y + 62, !choice.legal ? 'No legal target right now.' : 'Not enough Authority.', {
        fontSize: '7.5px', color: cssColor(COLORS.red)
      });
    }
    const badge = scene.add.circle(rowX + rowW - 18, y + 18, 10, 0x0d1420, 1);
    badge.setStrokeStyle(1, enabled ? COLORS.gold : COLORS.faint, 1);
    root.add(badge);
    text(scene, root, rowX + rowW - 18, y + 18, `${index + 1}`, {
      fontSize: '10px', fontStyle: '700', color: cssColor(enabled ? COLORS.goldLight : COLORS.faint), origin: 0.5
    });
    if (enabled) {
      rowHit(scene, root, rowX + rowW / 2, y + 41, rowW, 82, () => scene.chooseZhuge(choice));
    }
    y += 88;
  });

  text(scene, root, mx + mw / 2, my + mh - 18, 'Press 1, 2, or 3 — Esc cancels', {
    fontSize: '8px', color: cssColor(COLORS.muted), origin: 0.5
  });
}

function fieldBanner(scene, root, mx, my, mw, field) {
  const panorama = scene.add.image(mx + mw/2, my + 112, fieldKey(scene, field));
  panorama.setDisplaySize(mw - 16, 208).setCrop(0, 0, panorama.width, panorama.height * 0.54);
  root.add(panorama);
  root.add(scene.add.rectangle(mx + mw/2, my + 64, mw - 16, 112, 0x090b1e, 0.39));
}

function renderReport(scene, root, modal, uiW, designH) {
  const archive = modal.type === 'chronicle';
  const campaigns = scene.run.campaigns;
  const report = archive ? campaigns[modal.index] : modal.report;
  const { mx, my, mw } = frame(scene, root, uiW, designH, 574, 520);
  const cx = mx + mw / 2;
  const field = (report.round - 1) % FIELDS.length;
  const won = report.winner === 'left';
  const lost = report.winner === 'right';
  const resultColor = won ? COLORS.goldLight : lost ? 0xff998a : COLORS.ink;
  const damage = won ? `${report.rivalDamage} damage dealt` : lost ? `${report.playerDamage} damage taken` : 'No damage';
  fieldBanner(scene, root, mx, my, mw, field);
  if (archive) closeButton(scene, root, mx + mw - 30, my + 30);
  const round = report.chapter ? `CH. ${report.chapter} · R. ${report.round}` : `ROUND ${report.round}`;
  const bannerLabel = text(scene, root, cx, my + 30, `${round}   /   ${FIELDS[field].name.toUpperCase()}`, {
    fontSize: '10px', fontStyle: '700', letterSpacing: 1, origin: 0.5, strokeThickness: 3
  });
  bannerLabel.setScale(Math.min(1, (mw - 106) / bannerLabel.width));
  text(scene, root, cx, my + 63, won ? 'Victory' : lost ? 'Defeat' : 'Draw', {
    fontFamily: FONT_DISPLAY, fontSize: '32px', fontStyle: '700', color: cssColor(resultColor), origin: 0.5, strokeThickness: 4
  });
  text(scene, root, cx, my + 97, damage + (report.rivalEliminated ? '  ·  Rival eliminated' : ''), {
    fontSize: '12px', origin: 0.5, strokeThickness: 3
  });

  const leaders = [
    [report.playerLeaderId, 'You', report.playerPlan, report.playerStability, 0x79dfff],
    [report.rivalLeaderId, report.rivalName, report.aiPlan, report.rivalStability, 0xff998a]
  ];
  const cardW = (mw - 40) / 2;
  leaders.forEach(([id, name, plan, stability, color], i) => {
    const x = mx + 16 + i * (cardW + 8);
    panel(scene, root, x, my + 131, cardW, 72, { fill: COLORS.panelDark, stroke: color, strokeAlpha: 0.5 });
    root.add(scene.add.image(x + 24, my + 167, `portrait-${id}`).setDisplaySize(32, 32));
    const title = text(scene, root, x + 46, my + 147, name, {
      fontSize: '11px', fontStyle: '700', color: cssColor(color), origin: { x: 0, y: 0.5 }
    });
    title.setScale(Math.min(1, (cardW - 51) / title.width));
    text(scene, root, x + 46, my + 158, planName(plan), {
      fontFamily: FONT_DISPLAY, fontSize: '14px', fontStyle: '700'
    });
    text(scene, root, x + 46, my + 181, `${stability} Stability`, {
      fontSize: '11px', color: cssColor(COLORS.muted)
    });
  });

  let renownLine = 'No survivor gained Renown.';
  if (report.playerRenown) {
    const r = report.playerRenown;
    if (r.becameLegend) renownLine = `${r.name} becomes a Legend!`;
    else if (r.legend) renownLine = `${r.name} grows +1/+1.`;
    else renownLine = `${r.name} gains Renown (${r.renown}/3).`;
  }
  text(scene, root, cx, my + 222, renownLine, {
    fontSize: '11px', color: cssColor(COLORS.goldLight), origin: 0.5
  });

  const heading = { fontSize: '9px', fontStyle: '700', letterSpacing: 1, color: cssColor(COLORS.gold) };
  const body = { fontSize: '11px', color: cssColor(COLORS.muted), wordWrap: mw - 52, lineSpacing: 1 };
  text(scene, root, mx + 18, my + 244, 'CAMPAIGN LOG', heading);
  panel(scene, root, mx + 16, my + 260, mw - 32, 146, { fill: COLORS.panelDark });
  const logLines = report.log.slice(-8);
  const logText = (report.log.length > 8 ? '…\n' : '') + (logLines.join('\n') || 'The campaign was decided before blows were exchanged.');
  const log = text(scene, root, mx + 26, my + 268, logText, body);
  if (log.height > 130) log.setScale(130 / log.height);

  text(scene, root, mx + 18, my + 418, 'ELSEWHERE', heading);
  text(scene, root, mx + 18, my + 435, report.world.join('\n') || 'No other campaigns this round.', body);

  const y = my + 510;
  button(scene, root, {
    x: archive ? cx : cx - 70, y, w: 126, h: 44, iconName: 'play', label: 'Replay',
    onClick: () => scene.replayCampaign()
  });
  if (archive) {
    for (const delta of [-1, 1]) {
      button(scene, root, {
        x: cx + delta * 112, y, w: 54, h: 44, iconName: delta < 0 ? 'chevron-left' : 'chevron-right',
        disabled: !campaigns[modal.index + delta], onClick: () => scene.turnPage(delta)
      });
    }
  } else {
    button(scene, root, {
      x: cx + 70, y, w: 126, h: 44, iconName: report.over ? 'trophy' : 'arrow-right',
      label: report.over && !(report.chapter && report.result === 'victory') ? 'Results' : 'Continue', fill: 0x3a2f18, stroke: COLORS.gold,
      textColor: COLORS.goldLight, onClick: () => scene.reportContinue()
    });
  }
  const page = `Chronicle   ·   ${modal.index + 1} / ${campaigns.length}`;
  const hint = archive ? page + (scene.coarse ? '' : '    ·    ← → browse    P replay    Esc close') : 'P replay    ·    Enter continue';
  if (archive || !scene.coarse) text(scene, root, cx, my + 548, hint, {
    fontSize: '10px', color: cssColor(COLORS.muted), origin: 0.5
  });
}

function renderSuccession(scene, root, modal, uiW, designH) {
  const game = scene.run;
  const d = game.dynasty;
  const { mx, my, mw } = frame(scene, root, uiW, designH, 602, 474);
  const cx = uiW / 2;
  const center = (y, value, size, color = COLORS.ink, display = false) =>
    text(scene, root, cx, my + y, value, {
      origin: 0.5, fontSize: `${size}px`, color: cssColor(color), align: 'center',
      fontFamily: display ? FONT_DISPLAY : undefined, fontStyle: display ? '700' : 'normal',
      wordWrap: mw - 38, strokeThickness: y <= 120 ? 3 : 0
    });
  fieldBanner(scene, root, mx, my, mw, scene.field);
  center(31, `CHAPTER ${d.chapter}   ·   VICTORY`, 11, COLORS.goldLight);
  center(63, 'Your dynasty endures', 24, COLORS.ink, true);
  const total = d.completedRounds + game.round;
  center(95, `Rounds  ${total}     ·     Wins  ${game.stats.battlesWon}     ·     Legends  ${game.stats.legends}`, 11);

  if (modal.retiring) {
    icon(scene, root, cx, my + 209, 'trophy', 52, COLORS.goldLight);
    center(283, 'Retire undefeated?', 24, COLORS.goldLight, true);
    center(349, 'End this run and clear its saved progress. You can still review the Chronicle before returning to the menu.', 13);
    button(scene, root, { x: cx, y: my + 438, w: 204, h: 46, label: 'Retire dynasty', stroke: COLORS.gold,
      onClick: () => scene.retireDynasty() });
    button(scene, root, { x: cx, y: my + 499, w: 204, h: 44, label: 'Go back',
      onClick: () => { modal.retiring = false; scene.render(); } });
    return;
  }

  const options = heirs(game);
  const chosen = options.find(f => f.uid === modal.uid);
  center(142, chosen.legend ? 'Keep one Legend' : 'Crown one figure as a Legend', 17, COLORS.goldLight, true);
  const step = Math.min(56, (mw - 30) / options.length);
  options.forEach((f, i) => {
    const x = cx + (i - (options.length - 1)/2) * step;
    const active = f.uid === chosen.uid;
    panel(scene, root, x - step/2 + 2, my + 161, step - 4, 57, {
      fill: active ? 0x513719 : COLORS.panelDark, stroke: active ? COLORS.goldLight : COLORS.faint,
      strokeWidth: active ? 2 : 1
    });
    root.add(scene.add.image(x, my + 181, `portrait-${f.cardId}`).setDisplaySize(31, 31));
    const stats = text(scene, root, x, my + 207, `${f.atk}/${f.hp}`, {
      origin: 0.5, color: cssColor(active ? COLORS.goldLight : COLORS.ink), fontSize: '10px'
    });
    stats.setScale(Math.min(1, (step - 7) / stats.width));
    rowHit(scene, root, x, my + 189, step - 2, 57, () => scene.selectHeir(f.uid));
  });
  center(235, `${chosen.name}  ·  Era ${chosen.era}`, 12);
  center(265, 'Choose a Dynasty Legacy', 17, COLORS.goldLight, true);
  center(285, 'Lasts for this run. Repeated choices stack.', 11, COLORS.muted);
  d.offers.forEach((id, i) => {
    const item = LEGACIES[id];
    const active = modal.legacy === id;
    const y = my + 304 + i * 55;
    const rank = (d.legacies[id] ?? 0) + 1;
    panel(scene, root, mx + 16, y, mw - 32, 49, {
      fill: active ? 0x493018 : COLORS.panelDark, stroke: active ? COLORS.goldLight : 0x4b5073,
      strokeWidth: active ? 2 : 1
    });
    icon(scene, root, mx + 39, y + 24, item.icon, 20, COLORS.goldLight);
    text(scene, root, mx + 60, y + 6, `${i + 1}   ${item.name}${rank > 1 ? '   ×' + rank : ''}`, {
      fontFamily: FONT_DISPLAY, fontSize: '14px', fontStyle: '700', color: cssColor(COLORS.goldLight)
    });
    text(scene, root, mx + 60, y + 27, item.text, { fontSize: '11px', color: cssColor(COLORS.ink) });
    if (active) icon(scene, root, mx + mw - 36, y + 24, 'check', 16, COLORS.goldLight);
    rowHit(scene, root, cx, y + 24, mw - 32, 49, () => scene.selectLegacy(id));
  });
  const { bonus, champion } = rivalStrength(d.chapter + 1);
  center(492, `Era 1 · Full Stability · Rival figures +${bonus}/+${bonus}\nRival Legends gain an extra +${champion}/+${champion}.`, 11, COLORS.muted);
  button(scene, root, { x: cx - 94, y: my + 544, w: 86, h: 44, label: 'Retire',
    onClick: () => scene.retireDynasty() });
  button(scene, root, { x: cx + 49, y: my + 544, w: 180, h: 44, label: `Begin Chapter ${d.chapter + 1}`,
    iconName: 'flag', fill: 0x493018, stroke: COLORS.gold, textColor: COLORS.goldLight, disabled: !modal.legacy,
    onClick: () => scene.continueDynasty() });
  center(582, scene.coarse ? 'Only the selected Legend travels with you.' : '← →  Legend     1–3  Legacy     Enter  Begin     R  Retire', 10, COLORS.muted);
}

function renderDynasty(scene, root, uiW, designH) {
  const { dynasty: d, round, stats } = scene.run;
  const { mx, my, mw } = frame(scene, root, uiW, designH, 532, 460);
  const cx = uiW / 2;
  closeButton(scene, root, mx + mw - 28, my + 28);
  text(scene, root, mx + 20, my + 20, `DYNASTY   /   CHAPTER ${d.chapter}`, {
    fontFamily: FONT_DISPLAY, fontStyle: '700', fontSize: '16px', color: cssColor(COLORS.goldLight)
  });
  text(scene, root, mx + 20, my + 56, `Round ${round}   ·   ${d.completedRounds + round - 1} battles fought   ·   ${stats.battlesWon} wins`, {
    fontSize: '12px'
  });
  text(scene, root, mx + 20, my + 85, 'Defeat all three rivals to carry one Legend and a new Legacy into the next chapter. Legacies stack.', {
    fontSize: '12px', color: cssColor(COLORS.muted), wordWrap: mw - 40
  });
  Object.entries(LEGACIES).forEach(([id, item], i) => {
    const y = my + 145 + i * 53;
    const rank = d.legacies[id] ?? 0;
    const color = rank ? COLORS.goldLight : COLORS.faint;
    icon(scene, root, mx + 33, y + 16, item.icon, 19, color);
    text(scene, root, mx + 56, y, item.name, { fontSize: '13px', fontStyle: '700', color: cssColor(color) });
    text(scene, root, mx + 56, y + 19, item.text, { fontSize: '11px', color: cssColor(COLORS.muted) });
    text(scene, root, mx + mw - 24, y, `×${rank}`, { fontSize: '12px', color: cssColor(color), origin: { x: 1, y: 0 } });
  });
  const status = !cloud && scene.saveFailed ? 'Save unavailable. Keep this page open.' : syncMessage();
  scene.syncLabel = text(scene, root, cx, my + 423, status, {
    fontSize: '11px', origin: 0.5, color: cssColor(scene.saveFailed ? COLORS.red : COLORS.muted)
  });
  button(scene, root, { x: cx, y: my + 473, w: 188, h: 44, disabled: scene.savingExit,
    label: scene.savingExit ? 'Syncing…' : scene.coarse ? 'Save & Quit' : 'Save & Quit   [S]',
    stroke: COLORS.gold, onClick: () => scene.saveAndQuit() });
}

function renderGameOver(scene, root, modal, uiW, designH) {
  const game = scene.run;
  const mh = 390;
  const { mx, my, mw } = frame(scene, root, uiW, designH, mh, 480, game.result === 'victory' ? COLORS.gold : COLORS.red);

  text(scene, root, mx + 20, my + 16, 'FINAL CHRONICLE', {
    fontFamily: FONT_DISPLAY, fontSize: '17px', fontStyle: '700', color: cssColor(COLORS.goldLight)
  });

  const victory = game.result === 'victory';
  shine(scene,root,mx+mw-55,my+63,95,95,victory?COLORS.gold:COLORS.red,0.4);
  if (victory) root.add(scene.add.image(mx+mw-55,my+63,'regalia').setDisplaySize(64,41));
  else icon(scene,root,mx+mw-55,my+63,'skull',38,COLORS.red);
  text(scene, root, mx + 20, my + 54, victory ? 'VICTORY' : 'DEFEAT', {
    fontFamily: FONT_DISPLAY, fontSize: '34px', fontStyle: '700',
    color: cssColor(victory ? COLORS.goldLight : COLORS.red)
  });
  text(scene, root, mx + 20, my + 100, victory
    ? 'You are the last sovereign standing.'
    : 'Your dynasty has fallen. The table remembers.', {
    fontSize: '10px', color: cssColor(COLORS.ink), wordWrap: mw - 40
  });

  const p = game.player;
  const lines = [
    ...(game.dynasty ? [`Chapters conquered: ${game.dynasty.chapter - (victory ? 0 : 1)}`] : []),
    `Rounds survived: ${(game.dynasty?.completedRounds ?? 0) + game.round}`,
    `Final Stability: ${p.stability}`,
    `Legends made: ${game.stats.legends}`,
    `Campaigns won: ${game.stats.battlesWon}`,
    `Damage dealt: ${game.stats.damageDealt}`
  ];
  text(scene, root, mx + 20, my + 134, lines.join('\n'), {
    fontSize: '10px', color: cssColor(COLORS.ink), lineSpacing: 5
  });

  button(scene, root, {
    x: mx + mw / 2, y: my + 258, w: 178, h: 42, iconName: 'book-open',
    label: scene.coarse ? 'View Chronicle' : 'View Chronicle  [C]', onClick: () => scene.openChronicle()
  });
  button(scene, root, {
    x: mx + mw / 2, y: my + 318, w: 178, h: 42, iconName: 'rotate-ccw',
    label: 'Play Again', fill: 0x3a2f18, stroke: COLORS.gold, textColor: COLORS.goldLight,
    onClick: () => scene.gameOverRestart()
  });
}

function renderRival(scene, root, modal, uiW, designH) {
  const rival = scene.run.rivals.find((r) => r.id === modal.rivalId);
  if (!rival) return;
  const leader = leaderById(rival.leaderId);
  const mh = 540;
  const { mx, my, mw } = frame(scene, root, uiW, designH, mh, 520);
  closeButton(scene, root, mx + mw - 26, my + 24);

  text(scene, root, mx + 20, my + 16, rival.name.toUpperCase(), {
    fontFamily: FONT_DISPLAY, fontSize: '16px', fontStyle: '700', color: cssColor(COLORS.goldLight),
    wordWrap: mw - 64
  });
  text(scene, root, mx + 20, my + 38, `${leader.title} · Stability ${rival.stability} · Era ${rival.era}${rival.alive ? '' : ' · Fallen'}`, {
    fontSize: '8.5px', color: cssColor(COLORS.muted), wordWrap: mw - 40
  });

  panel(scene, root, mx + 16, my + 58, mw - 32, 44, {
    fill: COLORS.panelDark, stroke: 0x33445f, radius: 8
  });
  text(scene, root, mx + 24, my + 64, `Legacy: ${leader.legacy}`, {
    fontSize: '8px', color: cssColor(COLORS.ink), wordWrap: mw - 48, lineSpacing: -1
  });

  text(scene, root, mx + 20, my + 112, `RIVAL COURT · ${rival.board.length}/7`, {
    fontSize: '7px', fontStyle: '700', color: cssColor(COLORS.gold)
  });

  let y = my + 126;
  for (const figure of rival.board) {
    const primary = CALLINGS[figure.callings[0]] || CALLINGS.sage;
    panel(scene, root, mx + 16, y, mw - 32, 48, {
      fill: COLORS.panelDark, stroke: figure.legend ? COLORS.goldLight : primary.color, radius: 8
    });
    if (scene.textures.exists(`portrait-${figure.cardId}`)) {
      const img = scene.add.image(mx + 40, y + 24, `portrait-${figure.cardId}`).setDisplaySize(34, 34);
      root.add(img);
    }
    text(scene, root, mx + 64, y + 5, `${figure.name}${figure.legend ? ' ★' : ''}`, {
      fontSize: '9px', fontStyle: '700', color: cssColor(COLORS.ink)
    });
    text(scene, root, mx + mw - 26, y + 6, `${figure.atk}/${figure.hp}`, {
      fontSize: '9px', fontStyle: '700', color: cssColor(primary.light), origin: { x: 1, y: 0 }
    });
    text(scene, root, mx + 64, y + 20, figure.text, {
      fontSize: '7.8px', color: cssColor(COLORS.muted), wordWrap: mw - 92, lineSpacing: -1
    });
    y += 52;
  }
}

function renderHelp(scene, root, modal, uiW, designH) {
  const mh = 560;
  const { mx, my, mw } = frame(scene, root, uiW, designH, mh, 560);
  closeButton(scene, root, mx + mw - 26, my + 24);

  text(scene, root, mx + 20, my + 16, 'HOW TO PLAY', {
    fontFamily: FONT_DISPLAY, fontSize: '17px', fontStyle: '700', color: cssColor(COLORS.goldLight)
  });

  if (scene.run.dynasty) {
    button(scene, root, { x: mx + mw / 2, y: my + 513, w: 228, h: 42, iconName: 'flag',
      label: 'Dynasty Legacies & Save', stroke: COLORS.gold, onClick: () => scene.openDynasty() });
  }

  const help = [
    scene.run.dynasty ? 'ENDLESS — Tap your leader for Legacies or to save and quit. Each victory lets you keep one Legend and add a permanent Legacy.' : 'GOAL — Be the last sovereign standing. Each round you recruit, then fight one rival. Lose all 30 Stability and your dynasty falls.',
    'AUTHORITY — Your per-turn currency. It rises from 3 to 10. Figures cost 3 (2 during the Age of Revolution), a refresh costs 1, and Edicts cost 1–4.',
    'ASCEND — Spend Authority to reach the next Era. Higher Eras unlock stronger figures and the Archive. Ascending refreshes the Court for free. The cost falls each round you stay low.',
    'BATTLE PLANS — Before combat choose Vanguard (leftmost figure gains Attack), Phalanx (rightmost gains Taunt and Health; all gain Health), or Envelopment (first attack snipes the lowest-Health enemy, ignoring Taunt).',
    'RENOWN — After combat, your highest-Attack survivor gains Renown. At 3 Renown it becomes a Legend: double its printed stats and numbers. Three copies also combine into a Legend and Discover a figure from the next Era.',
    'EDICTS — From Era 2, the Archive offers one Edict per turn. Buy it to cast immediately. Scribes, Catherines, and Hypatias reward Edict play.',
    'DECREE — Once per turn, spend 1 Authority to use your Leader’s Decree. Zhuge Liang instead discovers an Edict to cast.',
    'CHRONICLE — Open the book beside the round number to review past campaigns. Replays never change the outcome.',
    'TURNING POINTS — Shared ages at Rounds 4, 8, and 12 change the rules for everyone for two rounds.',
    scene.coarse ? 'CONTROLS — Select a card to see its actions. Hold an action icon to preview it without spending Authority. Touch outside a tooltip to dismiss it.' : 'CONTROLS — Hover to preview. Select a card to pin actions. R refresh · F freeze · D decree · A ascend · Space battle · 1–6 select shop · E Archive · B buy/cast · Tab court · S sell · ←/→ move · I inspect status and actions · Esc clear.'
  ];

  text(scene, root, mx + 20, my + 62, help.join('\n\n'), {
    fontSize: '8.5px', color: cssColor(COLORS.ink), wordWrap: mw - 40, lineSpacing: -1
  });
}
