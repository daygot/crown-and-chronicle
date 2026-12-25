// Code-only pixel art helpers. The portrait renderer draws 16x16 pixel busts
// onto a canvas texture, so every leader and figure has a readable identity
// without shipping image files.

export function renderPixelArt(scene, pixels, palette, key, scale = 2) {
  if (scene.textures.exists(key)) return;

  const h = pixels.length;
  const w = pixels[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = pixels[y][x];
      if (idx === 0 || palette[idx] == null) continue;
      const color = palette[idx];
      ctx.fillStyle = rgb(color);
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }

  scene.textures.addCanvas(key, canvas);
}

export function renderSpriteSheet(scene, frames, palette, key, scale = 2) {
  if (scene.textures.exists(key)) return;

  const h = frames[0].length;
  const w = frames[0][0].length;
  const frameW = w * scale;
  const frameH = h * scale;
  const canvas = document.createElement('canvas');
  canvas.width = frameW * frames.length;
  canvas.height = frameH;
  const ctx = canvas.getContext('2d');

  frames.forEach((pixels, fi) => {
    const offsetX = fi * frameW;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = pixels[y][x];
        if (idx === 0 || palette[idx] == null) continue;
        ctx.fillStyle = rgb(palette[idx]);
        ctx.fillRect(offsetX + x * scale, y * scale, scale, scale);
      }
    }
  });

  scene.textures.addSpriteSheet(key, canvas, { frameWidth: frameW, frameHeight: frameH });
}

function rgb(color) {
  return `rgb(${(color >> 16) & 255},${(color >> 8) & 255},${color & 255})`;
}

