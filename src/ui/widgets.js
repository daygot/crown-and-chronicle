// Small UI helpers shared by the menu and game scenes.

import { CALLINGS } from '../data/cards.js';

export const FONT_BODY = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';

export const COLORS = {
  bg: 0x090b1e,
  panel: 0x121934,
  panelLight: 0x1a213f,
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
    g.fillGradientStyle(0xffde9a,0xffde9a,0x080d24,0x080d24,.08,.08,0,0).fillRect(x+2,y+2,w-4,h*.55);
    g.lineStyle(1, 0xffe6b7, 0.26);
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

  if (selected && w>75) {
    g.lineStyle(1,COLORS.goldLight,.38).strokeRoundedRect(left+4,top+4,w-8,h-8,2);
    for (const d of [-1,1]) {
      const dx=x+d*(w/2-4);
      g.fillStyle(COLORS.goldLight).fillTriangle(dx,y-5,dx,y+5,dx-d*5,y);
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
    hit.on('pointerover', () => hit.setAlpha(0.15));
    hit.on('pointerout', () => hit.setAlpha(0.001));
    hit.on('pointerdown', onClick);
    root.add(hit);
  }

  return { x, y, w, h, disabled };
}

// ── Floating tooltips ───────────────────────────────────────────────────────
// initTip() prepares one layer per render. show() builds only the active tip,
// so nothing is drawn while the pointer is elsewhere.

export function initTip(scene, root, uiW, designH) {
  const layer = scene.add.container(0, 0);
  root.add(layer);
  let owner = null;
  scene.tip = {
    show(content, rect, opts = {}) {
      if (scene.modal || (scene.selected && !opts.pinned)) return;
      layer.removeAll(true);
      root.bringToTop(layer);
      owner = rect;
      drawTip(scene, layer, content, rect, opts, uiW, designH);
    },
    hide(rect) {
      if (rect && owner !== rect) return;
      layer.removeAll(true);
      owner = null;
    }
  };
  return scene.tip;
}

// Action icons commit only on a matching touch release. A hold, slide off
// the icon, or redraw cancels the action. Card selection is always immediate.
export function attachTip(scene, target, content, rect, opts = {}) {
  let timer = null;
  let finger = null;
  const cancel = () => {
    timer?.remove();
    timer = null;
    finger = null;
  };
  const show = () => scene.tip.show(content, rect, opts);
  target.on('pointerover', pointer => {
    if (!pointer.wasTouch) show();
  });
  target.on('pointerout', pointer => {
    cancel();
    if (!pointer.wasTouch && !scene.selected) scene.tip.hide(rect);
  });
  target.once('destroy', cancel);
  target.on('pointerdown', pointer => {
    cancel();
    if (!opts.action) {
      if (scene.selected) scene.clearSelection();
      if (!scene.selected) show();
    } else if (!pointer.wasTouch || opts.select) {
      opts.action();
    } else {
      finger = pointer;
      timer = scene.time.delayedCall(420, () => {
        finger = null;
        timer = null;
        if (scene.selected) scene.clearSelection();
        scene.tip.show(content, rect, opts);
      });
    }
  });
  target.on('pointerup', pointer => {
    if (pointer !== finger) return;
    cancel();
    opts.action();
  });
}

function drawTip(scene, layer, content, rect, opts, uiW, designH) {
  const data = typeof content === 'string' ? { body: content } : content;
  const maxW = Math.min(opts.maxWidth ?? 250, uiW - 12);
  const wrap = maxW - 24;
  const rows = [];
  if (data.title) rows.push({ value: data.title, display: true, size: 14, bold: true, color: COLORS.goldLight, gap: 3 });
  if (data.meta) rows.push({ value: data.meta, size: 10, color: data.metaColor ?? COLORS.muted, gap: 5 });
  if (data.body) rows.push({ value: data.body, size: 10.5, color: COLORS.ink, gap: 5 });
  if (data.note) rows.push({ value: data.note, size: 9.5, bold: true, color: data.noteColor ?? COLORS.gold, gap: 0 });
  if (!rows.length) return;

  const items = rows.map((row) => {
    const t = scene.add.text(0, 0, row.value, {
      fontFamily: row.display ? FONT_DISPLAY : FONT_BODY,
      fontSize: `${row.size}px`,
      fontStyle: row.bold ? '700' : 'normal',
      color: cssColor(row.color),
      align: 'center',
      wordWrap: { width: wrap, useAdvancedWrap: true },
      lineSpacing: 2,
      resolution: 2
    }).setOrigin(0.5, 0);
    layer.add(t);
    return { t, row };
  });

  const w = Math.min(maxW, Math.max(opts.actions ? 180 : 88, ...items.map(({ t }) => t.width)) + 24);
  let h = 16;
  for (const { t, row } of items) h += t.height + row.gap;
  if (opts.actions) h += 50;
  const gap = 9;
  let above = opts.side !== 'below';
  let top = above ? rect.y - gap - h : rect.y + rect.h + gap;
  if (above && top < 4) {
    above = false;
    top = rect.y + rect.h + gap;
  }
  if (!above && top + h > designH - 4) {
    above = true;
    top = rect.y - gap - h;
  }
  top = Phaser.Math.Clamp(top, 4, Math.max(4, designH - h - 4));
  const left = Phaser.Math.Clamp(rect.x - w / 2, 6, Math.max(6, uiW - w - 6));
  const cx = left + w / 2;

  const g = scene.add.graphics();
  g.fillStyle(0x040516, 0.68).fillRoundedRect(left, top + 3, w, h, 7);
  g.fillStyle(0x10132b, 0.985).fillRoundedRect(left, top, w, h, 7);
  g.lineStyle(1, 0xc9954e, 0.95).strokeRoundedRect(left, top, w, h, 7);
  g.lineStyle(1, 0xffe3a0, 0.16).lineBetween(left + 8, top + 2, left + w - 8, top + 2);
  const ax = rect.x;
  if (opts.arrow !== false && ax >= left + 10 && ax <= left + w - 10) {
    g.fillStyle(0x10132b, 0.985);
    if (above) {
      g.fillTriangle(ax - 6, top + h - 1, ax + 6, top + h - 1, ax, top + h + 7);
      g.lineStyle(1, 0xc9954e, 0.95);
      g.lineBetween(ax - 6, top + h, ax, top + h + 7);
      g.lineBetween(ax, top + h + 7, ax + 6, top + h);
    } else {
      g.fillTriangle(ax - 6, top + 1, ax + 6, top + 1, ax, top - 7);
      g.lineStyle(1, 0xc9954e, 0.95);
      g.lineBetween(ax - 6, top, ax, top - 7);
      g.lineBetween(ax, top - 7, ax + 6, top);
    }
  }
  layer.add(g);
  layer.sendToBack(g);

  if (opts.actions) {
    const backdrop = scene.add.rectangle(cx, top+h/2, w, h, 0, 0.001).setInteractive();
    layer.add(backdrop);
    opts.actions.forEach((action, i) => {
      button(scene, layer, {
        x: cx + (i - (opts.actions.length - 1)/2)*58, y: top+h-29,
        w: opts.actions.length === 1 ? 88 : 50, h: 40,
        fill: 0x49331f, stroke: COLORS.gold, iconColor: COLORS.goldLight, ...action
      });
    });
  }
  let cursor = top + 9;
  for (const { t, row } of items) {
    t.setPosition(cx, cursor);
    cursor += t.height + row.gap;
  }
}

// Compact card used on the board, in the shop, and as a mini rival-preview tile.
export function drawCard(scene, root, opts) {
  const { w, h, figure, selected = false, onClick = null, mini = false, dim = false, tooltip = null } = opts;
  if (!figure) return;
  const anchorX = opts.cx, anchorY = opts.cy;
  const frame = scene.add.container(anchorX, anchorY);
  root.add(frame);
  const face = scene.add.container();
  frame.add(face);
  root = face;
  const cx = 0, cy = 0;

  const primary = CALLINGS[figure.callings?.[0]] || CALLINGS.sage;
  const lit=selected || figure.legend;
  const rim=lit?COLORS.goldLight:primary.light;
  const top=-h/2, left=-w/2;
  const g=scene.add.graphics();
  root.add(g);
  g.fillStyle(0x030617,.72).fillRoundedRect(left-2,top+2,w+4,h+3,5);
  g.fillStyle(0x0e1429).fillRoundedRect(left,top,w,h,4);
  if (opts.guided) {
    g.lineStyle(6, COLORS.gold, .45).strokeRoundedRect(left-2, top-2, w+4, h+4, 4);
    g.lineStyle(2, COLORS.goldLight).strokeRoundedRect(left-2, top-2, w+4, h+4, 4);
  }
  if (lit) {
    g.lineStyle(5,0xffbb50,.32).strokeRoundedRect(left,top,w,h,4);
    g.lineStyle(2,0xffd88c).strokeRoundedRect(left,top,w,h,4);
  }
  const pkey='portrait-'+figure.cardId;
  const size = Math.min(w-4,h*(mini?.78:.72));
  const art = scene.add.image(0,top+size/2+2,pkey).setDisplaySize(size,size);
  root.add(art.setAlpha(dim?.5:1));
  const frameArt=scene.add.graphics();
  root.add(frameArt);
  if(!mini) {
    frameArt.fillGradientStyle(0x0e1429,0x0e1429,0x0e1429,0x0e1429,0,0,1,1)
      .fillRect(left+1,top+size*.6+2,w-2,size*.4+1);
    frameArt.fillGradientStyle(primary.color,primary.color,0x0e1429,0x0e1429,.13,.13,0,0)
      .fillRect(left+2,top+size+2,w-4,h-size-5);
  }
  frameArt.lineStyle(lit?2:1,rim,lit?1:.83).strokeRoundedRect(left,top,w,h,3);
  if(mini){
    text(scene,root,0,h/2-7,`${figure.atk} / ${figure.hp}`,{origin:.5,fontSize:'9px',fontStyle:'700',strokeThickness:2});
  } else {
    for(const dir of [-1,1]) {
      const x=dir*(w/2-1);
      frameArt.fillStyle(lit?COLORS.goldLight:rim).fillTriangle(x,top,x-dir*10,top,x,top+10);
    }
    const name=text(scene,root,0,top+Math.max(size*.89,h*.54),figure.name,{
      fontSize:`${Math.min(13, Math.max(9.5,w*.159))}px`,fontFamily:FONT_DISPLAY,
      fontStyle:'700',origin:{x:.5,y:0},align:'center',wordWrap:w-6,strokeThickness:1.5,lineSpacing:-1
    });
    name.setScale(Math.min(1,(w-6)/name.width,(h/2-22-name.y)/name.height));
    const y=h/2-11;
    const radius=Math.min(10,w*.205);
    for(const [dir,fill,stroke,n] of [[-1,0x7a242f,0xff9982,figure.atk],[1,0x164737,0x91d9b8,figure.hp]]) {
      const x=dir*(w/2-radius-2);
      frameArt.fillStyle(fill).fillCircle(x,y,radius);
      frameArt.lineStyle(1,stroke).strokeCircle(x,y,radius);
      const stat=text(scene,root,x,y,String(n),{origin:.5,fontStyle:'700',fontSize:'11px',strokeThickness:1});
      stat.setScale(Math.min(1,radius*1.7/stat.width));
    }
    if(w>=60) icon(scene,root,0,y,primary.icon,13,rim);
    if(figure.legend || figure.renown) {
      frameArt.fillStyle(0x0a0d21,.93).fillRoundedRect(left+3,top+3,20,15,4);
      if(figure.legend) icon(scene,root,left+13,top+10.5,'crown',14,COLORS.goldLight);
      else for(let j=0;j<3;j++) frameArt.fillStyle(j<figure.renown?COLORS.goldLight:0x606783).fillCircle(left+8+j*5,top+11,1.9);
    }
  }

  if (onClick) {
    const hit = scene.add.rectangle(cx, cy, w, h, primary.light, 0.001);
    hit.setInteractive({ useHandCursor: true });
    hit.on('pointerover', (pointer) => { if (!pointer.wasTouch) hit.setAlpha(0.12); });
    hit.on('pointerout', () => hit.setAlpha(0.001));
    frame.add(hit);
    if (tooltip) {
      attachTip(scene, hit, tooltip, { x: anchorX, y: anchorY - h/2, h }, {
        side: mini ? 'below' : 'above', action: onClick, select: !mini
      });
    } else hit.on('pointerdown', onClick);
  }
  if (!scene.reduced && (opts.deal || opts.arrive)) {
    face.setScale(opts.arrive ? 1.35 : 0.05, 1).setY(opts.arrive ? 35 : 9).setAlpha(0.15);
    scene.tweens.add({targets:face, scaleX:1, y:0, alpha:1, duration:280, delay:opts.delay ?? 0, ease:'Back.easeOut'});
  }
  return frame;
}
