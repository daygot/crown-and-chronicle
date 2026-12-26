import { musicPosition } from '../music.js';
// Main single-player table: recruit, ascend, choose a Battle Plan, and fight.

import { MAX_BOARD, CALLINGS, ERA_NAMES } from '../data/cards.js';
import { registerIcons } from '../icons.js';
import { ICON_NAMES, registerPortraits } from '../sprites/portraits.js';
import {
  createGame, beginNextChapter, advanceRound, getRival, figureCost, refreshCourt,
  toggleFreeze, buyFigure, chooseDiscover, sellFigure, moveFigure,
  ascend, buyEdict, edictCost, canCastEdict, useDecree, zhugeChoices,
  castZhugeEdict, preparePlayerCombat, resolveRound, canTriple
} from '../game/engine.js';
import {
  panel, text, icon, drawCard, initTip, attachTip, COLORS, FONT_DISPLAY, cssColor
} from '../ui/widgets.js';
import { heirs } from '../game/dynasty.js';
import { saveDynasty, clearDynasty, cloud, syncMessage } from '../game/save.js';
import { renderModal } from '../ui/modals.js';
import { drawStatus, drawActions } from '../ui/courtHud.js';
import { backdrop } from '../sprites/landscape.js';
import { burst, chapter, shine } from '../ui/effects.js';
import { haptic } from '../haptics.js';

export class GameScene extends Phaser.Scene {
  constructor(key = 'Game') {
    super(key);
  }

  init(data) {
    this.leaderId = data?.leaderId || 'napoleon';
    this.run = data?.run ?? createGame(this.leaderId, { endless: data?.endless });
    this.resuming = !!data?.resuming;
    this.saveFailed = !!data?.saveFailed;
    this.savingExit = false;
    this.selected = data?.selected ?? null;
    this.modal = data?.report ? { type: 'report', report: data.report } : null;
    if (this.resuming && this.run.pendingDiscovers.length) this.modal = { type: 'discover' };
    if (data?.chronicleIndex != null) {
      this.modal = { type: 'chronicle', index: data.chronicleIndex };
    }
    this.combatSetup = null;
    this.toast = null;
    this.toastTimer = null;
    this.coarse = window.matchMedia('(any-pointer: coarse)').matches;
    this.uiW = 374;
    this.designH = 660;
    this.uiScale = 1;
  }

  preload() {
    registerIcons(this, ICON_NAMES);
    registerPortraits(this);
  }