function shade(color, factor = 0.72) {
  const r = Math.max(0, Math.min(255, Math.round(((color >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((color >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((color & 255) * factor)));
  return (r << 16) | (g << 8) | b;
}

const OUTLINE = 0x14121a;
const METAL = 0x9aa5b8;
const METAL_DARK = 0x5d677a;
const REBEL_RED = 0xc94b4b;
const LEAF = 0x6b9a4b;

// Draws a 16x16 pixel-art bust. opts: bg, skin, hair, outfit, accent, hat, beard.
export function renderPortrait(scene, key, opts = {}) {
  if (scene.textures.exists(key)) return;

  const scale = 4;
  const canvas = document.createElement('canvas');
  canvas.width = 16 * scale;
  canvas.height = 16 * scale;
  const ctx = canvas.getContext('2d');
  const px = (x, y, color, w = 1, h = 1) => {
    if (color == null) return;
    ctx.fillStyle = rgb(color);
    ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
  };

  const bg = opts.bg ?? 0x1b2230;
  const skin = opts.skin ?? 0xd9a574;
  const hair = opts.hair ?? 0x2a1f1f;
  const outfit = opts.outfit ?? 0x33445f;
  const accent = opts.accent ?? 0xd4a843;
  const hat = opts.hat ?? 'none';
  const skinShade = shade(skin, 0.78);

  // Backdrop and a faint diagonal highlight give the bust some depth.
  px(0, 0, bg, 16, 16);
  px(0, 0, shade(bg, 1.18), 16, 1);
  px(0, 15, shade(bg, 0.78), 16, 1);

  // Shoulders and collar.
  px(2, 12, OUTLINE, 12, 4);
  px(3, 12, outfit, 10, 3);
  px(4, 11, OUTLINE, 8, 1);
  px(5, 11, outfit, 6, 1);
  px(5, 12, accent, 6, 1);

  // Neck.
  px(7, 10, skinShade, 2, 2);

  // Head: outline, face, ears.
  px(4, 3, OUTLINE, 8, 8);
  px(5, 4, skin, 6, 6);
  px(4, 6, skin, 1, 2);
  px(11, 6, skin, 1, 2);

  // Hair.
  px(5, 3, hair, 6, 1);
  px(4, 4, hair, 1, 3);
  px(11, 4, hair, 1, 3);

  // Face.
  px(6, 5, hair, 1, 1);
  px(9, 5, hair, 1, 1);
  px(6, 6, OUTLINE, 1, 1);
  px(9, 6, OUTLINE, 1, 1);
  px(8, 7, skinShade, 1, 1);
  px(7, 8, shade(skin, 0.55), 2, 1);

  if (opts.beard) {
    px(6, 8, hair, 4, 1);
    px(6, 9, hair, 4, 2);
    px(7, 11, hair, 2, 1);
  }

  if (opts.glasses) {
    px(5, 6, OUTLINE, 2, 1);
    px(9, 6, OUTLINE, 2, 1);
    px(7, 6, OUTLINE, 2, 1);
  }

  // Headgear. Drawn last so it sits over hair and forehead.
  if (hat === 'bicorne') {
    const hatColor = 0x1c1a22;
    px(2, 2, hatColor, 12, 2);
    px(3, 1, hatColor, 10, 1);
    px(1, 3, hatColor, 1, 1);
    px(14, 3, hatColor, 1, 1);
    px(3, 3, accent, 10, 1);
    px(7, 2, accent, 2, 1);
  } else if (hat === 'crown') {
    px(5, 2, accent, 6, 2);
    px(5, 1, accent, 1, 1);
    px(7, 0, accent, 1, 2);
    px(8, 0, accent, 1, 2);
    px(10, 1, accent, 1, 1);
    px(7, 2, REBEL_RED, 1, 1);
    px(8, 2, REBEL_RED, 1, 1);
  } else if (hat === 'laurel') {
    px(4, 3, LEAF, 1, 3);
    px(11, 3, LEAF, 1, 3);
    px(5, 2, LEAF, 2, 1);
    px(9, 2, LEAF, 2, 1);
    px(6, 1, accent, 1, 1);
    px(9, 1, accent, 1, 1);
  } else if (hat === 'helmet') {
    px(4, 1, METAL, 8, 4);
    px(5, 0, METAL, 6, 1);
    px(7, 0, accent, 2, 2);
    px(4, 4, OUTLINE, 8, 1);
    px(8, 4, METAL, 1, 5);
    px(4, 3, METAL_DARK, 1, 1);
    px(11, 3, METAL_DARK, 1, 1);
  } else if (hat === 'hood' || hat === 'sage') {
    const hood = hat === 'sage' ? outfit : outfit;
    px(3, 1, hood, 10, 2);
    px(2, 3, hood, 2, 5);
    px(12, 3, hood, 2, 5);
    px(4, 1, accent, 8, 1);
    px(5, 3, shade(hood, 0.72), 6, 1);
  } else if (hat === 'cap') {
    px(4, 2, outfit, 8, 2);
    px(3, 4, outfit, 10, 1);
    px(5, 2, accent, 6, 1);
    px(3, 4, OUTLINE, 10, 1);
  } else if (hat === 'tophat') {
    const hatColor = 0x1b1a20;
    px(4, 0, hatColor, 8, 4);
    px(3, 4, hatColor, 10, 1);
    px(4, 2, accent, 8, 1);
  } else if (hat === 'turban') {
    px(4, 1, accent, 8, 3);
    px(3, 2, accent, 10, 2);
    px(5, 0, accent, 6, 1);
    px(4, 3, shade(accent, 0.72), 8, 1);
    px(7, 2, REBEL_RED, 1, 1);
    px(8, 2, 0xf2f4f8, 1, 1);
  } else if (hat === 'queen') {
    // Long hair, then a crown.
    px(3, 4, hair, 2, 5);
    px(11, 4, hair, 2, 5);
    px(5, 2, accent, 6, 2);
    px(5, 1, accent, 1, 1);
    px(7, 0, accent, 1, 2);
    px(8, 0, accent, 1, 2);
    px(10, 1, accent, 1, 1);
    px(7, 2, REBEL_RED, 1, 1);
    px(8, 2, REBEL_RED, 1, 1);
  } else if (hat === 'modern') {
    // Suit lapels and tie.
    px(6, 11, 0xe8edf4, 4, 2);
    px(7, 12, REBEL_RED, 2, 3);
    px(5, 11, accent, 1, 4);
    px(10, 11, accent, 1, 4);
  }

  scene.textures.addCanvas(key, canvas);
}
