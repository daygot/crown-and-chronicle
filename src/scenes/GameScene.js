// Main single-player table: recruit, ascend, choose a Battle Plan, and fight.

import {
  MAX_BOARD, CALLINGS, leaderById
} from '../data/cards.js';
import { registerIcons } from '../icons.js';
import { ICON_NAMES, registerPortraits } from '../sprites/portraits.js';
import {
  createGame, advanceRound, getRival, figureCost, refreshCost, refreshCourt,
  toggleFreeze, buyFigure, chooseDiscover, sellFigure, moveFigure, ascendCost,
  ascend, buyEdict, edictCost, canCastEdict, useDecree, zhugeChoices,
  castZhugeEdict, preparePlayerCombat, resolveRound, getUpcomingTurningPoint,
  canTriple
} from '../game/engine.js';
import {
  panel, text, icon, button, drawCard, COLORS, FONT_DISPLAY, cssColor
} from '../ui/widgets.js';
import { renderModal } from '../ui/modals.js';
import { backdrop, fieldKey } from '../sprites/landscape.js';
import { burst, chapter, shine } from '../ui/effects.js';
import { ERA_NAMES } from '../data/cards.js';
import { haptic } from '../haptics.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.leaderId = data?.leaderId || 'napoleon';
    this.run = data?.run ?? createGame(this.leaderId);
    this.selected = null;
    this.modal = data?.report ? { type: 'report', report: data.report } : null;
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
    this.input.keyboard.on('keydown', this.onKey, this);
    this.input.keyboard.addCapture([13, 32, 37, 38, 39, 40]);

    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.input.keyboard.off('keydown', this.onKey, this);
      this.input.keyboard.removeCapture([13, 32, 37, 38, 39, 40]);
      if (this.toastTimer) this.toastTimer.remove();
    });

    this.layout();
    if (!this.modal) chapter(this, this.root, this.uiW/2, 300, this.uiW, 'ROUND 1', 'Your reign begins', 'crown');
  }

  onResize() {
    this.layout();
  }

  layout() {
    const width = this.scale.gameSize.width;
    const height = this.scale.gameSize.height;
    if (!width || !height) return;

    this.setField(true);
    this.uiScale = Math.min(1.6, (height - (this.coarse ? 36 : 12)) / this.designH, (width - 10) / 356);
    this.uiW = Math.min((width - 10) / this.uiScale, 860);
    this.root.setPosition((width - this.uiW * this.uiScale) / 2, (height - this.designH * this.uiScale) / 2);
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
    this.buildBase();
    this.deal = false;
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
    }
    this.lastModal = this.modal;
    if (this.toast && !this.modal) this.buildToast();
  }

  validateSelection() {
    const sel = this.selected;
    if (!sel) return;
    const p = this.run.player;
    if (sel.type === 'board' && !p.board.some((figure) => figure.uid === sel.uid)) this.selected = null;
    if (sel.type === 'shop' && !p.shop[sel.index]) this.selected = null;
    if (sel.type === 'edict' && !p.edictOffer) this.selected = null;
  }

  buildBase() {
    const gap = 6;
    let y = 8;
    const x = 8;
    const w = this.uiW - 16;
    const section = (h) => {
      const rect = { x, y, w, h };
      y += h + gap;
      return rect;
    };
    const header = section(48);
    const rivals = section(38);
    const turning = section(24);
    const rival = section(76);
    const board = section(124);
    const detail = section(68);
    const shop = section(174);
    const actions = section(50);

    this.drawHeader(header);
    this.drawRivals(rivals);
    this.drawTurning(turning);
    this.drawRivalPanel(rival);
    this.drawBoard(board);
    this.drawDetail(detail);
    this.drawShop(shop);
    this.drawActions(actions);
  }

  drawHeader(rect) {
    const p = this.run.player;
    const leader = leaderById(p.leaderId);
    const primary = CALLINGS[leader.callings[0]] || CALLINGS.sage;
    panel(this, this.root, rect.x, rect.y, rect.w, rect.h, {
      fill: COLORS.panel, stroke: 0x33445f, radius: 12, shadow: true, shadowAlpha: 0.22
    });

    panel(this, this.root, rect.x + 9, rect.y + 6, 36, 36, {
      fill: COLORS.panelDark, stroke: primary.color, radius: 9
    });
    if (this.textures.exists(`portrait-${leader.id}`)) {
      const img = this.add.image(rect.x + 27, rect.y + 24, `portrait-${leader.id}`).setDisplaySize(33, 33);
      this.root.add(img);
    }

    text(this, this.root, rect.x + 52, rect.y + 7, shortLeaderName(leader.id), {
      fontFamily: FONT_DISPLAY, fontSize: '12px', fontStyle: '700', color: cssColor(COLORS.ink)
    });
    text(this, this.root, rect.x + 52, rect.y + 23, leader.title, {
      fontSize: '7.5px', fontStyle: 'italic', color: cssColor(COLORS.muted)
    });
    text(this, this.root, rect.x + 52, rect.y + 35, leader.callings.map((c) => CALLINGS[c]?.name).join(' · '), {
      fontSize: '6.5px', fontStyle: '700', color: cssColor(primary.light)
    });

    const pills = [
      { icon: 'heart', color: 0xff8a7a, value: p.stability },
      { icon: 'coins', color: COLORS.goldLight, value: p.authority },
      { icon: 'crown', color: 0xa9adff, value: p.era },
      { icon: 'flag', color: 0x8ed6c8, value: this.run.round }
    ];
    const pillW = 46;
    const pillGap = 4;
    const startX = rect.x + rect.w - 4 - (pillW * 4 + pillGap * 3);
    pills.forEach((pill, i) => {
      const px = startX + i * (pillW + pillGap);
      const py = rect.y + 9;
      panel(this, this.root, px, py, pillW, 30, {
        fill: COLORS.panelDark, stroke: 0x2e3e56, radius: 8
      });
      icon(this, this.root, px + 13, py + 15, pill.icon, 14, pill.color);
      text(this, this.root, px + 24, py + 15, `${pill.value}`, {
        fontSize: '12px', fontStyle: '700', color: cssColor(COLORS.ink), origin: { x: 0, y: 0.5 }
      });
    });
  }

  drawRivals(rect) {
    panel(this, this.root, rect.x, rect.y, rect.w, rect.h, {
      fill: COLORS.panelDark, stroke: 0x26344a, radius: 10
    });
    const rivals = this.run.rivals;
    const gap = 6;
    const chipW = (rect.w - 12 - gap * (rivals.length - 1)) / rivals.length;
    const chipH = 32;
    rivals.forEach((rival, index) => {
      const cx = rect.x + 6 + index * (chipW + gap);
      const cy = rect.y + 3;
      const active = rival.id === this.run.rivalId && rival.alive;
      panel(this, this.root, cx, cy, chipW, chipH, {
        fill: rival.alive ? COLORS.panel : 0x0d131e,
        stroke: active ? COLORS.gold : (rival.alive ? 0x33445f : 0x1e2735),
        strokeWidth: active ? 2 : 1,
        radius: 8
      });
      if (this.textures.exists(`portrait-${rival.leaderId}`)) {
        const img = this.add.image(cx + 16, cy + 16, `portrait-${rival.leaderId}`).setDisplaySize(24, 24);
        if (!rival.alive) img.setAlpha(0.45);
        this.root.add(img);
      }
      text(this, this.root, cx + 32, cy + 4, shortLeaderName(rival.leaderId), {
        fontSize: '8px', fontStyle: '700',
        color: cssColor(rival.alive ? COLORS.ink : COLORS.faint)
      });
      text(this, this.root, cx + 32, cy + 17, rival.alive ? `${rival.stability} Stability · Era ${rival.era}` : 'Fallen', {
        fontSize: '7px',
        color: cssColor(rival.alive ? COLORS.muted : COLORS.faint)
      });
      const hit = this.add.rectangle(cx + chipW / 2, cy + chipH / 2, chipW, chipH, 0x000000, 0.001);
      hit.setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.openRival(rival.id));
      this.root.add(hit);
    });
  }

  drawTurning(rect) {
    const active = this.run.activeTurningPoint;
    const upcoming = getUpcomingTurningPoint(this.run);
    panel(this, this.root, rect.x, rect.y, rect.w, rect.h, {
      fill: active ? 0x2a2316 : COLORS.panelDark,
      stroke: active ? COLORS.gold : 0x26344a,
      radius: 8
    });
    let line = 'The table is quiet — no Turning Point ahead.';
    if (active) line = `${active.name} — ${active.text}`;
    else if (upcoming) line = `Next Turning Point: ${upcoming.name} — Round ${upcoming.rounds[0]}`;
    text(this, this.root, rect.x + 10, rect.y + rect.h / 2, line, {
      fontSize: '8px',
      color: cssColor(active ? COLORS.goldLight : COLORS.muted),
      wordWrap: rect.w - 46, lineSpacing: -1,
      origin: { x: 0, y: 0.5 }
    });
    button(this, this.root, {
      x: rect.x + rect.w - 16, y: rect.y + rect.h / 2, w: 24, h: 22,
      iconName: 'circle-help', iconColor: COLORS.muted,
      fill: COLORS.panelDark, stroke: 0x33445f, radius: 7,
      onClick: () => this.openHelp()
    });
  }

  drawRivalPanel(rect) {
    const rival = getRival(this.run);
    const panorama = this.add.image(rect.x + rect.w/2, rect.y + rect.h/2, fieldKey(this, this.field));
    const sliceHeight = Math.min(254, panorama.width * rect.h / rect.w);
    const sliceWidth = sliceHeight * rect.w / rect.h;
    panorama.setCrop((panorama.width-sliceWidth)/2, (panorama.height-sliceHeight)/2, sliceWidth, sliceHeight);
    panorama.setScale(rect.h / sliceHeight);
    this.root.add(panorama);
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x0a0b20,0x130f25,0x0a0b20,0x130f25,0.97,0.05,0.97,0.35);
    shade.fillRect(rect.x,rect.y,rect.w,rect.h);
    shade.lineStyle(1,COLORS.goldDark).strokeRect(rect.x,rect.y,rect.w,rect.h);
    this.root.add(shade);
    if (!rival) {
      text(this, this.root, rect.x + rect.w / 2, rect.y + rect.h / 2, 'No rival remains.', {
        fontSize: '10px', color: cssColor(COLORS.muted), origin: 0.5
      });
      return;
    }
    const leader = leaderById(rival.leaderId);
    const primary = CALLINGS[leader.callings[0]] || CALLINGS.sage;

    text(this, this.root, rect.x + 10, rect.y + 6, 'NEXT RIVAL', {
      fontSize: '7px', fontStyle: '700', color: cssColor(COLORS.gold)
    });
    text(this, this.root, rect.x + 10, rect.y + 17, rival.name, {
      fontFamily: FONT_DISPLAY, fontSize: '9.5px', fontStyle: '700', color: cssColor(COLORS.ink)
    });
    text(this, this.root, rect.x + 10, rect.y + 31, `Stability ${rival.stability} · Era ${rival.era}`, {
      fontSize: '8px', color: cssColor(primary.light)
    });
    text(this, this.root, rect.x + 10, rect.y + 45, 'Tap to inspect their court', {
      fontSize: '7px', color: cssColor(COLORS.faint)
    });

    const miniW = 26;
    const miniH = 36;
    const gap = 3;
    const n = rival.board.length;
    const total = n * miniW + Math.max(0, n - 1) * gap;
    let cardX = rect.x + rect.w - 8 - total + miniW / 2;
    for (const figure of rival.board) {
      drawCard(this, this.root, {
        cx: cardX, cy: rect.y + rect.h / 2 + 8, w: miniW, h: miniH, figure, mini: true
      });
      cardX += miniW + gap;
    }

    const hit = this.add.rectangle(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w, rect.h, 0x000000, 0.001);
    hit.setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.openRival(rival.id));
    this.root.add(hit);
  }

  drawBoard(rect) {
    const p = this.run.player;
    panel(this, this.root, rect.x, rect.y, rect.w, rect.h, {
      fill: COLORS.panelDark, stroke: COLORS.goldDark, alpha: 0.79
    });
    shine(this, this.root, rect.x + rect.w/2, rect.y + 64, rect.w, 128, 0x7546cf, 0.24);
    text(this, this.root, rect.x + 10, rect.y + 6, `YOUR COURT · ${p.board.length}/7`, {
      fontSize: '7.5px', fontStyle: '700', color: cssColor(COLORS.gold)
    });
    text(this, this.root, rect.x + rect.w - 10, rect.y + 6, 'Tap a figure to inspect, sell, or reposition', {
      fontSize: '7px', color: cssColor(COLORS.muted), origin: { x: 1, y: 0 }
    });

    const innerW = rect.w - 16;
    const gap = 4;
    const cardW = Math.min(78, (innerW - gap * 6) / 7);
    const cardH = 86;
    const totalW = cardW * 7 + gap * 6;
    const startX = rect.x + (rect.w - totalW) / 2 + cardW / 2;
    const cardY = rect.y + 22 + cardH / 2;

    for (let i = 0; i < 7; i += 1) {
      const cx = startX + i * (cardW + gap);
      const figure = p.board[i];
      if (figure) {
        const isSelected = this.selected?.type === 'board' && this.selected.uid === figure.uid;
        drawCard(this, this.root, {
          cx, cy: cardY, w: cardW, h: cardH, figure, selected: isSelected,
          arrive: this.arrival === figure.uid,
          onClick: () => this.selectBoard(figure.uid)
        });
        if (this.arrival === figure.uid) {
          burst(this, this.root, cx, cardY, COLORS.goldLight);
          this.arrival = null;
        }
      } else {
        panel(this, this.root, cx - cardW / 2, cardY - cardH / 2, cardW, cardH, {
          fill: 0x08091e, stroke: 0x514565, radius: 5, alpha: 0.58
        });
        icon(this, this.root, cx, cardY, 'crown', 18, 0x584966);
      }
    }
  }

  drawDetail(rect) {
    const p = this.run.player;
    panel(this, this.root, rect.x, rect.y, rect.w, rect.h, {
      fill: COLORS.panelDark, stroke: 0x2a364a, radius: 10
    });
    const sel = this.selected;

    if (!sel) {
      text(this, this.root, rect.x + 12, rect.y + 9, this.coarse ? 'Select an offer below, then tap the cart to recruit.' : 'Select a Court offer or press Tab to inspect your figures.', {
        fontSize: '9px', color: cssColor(COLORS.muted)
      });
      text(this, this.root, rect.x + 12, rect.y + 27, this.coarse ? 'Refresh   ·   Freeze   ·   Decree   ·   Ascend   ·   Battle' : 'Refresh (R) · Freeze (F) · Decree (D) · Ascend (A) · Battle (Space)', {
        fontSize: '8px', color: cssColor(COLORS.faint)
      });
      text(this, this.root, rect.x + 12, rect.y + 42, this.coarse ? 'Recruit a figure first, then use crossed swords to end your turn.' : '1–6 select Court · E Archive · B buy/cast · S sell · ←/→ move · Esc clear', {
        fontSize: '7.5px', color: cssColor(COLORS.faint)
      });
      return;
    }

    if (sel.type === 'board') {
      const figure = p.board.find((entry) => entry.uid === sel.uid);
      if (!figure) return;
      const index = p.board.indexOf(figure);
      const leftW = rect.w - 166;
      text(this, this.root, rect.x + 10, rect.y + 6, figure.name, {
        fontSize: '10px', fontStyle: '700', color: cssColor(COLORS.ink)
      });
      const renown = figure.legend ? ' · Legend' : (figure.renown > 0 ? ` · Renown ${figure.renown}/3` : '');
      text(this, this.root, rect.x + 10, rect.y + 20, `Era ${figure.era} · ${figure.atk}/${figure.hp} · ${figure.callings.map((c) => CALLINGS[c]?.name).join(' / ')}${renown}`, {
        fontSize: '7.5px', color: cssColor(COLORS.muted), wordWrap: leftW
      });
      text(this, this.root, rect.x + 10, rect.y + 34, figure.text, {
        fontSize: '8.2px', color: cssColor(COLORS.ink), wordWrap: leftW, lineSpacing: -1
      });

      const gain = sellGain(this.run, figure);
      const rightX = rect.x + rect.w - 150;
      const by = rect.y + 33;
      button(this, this.root, {
        x: rightX + 16, y: by, w: 32, h: 30, iconName: 'chevron-left', iconColor: COLORS.ink,
        fill: COLORS.panelLight, stroke: 0x3a4a63, radius: 8,
        disabled: index === 0, onClick: () => this.doMove(-1)
      });
      button(this, this.root, {
        x: rightX + 70, y: by, w: 68, h: 30, iconName: 'coins', iconColor: COLORS.goldLight,
        fill: 0x2c2416, stroke: COLORS.gold, radius: 8,
        onClick: () => this.doSellSelected()
      });
      text(this, this.root, rightX + 70, by + 21, `+${gain}`, {
        fontSize: '7px', fontStyle: '700', color: cssColor(COLORS.goldLight), origin: 0.5
      });
      button(this, this.root, {
        x: rightX + 124, y: by, w: 32, h: 30, iconName: 'chevron-right', iconColor: COLORS.ink,
        fill: COLORS.panelLight, stroke: 0x3a4a63, radius: 8,
        disabled: index === p.board.length - 1, onClick: () => this.doMove(1)
      });
      return;
    }

    if (sel.type === 'shop') {
      const figure = p.shop[sel.index];
      if (!figure) return;
      const cost = figureCost(this.run);
      const canBuy = p.authority >= cost && (p.board.length < MAX_BOARD || canTriple(p.board, figure.cardId));
      const leftW = rect.w - 106;
      let blockReason = '';
      if (p.authority < cost) blockReason = ' · Not enough Authority';
      else if (p.board.length >= MAX_BOARD && !canTriple(p.board, figure.cardId)) blockReason = ' · Court full';
      text(this, this.root, rect.x + 10, rect.y + 6, figure.name, {
        fontSize: '10px', fontStyle: '700', color: cssColor(COLORS.ink)
      });
      text(this, this.root, rect.x + 10, rect.y + 20, `Era ${figure.era} · ${figure.atk}/${figure.hp} · Cost ${cost} Authority${blockReason}`, {
        fontSize: '7.8px', color: cssColor(blockReason ? COLORS.red : COLORS.muted)
      });
      text(this, this.root, rect.x + 10, rect.y + 34, figure.text, {
        fontSize: '8.2px', color: cssColor(COLORS.ink), wordWrap: leftW, lineSpacing: -1
      });
      button(this, this.root, {
        x: rect.x + rect.w - 48, y: rect.y + 34, w: 76, h: 34, iconName: 'shopping-cart',
        iconColor: canBuy ? COLORS.goldLight : COLORS.faint,
        fill: canBuy ? 0x2c2416 : COLORS.panelDark,
        stroke: canBuy ? COLORS.gold : 0x2b3446,
        disabled: !canBuy, onClick: () => this.doBuyFigure(sel.index)
      });
      return;
    }

    if (sel.type === 'edict') {
      const edict = p.edictOffer;
      if (!edict) return;
      const cost = edictCost(this.run, edict);
      const legal = canCastEdict(this.run, edict);
      const canBuy = legal && p.authority >= cost;
      const leftW = rect.w - 106;
      const blockReason = !legal ? ' · No legal target' : (p.authority < cost ? ' · Not enough Authority' : '');
      text(this, this.root, rect.x + 10, rect.y + 6, edict.name, {
        fontSize: '10px', fontStyle: '700', color: cssColor(COLORS.ink)
      });
      text(this, this.root, rect.x + 10, rect.y + 20, `Archive Edict · Cost ${cost} Authority${blockReason}`, {
        fontSize: '7.8px', color: cssColor(blockReason ? COLORS.red : COLORS.muted)
      });
      text(this, this.root, rect.x + 10, rect.y + 34, edict.text, {
        fontSize: '8.2px', color: cssColor(COLORS.ink), wordWrap: leftW, lineSpacing: -1
      });
      button(this, this.root, {
        x: rect.x + rect.w - 48, y: rect.y + 34, w: 76, h: 34, iconName: 'scroll-text',
        iconColor: canBuy ? COLORS.purple : COLORS.faint,
        fill: canBuy ? 0x23213a : COLORS.panelDark,
        stroke: canBuy ? 0x6d72c9 : 0x2b3446,
        disabled: !canBuy, onClick: () => this.doBuyEdict()
      });
    }
  }

  drawShop(rect) {
    const p = this.run.player;
    panel(this, this.root, rect.x, rect.y, rect.w, rect.h, {
      fill: p.frozen ? 0x143853 : COLORS.panel, stroke: p.frozen ? 0x86e6ff : 0x846237, alpha: 0.96
    });
    text(this, this.root, rect.x + 10, rect.y + 6, `THE COURT · Era ${p.era}${p.frozen ? '   /   FROZEN' : ''}`, {
      fontSize: '7.5px', fontStyle: '700', color: cssColor(COLORS.gold)
    });
    text(this, this.root, rect.x + rect.w - 10, rect.y + 6, `Figure cost ${figureCost(this.run)}`, {
      fontSize: '7.5px', color: cssColor(COLORS.muted), origin: { x: 1, y: 0 }
    });

    const slots = p.shop.length;
    const innerW = rect.w - 16;
    const gap = 4;
    const cardW = Math.min(88, (innerW - gap * (slots - 1)) / slots);
    const cardH = 94;
    const totalW = slots * cardW + gap * (slots - 1);
    const startX = rect.x + (rect.w - totalW) / 2 + cardW / 2;
    const cardY = rect.y + 62;

    for (let i = 0; i < slots; i += 1) {
      const cx = startX + i * (cardW + gap);
      const figure = p.shop[i];
      if (figure) {
        const isSelected = this.selected?.type === 'shop' && this.selected.index === i;
        drawCard(this, this.root, {
          cx, cy: cardY, w: cardW, h: cardH, figure, selected: isSelected,
          showCost: figureCost(this.run), deal: this.deal && !this.modal, delay: i * 46,
          onClick: () => this.selectShop(i)
        });
      } else {
        panel(this, this.root, cx - cardW / 2, cardY - cardH / 2, cardW, cardH, {
          fill: 0x0e1522, stroke: 0x26344a, radius: 8, alpha: 0.7
        });
      }
    }

    text(this, this.root, rect.x + 10, rect.y + 120, 'ARCHIVE', {
      fontSize: '7px', fontStyle: '700', color: cssColor(COLORS.gold)
    });
    const tileX = rect.x + 60;
    const tileY = rect.y + 116;
    const tileW = rect.w - 70;
    const tileH = 44;
    const selectedEdict = this.selected?.type === 'edict';

    if (p.era < 2) {
      panel(this, this.root, tileX, tileY, tileW, tileH, {
        fill: COLORS.panelDark, stroke: 0x26344a, radius: 8
      });
      text(this, this.root, tileX + tileW / 2, tileY + tileH / 2, 'Unlocks at Era 2', {
        fontSize: '8px', color: cssColor(COLORS.faint), origin: 0.5
      });
      return;
    }

    if (!p.edictOffer) {
      panel(this, this.root, tileX, tileY, tileW, tileH, {
        fill: COLORS.panelDark, stroke: 0x26344a, radius: 8
      });
      text(this, this.root, tileX + tileW / 2, tileY + tileH / 2, 'The Archive is empty.', {
        fontSize: '8px', color: cssColor(COLORS.faint), origin: 0.5
      });
      return;
    }

    const edict = p.edictOffer;
    const cost = edictCost(this.run, edict);
    panel(this, this.root, tileX, tileY, tileW, tileH, {
      fill: selectedEdict ? 0x23213a : COLORS.panelDark,
      stroke: selectedEdict ? COLORS.goldLight : 0x6d72c9,
      strokeWidth: selectedEdict ? 2 : 1, radius: 8
    });
    icon(this, this.root, tileX + 18, tileY + 22, 'scroll-text', 16, COLORS.purple);
    text(this, this.root, tileX + 32, tileY + 5, edict.name, {
      fontSize: '9px', fontStyle: '700', color: cssColor(COLORS.ink)
    });
    text(this, this.root, tileX + tileW - 8, tileY + 6, `Cost ${cost}`, {
      fontSize: '8px', fontStyle: '700', color: cssColor(COLORS.goldLight), origin: { x: 1, y: 0 }
    });
    text(this, this.root, tileX + 32, tileY + 18, edict.text, {
      fontSize: '7.3px', color: cssColor(COLORS.muted), wordWrap: tileW - 42, lineSpacing: -1
    });
    const hit = this.add.rectangle(tileX + tileW / 2, tileY + tileH / 2, tileW, tileH, 0x000000, 0.001);
    hit.setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.selectEdict());
    this.root.add(hit);
  }

  drawActions(rect) {
    const p = this.run.player;
    panel(this, this.root, rect.x, rect.y, rect.w, rect.h, {
      fill: COLORS.panelDark, stroke: 0x2a364a, radius: 10
    });
    const innerW = rect.w - 16;
    const gap = 4;
    const btnW = (innerW - gap * 4) / 5;
    const btnH = 42;
    const cy = rect.y + rect.h / 2;
    const startX = rect.x + 8 + btnW / 2;

    const rCost = refreshCost(this.run);
    const aCost = ascendCost(this.run);
    const decreeBlocked = p.decreeUsed || p.authority < 1 || (p.leaderId !== 'zhuge' && p.board.length === 0);

    const make = (index, iconName, opts) => {
      const cx = startX + index * (btnW + gap);
      button(this, this.root, {
        x: cx, y: cy, w: btnW, h: btnH, iconName,
        iconColor: opts.iconColor, fill: opts.fill, stroke: opts.stroke,
        disabled: !!opts.disabled, selected: !!opts.selected,
        onClick: opts.onClick
      });
      if (opts.badge != null) {
        const bx = cx + btnW / 2 - 9;
        const by = cy - btnH / 2 + 9;
        const badge = this.add.circle(bx, by, 8, 0x0d1420, 1);
        badge.setStrokeStyle(1, opts.badgeColor ?? COLORS.gold, 1);
        this.root.add(badge);
        text(this, this.root, bx, by, `${opts.badge}`, {
          fontSize: '8px', fontStyle: '700',
          color: cssColor(opts.disabled ? COLORS.faint : (opts.badgeColor ?? COLORS.goldLight)),
          origin: 0.5
        });
      }
    };

    make(0, 'rotate-ccw', {
      iconColor: rCost === 0 ? 0x8ed6c8 : 0x8fc1ff,
      fill: COLORS.panelLight, stroke: COLORS.blue,
      disabled: rCost > 0 && p.authority < rCost,
      badge: rCost, badgeColor: rCost === 0 ? 0x8ed6c8 : COLORS.gold,
      onClick: () => this.doRefresh()
    });
    make(1, 'snowflake', {
      iconColor: 0x8ed6c8, fill: p.frozen ? 0x1e3a4a : COLORS.panelLight,
      stroke: p.frozen ? 0x8ed6c8 : COLORS.blue, selected: p.frozen,
      onClick: () => this.doFreeze()
    });
    make(2, 'scroll-text', {
      iconColor: COLORS.goldLight, fill: COLORS.panelLight, stroke: COLORS.gold,
      disabled: decreeBlocked, badge: 1,
      onClick: () => this.doDecree()
    });
    make(3, 'crown', {
      iconColor: aCost == null ? COLORS.faint : 0xa9adff,
      fill: COLORS.panelLight, stroke: COLORS.purple,
      disabled: aCost == null || p.authority < aCost,
      badge: aCost, badgeColor: 0xa9adff,
      onClick: () => this.doAscend()
    });
    make(4, 'swords', {
      iconColor: COLORS.goldLight, fill: 0x3a2f18, stroke: COLORS.gold,
      disabled: p.board.length === 0 || this.run.over,
      onClick: () => this.doToBattle()
    });
  }

  buildToast() {
    const w = Math.min(this.uiW - 40, 430);
    const h = 32;
    const x = (this.uiW - w) / 2;
    const y = this.designH - 84;
    panel(this, this.root, x, y, w, h, {
      fill: 0x2a2316, stroke: COLORS.gold, strokeWidth: 1, radius: 10,
      shadow: true, shadowAlpha: 0.35
    });
    text(this, this.root, this.uiW / 2, y + h / 2, this.toast, {
      fontSize: '9px', color: cssColor(COLORS.goldLight), origin: 0.5, align: 'center'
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
    this.selected = null;
    if (this.run.pendingDiscovers.length > 0) this.modal = { type: 'discover' };
    this.showToast(`${result.edict.name} is cast.`);
    if (!this.modal) burst(this, this.root, this.uiW/2, 285, 0xb898ff, 44);
  }

  doSellSelected() {
    if (this.modal || this.selected?.type !== 'board') return;
    const result = sellFigure(this.run, this.selected.uid);
    if (!result.ok) return this.showToast(result.reason);
    this.selected = null;
    this.showToast(`Sold ${result.figure.name} for +${result.gain} Authority.`);
  }

  doMove(direction) {
    if (this.modal || this.selected?.type !== 'board') return;
    if (moveFigure(this.run, this.selected.uid, direction).ok) this.render();
  }

  doRefresh() {
    if (this.modal) return;
    const result = refreshCourt(this.run);
    if (!result.ok) return this.showToast(result.reason);
    this.selected = null;
    this.deal = true;
    this.render();
  }

  doFreeze() {
    if (this.modal) return;
    const frozen = toggleFreeze(this.run);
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
    this.showToast('Decree issued for this turn.');
    burst(this, this.root, this.uiW/2, 280, COLORS.goldLight, 38);
  }

  doAscend() {
    if (this.modal) return;
    const result = ascend(this.run);
    if (!result.ok) return this.showToast(result.reason);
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
    const report = resolveRound(this.run, this.modal.setup, planId);
    this.combatSetup = null;
    this.selected = null;
    this.modal = { type: 'march' };
    this.scene.start('Battle', { run: this.run, leaderId: this.leaderId, report });
  }

  chooseDiscoverCard(cardId) {
    const result = chooseDiscover(this.run, cardId);
    if (!result.ok) return this.showToast(result.reason);
    if (this.run.pendingDiscovers.length === 0) this.modal = null;
    this.render();
  }

  chooseZhuge(choice) {
    const result = castZhugeEdict(this.run, choice.edict);
    if (!result.ok) return this.showToast(result.reason);
    this.modal = this.run.pendingDiscovers.length > 0 ? { type: 'discover' } : null;
    this.showToast(`${result.edict.name} is cast.`);
    if (!this.modal) burst(this, this.root, this.uiW/2, 285, 0xb898ff, 44);
  }

  closeModal() {
    if (!this.modal) return;
    if (['rival', 'help', 'zhuge'].includes(this.modal.type)) {
      this.modal = null;
      this.render();
    }
  }

  reportContinue() {
    if (this.modal?.type !== 'report') return;
    const report = this.modal.report;
    if (report.over) {
      this.modal = { type: 'gameOver' };
      this.render();
      return;
    }
    this.deal = !this.run.player.frozen;
    advanceRound(this.run);
    this.setField();
    this.modal = null;
    this.combatSetup = null;
    this.selected = null;
    this.toast = null;
    this.render();
    const turning = this.run.activeTurningPoint;
    const heading = `ROUND ${this.run.round}`;
    chapter(this, this.root, this.uiW/2, 300, this.uiW, heading,
      turning?.name ?? ERA_NAMES[this.run.player.era], turning ? 'flame' : 'flag',
      turning ? 0xff9860 : COLORS.goldLight);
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
    if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault?.();
    }
    const key = event.key;

    if (this.modal) {
      if (this.modal.type === 'battlePlan') {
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
        if (key === 'Enter' || key === ' ') this.reportContinue();
      } else if (this.modal.type === 'gameOver') {
        if (key === 'Enter' || key === ' ') this.gameOverRestart();
      } else if (this.modal.type === 'rival' || this.modal.type === 'help') {
        if (key === 'Escape' || key === 'Esc' || key === 'Enter' || key === ' ') this.closeModal();
      }
      return;
    }

    if (key === 'Tab') {
      event.preventDefault();
      const board = this.run.player.board;
      if (board.length) this.selectBoard(board[(board.findIndex(f => f.uid === this.selected?.uid)+1)%board.length].uid);
      return;
    }
    if (['j','k','l'].includes(key)) return this.openRival(this.run.rivals['jkl'.indexOf(key)].id);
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
    else if (key === 'Escape' || key === 'Esc') {
      if (this.selected) {
        this.selected = null;
        this.render();
      }
    } else if (['1', '2', '3', '4', '5', '6'].includes(key)) {
      this.selectShop(Number(key) - 1);
    }
  }
}

function shortLeaderName(leaderId) {
  const names = {
    napoleon: 'Napoleon',
    zhuge: 'Zhuge Liang',
    netanyahu: 'Netanyahu',
    cleopatra: 'Cleopatra VII',
    lincoln: 'Lincoln',
    joan: 'Joan of Arc'
  };
  return names[leaderId] || leaderId;
}

function sellGain(game, figure) {
  let gain = figure.legend ? 3 : 1;
  if (game.activeTurningPoint?.id === 'revolution') gain += 1;
  return gain;
}
