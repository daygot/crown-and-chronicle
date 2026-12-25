// Small UI helpers shared by the menu and game scenes.

import { CALLINGS } from '../data/cards.js';

export const FONT_BODY = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';

export const COLORS = {
  bg: 0x090b1e,
  panel: 0x151831,
  panelLight: 0x212342,
  panelDark: 0x0c0e24,
  ink: 0xfff6e4,
  muted: 0xc2c3de,
  faint: 0x9399b8,
  gold: 0xf5bd60,
  goldLight: 0xffe3a0,
  goldDark: 0xa16a39,
  red: 0xf46a68,
  redDark: 0x7a2a2a,
  green: 0x4f9a6b,
  greenDark: 0x27513a,
  blue: 0x4f7fb5,
  purple: 0x6d72c9
};

export function cssColor(color) {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function panel(scene, root, x, y, w, h, opts = {}) {
  const g = scene.add.graphics();
  const radius = Math.min(opts.radius ?? 5, 5);
  if (opts.shadow) {
    g.fillStyle(0x000000, opts.shadowAlpha ?? 0.28);
    g.fillRoundedRect(x + 2, y + 3, w, h, radius);
  }
  g.fillStyle(opts.fill ?? COLORS.panel, opts.alpha ?? 1);
  g.fillRoundedRect(x, y, w, h, radius);
  if (opts.stroke != null) {
    g.lineStyle(opts.strokeWidth ?? 1, opts.stroke, opts.strokeAlpha ?? 1);
    g.strokeRoundedRect(x, y, w, h, radius);
  }
  if (h > 32 && w >= 90) {
    g.lineStyle(1, 0xffe6b7, 0.14);
    g.lineBetween(x + radius, y + 2, x + w - radius, y + 2);
    g.lineStyle(2, 0x030619, 0.55);
    g.lineBetween(x + radius, y + h - 2, x + w - radius, y + h - 2);
  }
  root.add(g);
  return g;
}

export function text(scene, root, x, y, value, style = {}) {
  const textStyle = {
    fontFamily: style.fontFamily ?? FONT_BODY,
    fontSize: style.fontSize ?? '12px',
    fontStyle: style.fontStyle ?? 'normal',
    color: style.color ?? cssColor(COLORS.ink),
    align: style.align ?? 'left',
    lineSpacing: style.lineSpacing ?? 0,
    resolution: 2,
    letterSpacing: style.letterSpacing ?? 0,
    stroke: style.stroke ?? '#080817',
    strokeThickness: style.strokeThickness ?? 0
  };
  if (style.wordWrap) textStyle.wordWrap = { width: style.wordWrap };
  const t = scene.add.text(x, y, value, textStyle);
  if (style.origin != null) {
    if (typeof style.origin === 'object') t.setOrigin(style.origin.x, style.origin.y);
    else t.setOrigin(style.origin);
  }
  if (style.alpha != null) t.setAlpha(style.alpha);
  if (style.maxLines) t.setMaxLines(style.maxLines);
  root.add(t);
  return t;
}

export function icon(scene, root, x, y, name, size = 16, tint = COLORS.ink) {
  const key = `icon-${name}`;
  if (!scene.textures.exists(key)) return null;
  const img = scene.add.image(x, y, key);
  img.setDisplaySize(size, size);
  if (tint != null) img.setTint(tint);
  root.add(img);
  return img;
}

export function button(scene, root, opts) {
  const {
    x, y, w, h, label = '', iconName = null, onClick, disabled = false,
    fill = COLORS.panelLight, stroke = COLORS.faint, textColor = COLORS.ink,
    iconColor = null, fontSize = 11, radius = 10, selected = false
  } = opts;
  const bgFill = disabled ? COLORS.panelDark : fill;
  const bgStroke = selected ? COLORS.goldLight : (disabled ? 0x2c3748 : stroke);
  const strokeWidth = selected ? 2 : 1;

  const r = Math.min(5, radius);
  const left = x - w / 2, top = y - h / 2;
  const g = scene.add.graphics();
  g.fillStyle(0x030417, 0.65).fillRoundedRect(left, top + 3, w, h, r);
  g.fillStyle(bgFill, 1).fillRoundedRect(left, top, w, h, r);
  g.lineStyle(strokeWidth, bgStroke, 1).strokeRoundedRect(left, top, w, h, r);
  if (!disabled) {
    g.fillGradientStyle(bgStroke, bgStroke, bgFill, bgFill, 0.27, 0.27, 0, 0);
    g.fillRect(left + 2, top + 2, w - 4, h - 4);
    g.lineStyle(1, 0xffefb8, 0.42).lineBetween(left + r, top + 2, left + w - r, top + 2);
  }
  root.add(g);

  const color = disabled ? COLORS.faint : textColor;
  let labelObj = null;
  let iconObj = null;
  const iconSize = Math.max(10, Math.min(18, h - 8, w - 8));

  if (label) {
    labelObj = scene.add.text(0, 0, label, {
      fontFamily: FONT_BODY,
      fontSize: `${fontSize}px`,
      fontStyle: '600',
      color: cssColor(color),
      align: 'center'
    }).setOrigin(0.5);
    root.add(labelObj);
  }

  if (iconName) {
    const key = `icon-${iconName}`;
    if (scene.textures.exists(key)) {
      iconObj = scene.add.image(0, 0, key);
      iconObj.setDisplaySize(iconSize, iconSize);
      iconObj.setTint(disabled ? COLORS.faint : (iconColor ?? color));
      root.add(iconObj);
    }
  }

  if (labelObj && iconObj) {
    const gap = 6;
    const total = iconSize + gap + labelObj.width;
    const start = x - total / 2;
    iconObj.setPosition(start + iconSize / 2, y);
    labelObj.setPosition(start + iconSize + gap + labelObj.width / 2, y);
  } else if (labelObj) {
    labelObj.setPosition(x, y);
  } else if (iconObj) {
    iconObj.setPosition(x, y);
  }

  if (!disabled && onClick) {
    const hit = scene.add.rectangle(x, y, w, h, bgStroke, 0.001);
    hit.setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => hit.setAlpha(0.18));
    hit.on('pointerout', () => hit.setAlpha(0.001));
    hit.on('pointerdown', () => onClick());
    root.add(hit);
  }

  return { x, y, w, h, disabled };
}

