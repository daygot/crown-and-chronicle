// Title and leader-select screen.

import { LEADERS, CALLINGS } from '../data/cards.js';
import { registerIcons } from '../icons.js';
import { ICON_NAMES, registerPortraits } from '../sprites/portraits.js';
import {
  panel, text, icon, COLORS, FONT_DISPLAY, cssColor
} from '../ui/widgets.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  preload() {
    registerIcons(this, ICON_NAMES);
    registerPortraits(this);
  }

  create() {
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.bg = this.add.graphics().setDepth(0);
    this.bgCrown = this.add.image(0, 0, 'icon-crown').setDepth(1).setAlpha(0.045);
    this.root = this.add.container(0, 0).setDepth(5);
    this.starting = false;
    this.leaders = shuffle(LEADERS).slice(0, 3);
    this.coarse = window.matchMedia('(any-pointer: coarse)').matches;

    this.input.keyboard.on('keydown', this.onKey, this);
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      this.input.keyboard.off('keydown', this.onKey, this);
      this.scale.off('resize', this.layout, this);
    });

    this.layout();
  }

  layout() {
    const width = this.scale.gameSize.width;
    const height = this.scale.gameSize.height;
    if (!width || !height) return;

    this.drawBackground(width, height);
    this.build(width, height);
  }

  drawBackground(width, height) {
    const g = this.bg;
    g.clear();
    g.fillStyle(COLORS.bg, 1);
    g.fillRect(0, 0, width, height);
    g.fillStyle(0x14233a, 0.7);
    g.fillCircle(width * 0.88, height * 0.08, Math.max(180, width * 0.4));
    g.fillStyle(0x2a1f1a, 0.55);
    g.fillCircle(width * 0.08, height * 0.92, Math.max(200, width * 0.45));
    g.fillStyle(0x1b2c45, 0.35);
    g.fillCircle(width * 0.15, height * 0.18, Math.max(120, width * 0.22));

    g.lineStyle(1, 0x2b3d59, 0.22);
    const step = Math.max(36, Math.min(64, width / 10));
    for (let x = -height; x < width + height; x += step) {
      g.lineBetween(x, 0, x + height * 0.55, height);
    }
    for (let y = 0; y < height; y += step) {
      g.lineBetween(0, y, width, y);
    }

    if (this.bgCrown) {
      this.bgCrown.setPosition(width / 2, height / 2);
      const size = Math.min(width, height) * 0.72;
      this.bgCrown.setDisplaySize(size, size);
    }
  }

  build(width, height) {
    this.root.removeAll(true);
    const uiW = Math.min(width - 20, 860);
    const designH = 686;
    const scale = Math.min(1, (height - 12) / designH);
    const rootX = (width - uiW * scale) / 2;
    const rootY = (height - designH * scale) / 2;
    this.root.setPosition(rootX, rootY);
    this.root.setScale(scale);

    const cx = uiW / 2;

    // Header.
    icon(this, this.root, cx, 20, 'crown', 30, COLORS.gold);
    text(this, this.root, cx, 54, 'CROWN & CHRONICLE', {
      fontFamily: FONT_DISPLAY,
      fontSize: uiW > 600 ? '34px' : '27px',
      fontStyle: '700',
      color: cssColor(COLORS.goldLight),
      origin: 0.5
    });
    text(this, this.root, cx, 82, 'An auto-battler of leaders, legends, and long games', {
      fontSize: uiW > 600 ? '13px' : '11px',
      color: cssColor(COLORS.muted),
      origin: 0.5
    });
    text(this, this.root, cx, 108,
      'Build a Court. Spend Authority. Ascend through Eras. Outlast three rival sovereigns.',
      {
        fontSize: '10px',
        color: cssColor(COLORS.ink),
        origin: 0.5,
        align: 'center',
        wordWrap: uiW - 40
      }
    );

    text(this, this.root, cx, 134, 'CHOOSE YOUR LEADER', {
      fontSize: '11px',
      fontStyle: '700',
      color: cssColor(COLORS.gold),
      origin: 0.5
    });
    text(this, this.root, cx, 150, this.coarse ? 'Tap a leader to begin' : 'Click a leader or press 1–3', {
      fontSize: '9px',
      color: cssColor(COLORS.muted),
      origin: 0.5
    });

    const cardX = 8;
    const cardW = uiW - 16;
    const cardH = 160;
    const gap = 8;
    let y = 164;

    this.leaders.forEach((leader, index) => {
      this.drawLeaderCard(leader, index, cardX, y, cardW, cardH);
      y += cardH + gap;
    });

    text(this, this.root, cx, 674, 'Prototype · Single-player table · 3 AI rivals · 6 Eras · 6 Leaders', {
      fontSize: '8px',
      color: cssColor(COLORS.faint),
      origin: 0.5
    });
  }

  drawLeaderCard(leader, index, x, y, w, h) {
    const primary = CALLINGS[leader.callings[0]] || CALLINGS.sage;
    const secondary = CALLINGS[leader.callings[1]] || primary;
    panel(this, this.root, x, y, w, h, {
      fill: COLORS.panelLight,
      stroke: primary.color,
      strokeAlpha: 0.85,
      strokeWidth: 1,
      radius: 12,
      shadow: true,
      shadowAlpha: 0.25
    });

    // Portrait frame.
    panel(this, this.root, x + 14, y + 20, 78, 78, {
      fill: 0x0e1624,
      stroke: primary.color,
      strokeAlpha: 0.9,
      radius: 10
    });
    if (this.textures.exists(`portrait-${leader.id}`)) {
      const img = this.add.image(x + 53, y + 59, `portrait-${leader.id}`).setDisplaySize(68, 68);
      this.root.add(img);
    }

    // Calling pips.
    const iconX = x + 14 + 39;
    const iconY = y + 110;
    icon(this, this.root, iconX - 8, iconY, primary.icon, 13, primary.light);
    icon(this, this.root, iconX + 8, iconY, secondary.icon, 13, secondary.light);

    const textX = x + 106;
    const textW = w - 122;

    text(this, this.root, textX, y + 12, leader.name, {
      fontFamily: FONT_DISPLAY,
      fontSize: w > 600 ? '17px' : '15px',
      fontStyle: '700',
      color: cssColor(COLORS.ink)
    });
    text(this, this.root, textX, y + 32, leader.title, {
      fontSize: '9px',
      fontStyle: 'italic',
      color: cssColor(COLORS.muted)
    });

    const callingNames = leader.callings
      .map((key) => CALLINGS[key]?.name || key)
      .join(' · ');
    text(this, this.root, textX, y + 48, callingNames.toUpperCase(), {
      fontSize: '8px',
      fontStyle: '700',
      color: cssColor(primary.light)
    });

    text(this, this.root, textX, y + 64, 'LEGACY', {
      fontSize: '7px',
      fontStyle: '700',
      color: cssColor(COLORS.gold)
    });
    text(this, this.root, textX, y + 74, leader.legacy, {
      fontSize: '8.5px',
      color: cssColor(COLORS.ink),
      wordWrap: textW,
      lineSpacing: -1
    });

    text(this, this.root, textX, y + 114, 'DECREE', {
      fontSize: '7px',
      fontStyle: '700',
      color: cssColor(COLORS.gold)
    });
    text(this, this.root, textX, y + 124, leader.decree, {
      fontSize: '8.5px',
      color: cssColor(COLORS.ink),
      wordWrap: textW,
      lineSpacing: -1
    });

    // Number badge.
    const badge = this.add.circle(x + w - 18, y + 18, 11, 0x0e1624, 1);
    badge.setStrokeStyle(1, COLORS.gold, 1);
    this.root.add(badge);
    text(this, this.root, x + w - 18, y + 18, `${index + 1}`, {
      fontSize: '11px', fontStyle: '700', color: cssColor(COLORS.goldLight), origin: 0.5
    });

    const hit = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x000000, 0.001);
    hit.setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => this.choose(leader));
    this.root.add(hit);
  }

  choose(leader) {
    if (this.starting) return;
    this.starting = true;
    this.scene.start('Game', { leaderId: leader.id });
  }

  onKey(event) {
    if (event.key === '1') this.choose(this.leaders[0]);
    else if (event.key === '2') this.choose(this.leaders[1]);
    else if (event.key === '3') this.choose(this.leaders[2]);
    else if (event.key === 'Enter' || event.key === ' ') this.choose(this.leaders[0]);
  }
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