  create() {
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.bg = null;
    this.field = null;
    this.lastModal = null;
    this.deal = true;
    this.root = this.add.container(0, 0).setDepth(5);
    if (!this.reduced) this.cameras.main.fadeIn(325, 9, 8, 26);

    this.scale.on('resize', this.onResize, this);
    this.events.on('resume', this.layout, this);
    this.input.keyboard.on('keydown', this.onKey, this);
    this.input.keyboard.addCapture([13, 32, 37, 38, 39, 40]);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.events.off('resume', this.layout, this);
      this.input.keyboard.off('keydown', this.onKey, this);
      this.input.keyboard.removeCapture([13, 32, 37, 38, 39, 40]);
      if (this.toastTimer) this.toastTimer.remove();
    });

    if (this.run.dynasty && cloud) {
      const update = () => {
        this.saveFailed = cloud.status === 'error';
        if (this.modal?.type === 'dynasty' && this.syncLabel?.active) this.syncLabel.setText(syncMessage());
      };
      window.addEventListener('dynasty-sync', update);
      this.events.once('shutdown', () => window.removeEventListener('dynasty-sync', update));
    }
    if (!this.modal) this.checkpoint();
    this.layout();
    if (!this.modal && !this.run.tutorial) chapter(this, this.root, this.uiW/2, 300, this.uiW, `ROUND ${this.run.round}`,
      this.resuming ? 'Your reign resumes' : 'Your reign begins', 'crown');
  }

  onResize() {
    this.layout();
  }

  layout() {
    const { width, height } = this.scale.gameSize;
    if (width < 12 || height < 40) return;
    this.setField(true);
    const inset = this.topInset || 0;
    this.uiScale = Math.min(1.6, (height - inset - (this.coarse ? 36 : 12)) / this.designH, (width - 10) / 356);
    this.uiW = Math.min((width - 10) / this.uiScale, 860);
    this.root.setPosition((width - this.uiW * this.uiScale) / 2, (height + inset - this.designH * this.uiScale) / 2);
    this.root.setScale(this.uiScale);
    this.render();
  }

  setField(force = false) {
    const field = (this.run.round - 1) % 3;
    if (this.field === field && !force) return;
    this.bg?.destroy();
    this.field = field;
    this.bg = backdrop(this, field);
  }

  render() {
    if (!this.root) return;
    this.validateSelection();
    this.root.removeAll(true);
    this.info = [];
    this.infoIndex = -1;
    this.pinned = null;
    musicPosition('court', this);
    this.buildBase();
    this.deal = false;
    initTip(this, this.root, this.uiW, this.designH);
    if (this.modal) {
      const layer = this.add.container();
      this.root.add(layer);
      renderModal(this, layer, this.modal, this.uiW, this.designH);
      if (!this.reduced && this.modal !== this.lastModal) {
        layer.setAlpha(0).setY(18);
        this.tweens.add({targets:layer, y:0, alpha:1, duration:220, ease:'Power2'});
        if (this.modal.type === 'discover' || this.modal.type === 'gameOver') {
          burst(this, layer, this.uiW / 2, 150, this.run.result === 'defeat' ? COLORS.red : COLORS.gold, 50);
        }
      }
    } else if (this.pinned) {
      const { content, rect, actions } = this.pinned;
      this.tip.show(content, rect, { pinned: true, actions, maxWidth: 286 });
    }
    this.lastModal = this.modal;
    if (this.toast && !this.modal && !this.selected) this.buildToast();
  }

  validateSelection() {
    const sel = this.selected;
    if (!sel) return;
    const p = this.run.player;
    if (sel.type === 'board' && !p.board.some((figure) => figure.uid === sel.uid)) this.selected = null;
    if (sel.type === 'shop' && !p.shop[sel.index]) this.selected = null;
    if (sel.type === 'edict' && !p.edictOffer) this.selected = null;
  }

  clearSelection() {
    if (this.modal) return;
    this.tip.hide();
    if (this.selected) {
      this.selected = null;
      this.render();
    }
  }

  buildBase() {
    const cx = this.uiW / 2;
    const w = this.scale.gameSize.width / this.uiScale;
    const h = this.scale.gameSize.height / this.uiScale;
    const top = (this.designH - h) / 2;
    // Two edge fades keep the whole battlefield continuous behind the ranks.
    const shade = this.add.graphics();
    const navy = COLORS.bg;
    shade.fillGradientStyle(navy, navy, navy, navy, 0.91, 0.91, 0.25, 0.25);
    shade.fillRect(cx - w/2, top, w, 212 - top);
    shade.fillGradientStyle(navy, navy, navy, navy, 0.23, 0.23, 0.78, 0.78);
    shade.fillRect(cx - w/2, 212, w, 328);
    shade.fillStyle(navy, 0.88).fillRect(cx - w/2, 540, w, h + top - 540);
    this.root.add(shade);
    const outside = this.add.rectangle(cx, this.designH/2, w, h, 0, 0.001).setInteractive();
    outside.on('pointerdown', () => this.clearSelection());
    this.root.add(outside);

    const rail = Math.min(this.uiW, 720);
    for (const [y,depth] of [[229, .69],[380,.56]]) {
      const u = cx - rail/2;
      shade.fillGradientStyle(navy,navy,navy,navy,0,depth,0,depth).fillRect(u,y-20,rail/2,40);
      shade.fillGradientStyle(navy,navy,navy,navy,depth,0,depth,0).fillRect(cx,y-20,rail/2,40);
    }
    drawStatus(this);
    this.drawEnemy();
    this.drawRank(true);
    this.drawRank(false);
    this.drawArchive();
    drawActions(this);
  }

  drawEnemy() {
    const rival = getRival(this.run);
    if (!rival) return;
    const cx = this.uiW/2;
    const count = rival.board.length;
    const step = Math.min(52, (this.uiW - 30)/MAX_BOARD);
    rival.board.forEach((figure, i) => {
      const x = cx + (i - (count - 1)/2) * step;
      drawCard(this, this.root, {
        cx: x, cy: 177, w: step - 7, h: 58, figure, mini: true,
        tooltip: figureInfo(figure, 'Inspect rival court'),
        onClick: () => this.openRival(rival.id)
      });
    });
  }

  heading(y, title, frozen) {
    const cx = this.uiW/2;
    const label = text(this, this.root, cx, y, title, {
      fontFamily: FONT_DISPLAY, fontStyle: '700', fontSize: '16px',
      color: cssColor(frozen ? 0xaff4ff : COLORS.goldLight), origin: 0.5, strokeThickness: 3
    });
    const g = this.add.graphics();
    const gap = label.width/2 + 14;
    const len = Math.min(this.uiW/2 - gap - 18, 110);
    const color = frozen ? 0x91e7ff : COLORS.gold;
    for (const d of [-1, 1]) {
      const x = cx + d*gap;
      g.lineStyle(1, color, 0.65).lineBetween(x, y, x + d*len, y);
      g.fillStyle(color).fillTriangle(x, y-3, x, y+3, x-d*5, y);
    }
    this.root.add(g);
  }

  drawRank(owned) {
    const p = this.run.player;
    const cards = owned ? p.board : p.shop;
    const frozen = !owned && p.frozen;
    const cy = owned ? 304 : 465;
    this.heading(owned ? 229 : 380, owned ? `Your Court  ·  ${cards.length}/${MAX_BOARD}` : frozen ? 'Recruits  ·  Frozen' : 'Recruits', frozen);
    const gap = this.uiW < 500 ? 5 : 12;
    const count = owned ? Math.max(3, cards.length) : cards.length;
    const w = Math.min(owned ? 86 : 100, (this.uiW - 22 + gap)/count - gap);
    const h = owned ? 108 : 126;
    const cx = this.uiW / 2;
    if (frozen) shine(this, this.root, cx, cy, (w+gap)*count+40, h+32, 0x61dbff, 0.48);
    if (owned && !cards.length) {
      for (const dx of [-1, 0, 1]) {
        icon(this, this.root, cx + dx*(w+gap), cy, 'crown', dx ? 18 : 26, COLORS.goldLight).setAlpha(dx ? 0.3 : 0.62);
      }
      this.infoTarget(cx, cy, (w+gap)*3, h, {
        title: 'Your court is empty', body: 'Choose a recruit below, then use the cart to add them to your court.',
        note: `Recruit for ${figureCost(this.run)} Authority`
      });
    }
    cards.forEach((figure, i) => {
      const x = cx + (i - (cards.length - 1)/2) * (w+gap);
      if (!figure) {
        icon(this, this.root, x, cy, 'check', 20, COLORS.muted).setAlpha(0.45);
        return;
      }
      const selected = owned ? this.selected?.uid === figure.uid : this.selected?.index === i;
      const y = cy - (selected ? 5 : 0);
      const details = owned ? this.boardInfo(figure, i, selected) : this.offerInfo(figure, i, selected);
      if (selected) this.pinned = { ...details, rect: {x, y: y-h/2, h} };
      drawCard(this, this.root, {
        cx: x, cy: y, w, h, figure, selected, tooltip: details.content,
        guided: !owned && this.lesson?.offer === i && !this.selected,
        arrive: owned && this.arrival === figure.uid,
        deal: !owned && this.deal && !this.modal, delay: i*46,
        onClick: () => {
          if (selected) this.clearSelection();
          else if (owned) this.selectBoard(figure.uid);
          else this.selectShop(i);
        }
      });
      if (owned && this.arrival === figure.uid) {
        burst(this, this.root, x, y, COLORS.goldLight);
        this.arrival = null;
      }
    });
  }

  boardInfo(figure, index, selected) {
    const gain = (figure.legend ? 3 : 1) + (this.run.activeTurningPoint?.id === 'revolution' ? 1 : 0);
    const hint = this.coarse ? 'Move with arrows   ·' : '← / → Move   ·   S';
    return {
      content: figureInfo(figure, selected ? `${hint}  Sell for +${gain} Authority` : 'Select to move or sell'),
      actions: [
        { iconName: 'chevron-left', disabled: index === 0, onClick: () => this.doMove(-1) },
        { iconName: 'coins', onClick: () => this.doSellSelected() },
        { iconName: 'chevron-right', disabled: index === this.run.player.board.length-1, onClick: () => this.doMove(1) }
      ]
    };
  }

  offerInfo(item, index, selected = this.selected?.type === 'edict') {
    const edict = index == null;
    const p = this.run.player;
    const cost = edict ? edictCost(this.run, item) : figureCost(this.run);
    let reason = '';
    if (edict && !canCastEdict(this.run, item)) reason = 'No legal target';
    else if (p.authority < cost) reason = 'Not enough Authority';
    else if (!edict && p.board.length >= MAX_BOARD && !canTriple(p.board, item.cardId)) reason = 'Court full';
    const action = edict ? 'Cast' : 'Recruit';
    const shortcut = selected ? 'B' : edict ? 'E → B' : `${index + 1} → B`;
    const note = `${action} for ${cost} Authority${reason ? ` · ${reason}` : this.coarse ? '' : `  [${shortcut}]`}`;
    const content = edict ? { title: item.name, meta: 'Archive Edict', body: item.text, note } : figureInfo(item, note);
    if (reason) content.noteColor = 0xff9f92;
    return {
      content,
      actions: [{ iconName: edict ? 'scroll-text' : 'shopping-cart', disabled: !!reason,
        onClick: () => edict ? this.doBuyEdict() : this.doBuyFigure(index) }]
    };
  }

  drawArchive() {
    const p = this.run.player;
    const cx = this.uiW/2, y = 553;
    const edict = p.edictOffer;
    const selected = this.selected?.type === 'edict';
    const label = text(this, this.root, cx + 11, y, edict ? edict.name : 'Archive', {
      origin: 0.5, fontSize: '13px', fontFamily: FONT_DISPLAY, fontStyle: '700',
      color: cssColor(selected ? COLORS.goldLight : edict ? 0xd5c1ff : COLORS.muted)
    });
    icon(this, this.root, cx - label.width/2 - 7, y, p.era < 2 ? 'lock' : 'book-open', 16,
      selected ? COLORS.goldLight : edict ? 0xc3acff : COLORS.muted);
    const w = Math.max(label.width+48, 124);
    if (!edict) {
      this.infoTarget(cx, y, w, 40, { title: 'Archive', body: p.era < 2 ? 'Unlocks at Era 2.' : 'No Edict available this round.' });
      return;
    }
    const details = this.offerInfo(edict);
    const rect = {x: cx, y: y-20, h: 40};
    if (selected) this.pinned = { ...details, rect };
    const hit = this.add.rectangle(cx,y,w,40,0,0.001).setInteractive({useHandCursor:true});
    this.root.add(hit);
    attachTip(this,hit,details.content,rect,{select:true, action:()=>selected ? this.clearSelection() : this.selectEdict()});
  }

  infoTarget(x, y, w, h, content, action = null) {
    const rect = { x, y: y - h/2, h };
    const side = y < 150 ? 'below' : 'above';
    this.info.push({ content, rect, side });
    const hit = this.add.rectangle(x, y, w, h, 0, 0.001).setInteractive({ useHandCursor: true });
    this.root.add(hit);
    attachTip(this, hit, content, rect, { side, action });
  }

  buildToast() {
    const w = Math.min(this.uiW - 40, 380);
    const h = 32;
    const x = (this.uiW - w) / 2;
    const y = 122;
    panel(this, this.root, x, y, w, h, {
      fill: 0x2a2316, stroke: COLORS.gold, strokeWidth: 1, radius: 10,
      shadow: true, shadowAlpha: 0.35
    });
    text(this, this.root, this.uiW / 2, y + h / 2, this.toast, {
      fontSize: '11px', color: cssColor(COLORS.goldLight), origin: 0.5, align: 'center', wordWrap: w-16
    });
  }

  showToast(message) {
    this.toast = message;
    if (this.toastTimer) this.toastTimer.remove();
    this.toastTimer = this.time.delayedCall(1900, () => {
      this.toast = null;
      this.toastTimer = null;
      this.render();
    });
    this.render();
  }

  checkpoint(reportPending = false) {
    if (this.run.dynasty) this.saveFailed = !saveDynasty(this.run, reportPending);
  }

  // ── Player actions ────────────────────────────────────────────────────────

  selectBoard(uid) {
    if (this.modal) return;
    this.selected = { type: 'board', uid };
    this.render();
  }

  selectShop(index) {
    if (this.modal) return;
    if (!this.run.player.shop[index]) return;
    this.selected = { type: 'shop', index };
    this.render();
  }

  selectEdict() {
    if (this.modal) return;
    if (!this.run.player.edictOffer) return;
    this.selected = { type: 'edict' };
    this.render();
  }

  doBuyFigure(index) {
    if (this.modal) return;
    const result = buyFigure(this.run, index);
    if (!result.ok) return this.showToast(result.reason);
    this.checkpoint();
    this.selected = null;
    haptic('tick');
    if (result.triples?.length) this.modal = { type: 'discover' };
    else this.arrival = this.run.player.board.at(-1).uid;
    this.render();
  }

  doBuyEdict() {
    if (this.modal) return;
    const result = buyEdict(this.run);
    if (!result.ok) return this.showToast(result.reason);
    this.checkpoint();
    this.selected = null;
    if (this.run.pendingDiscovers.length > 0) this.modal = { type: 'discover' };
    this.showToast(`${result.edict.name} is cast.`);
    if (!this.modal) burst(this, this.root, this.uiW/2, 285, 0xb898ff, 44);
  }

  doSellSelected() {
    if (this.modal || this.selected?.type !== 'board') return;
    const result = sellFigure(this.run, this.selected.uid);
    if (!result.ok) return this.showToast(result.reason);
    this.checkpoint();
    this.selected = null;
    this.showToast(`Sold ${result.figure.name} for +${result.gain} Authority.`);
  }

  doMove(direction) {
    if (this.modal || this.selected?.type !== 'board') return;
    if (moveFigure(this.run, this.selected.uid, direction).ok) {
      this.checkpoint();
      this.render();
    }
  }

  doRefresh() {
    if (this.modal) return;
    const result = refreshCourt(this.run);
    if (!result.ok) return this.showToast(result.reason);
    this.checkpoint();
    this.selected = null;
    this.deal = true;
    this.render();
  }

  doFreeze() {
    if (this.modal) return;
    const frozen = toggleFreeze(this.run);
    this.checkpoint();
    this.render();
    if (frozen) burst(this, this.root, this.uiW / 2, 480, 0x85eaff, 38);
  }

  doDecree() {
    if (this.modal) return;
    const p = this.run.player;
    if (p.leaderId === 'zhuge') {
      if (p.decreeUsed) return this.showToast('Your Decree has already been used this turn.');
      if (p.authority < 1) return this.showToast('Need 1 Authority to issue a Decree.');
      this.modal = { type: 'zhuge', choices: zhugeChoices(this.run) };
      this.render();
      return;
    }
    const result = useDecree(this.run);
    if (!result.ok) return this.showToast(result.reason);
    this.checkpoint();
    this.showToast('Decree issued for this turn.');
    burst(this, this.root, this.uiW/2, 280, COLORS.goldLight, 38);
  }

  doAscend() {
    if (this.modal) return;
    const result = ascend(this.run);
    if (!result.ok) return this.showToast(result.reason);
    this.checkpoint();
    this.selected = null;
    const bonus = result.authorityGain > 0 ? ` Augustus grants +${result.authorityGain} Authority.` : '';
    this.deal = true;
    this.showToast(`Ascended to Era ${result.era}.${bonus}`);
    chapter(this, this.root, this.uiW/2, 300, this.uiW, `ERA ${result.era}`, ERA_NAMES[result.era], 'crown', 0xbbaaff);
  }

  doToBattle() {
    if (this.modal) return;
    const setup = preparePlayerCombat(this.run);
    if (!setup.ok) return this.showToast(setup.reason);
    this.combatSetup = setup;
    this.modal = { type: 'battlePlan', setup };
    this.render();
  }

  choosePlan(planId) {
    if (this.modal?.type !== 'battlePlan') return;
    const report = resolveRound(this.run, this.combatSetup, planId);
    this.checkpoint(true);
    this.combatSetup = null;
    this.selected = null;
    this.modal = { type: 'march' };
    this.scene.start('Battle', { run: this.run, leaderId: this.leaderId, report, saveFailed: this.saveFailed });
  }

  chooseDiscoverCard(cardId) {
    const result = chooseDiscover(this.run, cardId);
    if (!result.ok) return this.showToast(result.reason);
    this.checkpoint();
    if (this.run.pendingDiscovers.length === 0) this.modal = null;
    this.render();
  }

  chooseZhuge(choice) {
    const result = castZhugeEdict(this.run, choice.edict);
    if (!result.ok) return this.showToast(result.reason);
    this.checkpoint();
    this.modal = this.run.pendingDiscovers.length > 0 ? { type: 'discover' } : null;
    this.showToast(`${result.edict.name} is cast.`);
    if (!this.modal) burst(this, this.root, this.uiW/2, 285, 0xb898ff, 44);
  }

  closeModal() {
    if (!this.modal || this.savingExit) return;
    if (!['rival', 'help', 'zhuge', 'chronicle', 'dynasty'].includes(this.modal.type)) return;
    this.modal = this.run.over ? { type: 'gameOver' } : null;
    this.render();
  }

  openChronicle() {
    if (this.modal && this.modal.type !== 'gameOver') return;
    const index = this.run.campaigns.length - 1;
    if (index < 0) return this.showToast('Fight your first campaign to begin the Chronicle.');
    this.modal = { type: 'chronicle', index };
    this.render();
  }

  turnPage(delta) {
    if (this.modal?.type !== 'chronicle') return;
    const index = this.modal.index + delta;
    if (!this.run.campaigns[index]) return;
    this.modal.index = index;
    this.render();
  }

  replayCampaign() {
    if (!['chronicle', 'report'].includes(this.modal?.type)) return;
    const { index, report } = this.modal;
    // Battle plays snapshots only. Keep the page index so replay cannot advance the round.
    this.modal = { type: 'march' };
    this.scene.start('Battle', {
      run: this.run, leaderId: this.leaderId, selected: this.selected, saveFailed: this.saveFailed,
      report: report ?? this.run.campaigns[index], chronicleIndex: index, replaying: true
    });
  }

  reportContinue() {
    if (this.modal?.type !== 'report') return;
    const report = this.modal.report;
    if (report.over) {
      if (this.run.dynasty && this.run.result === 'victory') {
        this.modal = { type: 'succession', uid: heirs(this.run)[0].uid, legacy: null };
      } else {
        if (this.run.dynasty) clearDynasty();
        this.modal = { type: 'gameOver' };
      }
      this.render();
      return;
    }
    this.deal = !this.run.player.frozen;
    advanceRound(this.run);
    this.checkpoint();
    this.setField();
    this.modal = null;
    this.combatSetup = null;
    this.selected = null;
    this.toast = null;
    this.render();
    if (this.run.tutorial) return;
    const turning = this.run.activeTurningPoint;
    const heading = `ROUND ${this.run.round}`;
    chapter(this, this.root, this.uiW/2, 300, this.uiW, heading,
      turning?.name ?? ERA_NAMES[this.run.player.era], turning ? 'flame' : 'flag',
      turning ? 0xff9860 : COLORS.goldLight);
  }

  openDynasty() {
    if (!this.run.dynasty || (this.modal && this.modal.type !== 'help')) return;
    this.modal = { type: 'dynasty' };
    this.render();
  }

  async saveAndQuit() {
    if (this.modal?.type !== 'dynasty' || this.savingExit) return;
    this.checkpoint();
    if (cloud) {
      this.savingExit = true;
      this.render();
      const ok = await cloud.sync({ refresh: true });
      this.savingExit = false;
      if (!ok) return this.render();
    } else if (this.saveFailed) return this.render();
    this.scene.start('Menu');
  }

  selectHeir(uid) {
    if (this.modal?.type !== 'succession' || !heirs(this.run).some(f => f.uid === uid)) return;
    this.modal.uid = uid;
    this.render();
  }

  selectLegacy(id) {
    if (this.modal?.type !== 'succession' || !this.run.dynasty.offers.includes(id)) return;
    this.modal.legacy = id;
    this.render();
  }

  continueDynasty() {
    if (this.modal?.type !== 'succession') return;
    if (!beginNextChapter(this.run, this.modal.uid, this.modal.legacy)) return;
    this.modal = null;
    this.selected = null;
    this.deal = true;
    this.checkpoint();
    this.setField();
    this.render();
    chapter(this, this.root, this.uiW/2, 300, this.uiW, `CHAPTER ${this.run.dynasty.chapter}`,
      this.run.player.board[0].name, 'crown');
  }

  retireDynasty() {
    if (this.modal?.type !== 'succession') return;
    if (!this.modal.retiring) {
      this.modal.retiring = true;
    } else {
      clearDynasty();
      this.modal = { type: 'gameOver' };
    }
    this.render();
  }

  gameOverRestart() {
    this.scene.start('Menu');
  }

  openRival(rivalId) {
    if (this.modal) return;
    this.modal = { type: 'rival', rivalId };
    this.render();
  }

  openHelp() {
    if (this.modal) return;
    this.modal = { type: 'help' };
    this.render();
  }

  // ── Keyboard ──────────────────────────────────────────────────────────────

  onKey(event) {
    if (cloud && document.querySelector('dialog[open]')) return;
    if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault?.();
    }
    const key = event.key;

    if (this.modal) {
      if (this.modal.type === 'succession') {
        if (event.repeat) return;
        if (this.modal.retiring) {
          if (key === 'Escape') { this.modal.retiring = false; this.render(); }
          if (key === 'Enter') this.retireDynasty();
        } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
          const options = heirs(this.run);
          const i = options.findIndex(f => f.uid === this.modal.uid);
          this.selectHeir(options[(i + (key === 'ArrowLeft' ? -1 : 1) + options.length) % options.length].uid);
        } else if (['1', '2', '3'].includes(key)) this.selectLegacy(this.run.dynasty.offers[Number(key)-1]);
        else if (key === 'Enter') this.continueDynasty();
        else if (key === 'r' || key === 'R') this.retireDynasty();
      } else if (this.modal.type === 'dynasty') {
        if (key === 's' || key === 'S') this.saveAndQuit();
        else if (['Escape', 't', 'T', 'Enter'].includes(key)) this.closeModal();
      } else if (this.modal.type === 'battlePlan') {
        if (key === '1') this.choosePlan('vanguard');
        else if (key === '2') this.choosePlan('phalanx');
        else if (key === '3') this.choosePlan('envelopment');
      } else if (this.modal.type === 'discover') {
        const pending = this.run.pendingDiscovers[0];
        if (pending && ['1', '2', '3'].includes(key)) {
          const choice = pending.choices[Number(key) - 1];
          if (choice) this.chooseDiscoverCard(choice.id);
        }
      } else if (this.modal.type === 'zhuge') {
        if (['1', '2', '3'].includes(key)) {
          const choice = this.modal.choices[Number(key) - 1];
          if (choice) this.chooseZhuge(choice);
        } else if (key === 'Escape' || key === 'Esc') {
          this.closeModal();
        }
      } else if (this.modal.type === 'report') {
        if (key === 'p' || key === 'P') this.replayCampaign();
        else if (key === 'Enter' || key === ' ') this.reportContinue();
      } else if (this.modal.type === 'chronicle') {
        if (key === 'ArrowLeft') this.turnPage(-1);
        else if (key === 'ArrowRight') this.turnPage(1);
        else if (key === 'p' || key === 'P') this.replayCampaign();
        else if (['Escape', 'Esc', 'c', 'C'].includes(key)) this.closeModal();
      } else if (this.modal.type === 'gameOver') {
        if (key === 'c' || key === 'C') this.openChronicle();
        else if (key === 'Enter' || key === ' ' || key === 'r' || key === 'R') this.gameOverRestart();
      } else if (this.modal.type === 'rival' || this.modal.type === 'help') {
        if (key === 'Escape' || key === 'Esc' || key === 'Enter' || key === ' ') this.closeModal();
      }
      return;
    }

    if (key === 'i' || key === 'I') {
      this.clearSelection();
      this.infoIndex = (this.infoIndex + 1) % this.info.length;
      const { content, rect, side } = this.info[this.infoIndex];
      this.tip.show(content, rect, { side });
      return;
    }
    if (key === 'Tab') {
      event.preventDefault();
      const board = this.run.player.board;
      if (board.length) this.selectBoard(board[(board.findIndex(f => f.uid === this.selected?.uid)+1)%board.length].uid);
      return;
    }
    if (['j','k','l'].includes(key)) return this.openRival(this.run.rivals['jkl'.indexOf(key)].id);
    if (key === 't' || key === 'T') return this.openDynasty();
    if (key === 'c' || key === 'C') return this.openChronicle();
    if (key === ' ' || key === 'Enter') this.doToBattle();
    else if (key === 'r' || key === 'R') this.doRefresh();
    else if (key === 'f' || key === 'F') this.doFreeze();
    else if (key === 'd' || key === 'D') this.doDecree();
    else if (key === 'a' || key === 'A') this.doAscend();
    else if (key === 'b' || key === 'B') {
      if (this.selected?.type === 'shop') this.doBuyFigure(this.selected.index);
      else if (this.selected?.type === 'edict') this.doBuyEdict();
      else this.showToast('Select a Court figure or the Archive first.');
    } else if (key === 's' || key === 'S') this.doSellSelected();
    else if (key === 'ArrowLeft') this.doMove(-1);
    else if (key === 'ArrowRight') this.doMove(1);
    else if (key === 'e' || key === 'E') this.selectEdict();
    else if (key === '?' || key === 'h' || key === 'H') this.openHelp();
    else if (key === 'Escape' || key === 'Esc') this.clearSelection();
    else if (['1', '2', '3', '4', '5', '6'].includes(key)) {
      this.selectShop(Number(key) - 1);
    }
  }
}

function figureInfo(figure, note) {
  const calls = figure.callings.map(c => CALLINGS[c].name).join(' / ');
  const rank = figure.legend ? ' · Legend' : figure.renown ? ` · Renown ${figure.renown}/3` : '';
  return {
    title: figure.name,
    meta: `Era ${figure.era} · ${calls}${rank}\n${figure.atk} Attack · ${figure.hp} Health`,
    metaColor: CALLINGS[figure.callings[0]].light,
    body: figure.text, note
  };
}