// Compact card used on the board, in the shop, and as a mini rival-preview tile.
export function drawCard(scene, root, opts) {
  const frame = scene.add.container(opts.cx, opts.cy);
  root.add(frame);
  const face = scene.add.container();
  frame.add(face);
  root = face;
  const cx = 0, cy = 0;
  const {
    w, h, figure, selected = false, onClick = null, mini = false,
    showCost = null, dim = false
  } = opts;
  if (!figure) return;

  const primary = CALLINGS[figure.callings?.[0]] || CALLINGS.sage;
  const borderColor = figure.legend ? COLORS.goldLight : (selected ? COLORS.goldLight : primary.color);
  const borderWidth = selected || figure.legend ? 2 : 1;

  const g = scene.add.graphics();
  if (!mini) {
    g.fillStyle(0x000000, 0.22);
    g.fillRoundedRect(cx - w / 2 + 1, cy - h / 2 + 2, w, h, 8);
  }
  g.fillStyle(dim ? COLORS.panelDark : 0x172132, 1);
  g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, mini ? 5 : 8);
  g.lineStyle(borderWidth, borderColor, 1);
  g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, mini ? 5 : 8);
  const top = -h/2, left = -w/2;
  if (!mini) {
    g.fillGradientStyle(primary.color, primary.color, 0x172132, 0x172132, 0.68, 0.68, 0, 0);
    g.fillRect(left+3,top+3,w-6,h*0.74);
    g.lineStyle(1, borderColor, 0.58).strokeRect(left+3,top+3,w-6,h-6);
    g.fillStyle(selected || figure.legend ? COLORS.goldLight : primary.light);
    for (const d of [-1,1]) {
      g.fillTriangle(d*(w/2-2),top+2,d*(w/2-12),top+2,d*(w/2-2),top+12);
    }
  }
  root.add(g);

  const portraitKey = `portrait-${figure.cardId}`;
  if (scene.textures.exists(portraitKey)) {
    if (mini) {
      const size = Math.min(w - 4, h - 12);
      const img = scene.add.image(cx, cy - 5, portraitKey).setDisplaySize(size, size);
      if (dim) img.setAlpha(0.5);
      root.add(img);
      const stat = scene.add.text(cx, cy + h / 2 - 7, `${figure.atk}/${figure.hp}`, {
        fontFamily: FONT_BODY, fontSize: '7px', fontStyle: '700',
        color: cssColor(COLORS.ink), backgroundColor: cssColor(0x0d1420),
        padding: { left: 2, right: 2, top: 0, bottom: 0 }
      }).setOrigin(0.5);
      root.add(stat);
    } else {
      const size = Math.min(w - 10, h * 0.45);
      const img = scene.add.image(cx, cy - h * 0.16, portraitKey).setDisplaySize(size, size);
      if (dim) img.setAlpha(0.55);
      root.add(img);

      // Name.
      const nameSize = Math.max(7, Math.min(9.5, w * 0.145));
      const name = scene.add.text(cx, cy + h * 0.065, figure.name, {
        resolution: 2,
        fontFamily: FONT_BODY,
        fontSize: `${nameSize}px`,
        fontStyle: '700',
        color: cssColor(dim ? COLORS.faint : COLORS.ink),
        align: 'center',
        wordWrap: { width: w - 4 },
        lineSpacing: -1
      }).setOrigin(0.5, 0);
      if (name.width > w-4 || name.height > h*0.21) {
        name.setScale(Math.min((w-4)/name.width, h*0.21/name.height));
      }
      root.add(name);

      // Attack and health pills.
      const pillW = Math.max(16, Math.min(24, w * 0.38));
      const pillH = Math.max(13, Math.min(17, h * 0.18));
      const pillY = cy + h / 2 - pillH / 2 - 4;
      const atkX = cx - w / 2 + pillW / 2 + 3;
      const hpX = cx + w / 2 - pillW / 2 - 3;

      const pg = scene.add.graphics();
      pg.fillStyle(COLORS.redDark, 1);
      pg.fillRoundedRect(atkX - pillW / 2, pillY - pillH / 2, pillW, pillH, 5);
      pg.lineStyle(1, COLORS.red, 1);
      pg.strokeRoundedRect(atkX - pillW / 2, pillY - pillH / 2, pillW, pillH, 5);
      pg.fillStyle(COLORS.greenDark, 1);
      pg.fillRoundedRect(hpX - pillW / 2, pillY - pillH / 2, pillW, pillH, 5);
      pg.lineStyle(1, COLORS.green, 1);
      pg.strokeRoundedRect(hpX - pillW / 2, pillY - pillH / 2, pillW, pillH, 5);
      root.add(pg);

      const statSize = Math.max(8, Math.min(11, pillH * 0.72));
      const atk = scene.add.text(atkX, pillY, `${figure.atk}`, {
        fontFamily: FONT_BODY, fontSize: `${statSize}px`, fontStyle: '700',
        color: cssColor(COLORS.ink)
      }).setOrigin(0.5);
      const hp = scene.add.text(hpX, pillY, `${figure.hp}`, {
        fontFamily: FONT_BODY, fontSize: `${statSize}px`, fontStyle: '700',
        color: cssColor(COLORS.ink)
      }).setOrigin(0.5);
      root.add(atk);
      root.add(hp);
    }
  }

  if (!mini) {
    // Era badge top-right.
    const eraBadge = scene.add.text(cx + w / 2 - 8, cy - h / 2 + 8, `${figure.era}`, {
      fontFamily: FONT_BODY, fontSize: '8px', fontStyle: '700',
      color: cssColor(COLORS.goldLight)
    }).setOrigin(0.5);
    root.add(eraBadge);

    // Cost badge top-left for shop cards.
    if (showCost != null) {
      const costBg = scene.add.circle(cx - w / 2 + 9, cy - h / 2 + 9, 8, 0x2a2112, 1);
      costBg.setStrokeStyle(1, COLORS.gold, 1);
      root.add(costBg);
      const costText = scene.add.text(cx - w / 2 + 9, cy - h / 2 + 9, `${showCost}`, {
        fontFamily: FONT_BODY, fontSize: '9px', fontStyle: '700',
        color: cssColor(COLORS.goldLight)
      }).setOrigin(0.5);
      root.add(costText);
    } else if (figure.legend) {
      icon(scene, root, cx - w / 2 + 9, cy - h / 2 + 9, 'crown', 12, COLORS.goldLight);
    } else if (figure.renown > 0) {
      // Renown pips.
      const pg = scene.add.graphics();
      for (let i = 0; i < 3; i += 1) {
        const filled = i < figure.renown;
        pg.fillStyle(filled ? COLORS.goldLight : 0x3a4355, 1);
        pg.fillCircle(cx - w / 2 + 8 + i * 5, cy - h / 2 + 9, 1.8);
      }
      root.add(pg);
    }
  }

  if (onClick) {
    const hit = scene.add.rectangle(cx, cy, w, h, primary.light, 0.001);
    hit.setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => hit.setAlpha(0.12));
    hit.on('pointerout', () => hit.setAlpha(0.001));
    hit.on('pointerdown', () => onClick());
    root.add(hit);
  }
  if (!scene.reduced && (opts.deal || opts.arrive)) {
    face.setScale(opts.arrive ? 1.35 : 0.05, 1).setY(opts.arrive ? 35 : 9).setAlpha(0.15);
    scene.tweens.add({targets:face, scaleX:1, y:0, alpha:1, duration:280, delay:opts.delay ?? 0, ease:'Back.easeOut'});
  }
  return frame;
}
