// Vector ornaments, drawn once at display-independent resolution.
export function surface(scene, key, w, h, paint, density = 3) {
  if (scene.textures.exists(key)) return key;
  const canvas = document.createElement('canvas');
  canvas.width = w * density;
  canvas.height = h * density;
  const ctx = canvas.getContext('2d');
  ctx.scale(density, density);
  ctx.lineJoin = ctx.lineCap = 'round';
  paint(ctx);
  scene.textures.addCanvas(key, canvas);
  return key;
}

export function metal(ctx, height) {
  const gradient = ctx.createLinearGradient(0,0,0,height);
  ['#fffce5','#f7d087','#b7712e','#fff4b4','#e3a856','#794221','#ffdb91']
    .forEach((color,i) => gradient.addColorStop(i/6,color));
  return gradient;
}

export function shape(ctx, d, fill, stroke, width = 1) {
  const path = new Path2D(d);
  if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(path); }
}

export function insignia(scene) {
  surface(scene,'regalia',112,69,c => {
    const gold = metal(c,69);
    shape(c,'M12 22 Q26 39 32 15 Q49 48 56 6 Q63 48 80 15 Q86 39 100 22 L88 57 H24Z','#401529',gold,3);
    shape(c,'M8 19 Q35 54 33 13 Q55 60 56 4 Q57 60 79 13 Q77 54 104 19 L90 53 Q56 46 22 53Z',gold,'#7c4520',1.5);
    shape(c,'M21 52 Q56 45 91 52 L89 63 Q56 57 23 63Z',gold,'#ffe0a0',1.3);
    for (const [x,y,r] of [[8,18,3],[33,13,3.5],[56,6,4],[79,13,3.5],[104,18,3]]) {
      c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle = '#ffe8a8'; c.fill();
    }
    for (const x of [34,45,67,78]) {
      c.beginPath(); c.arc(x,55,2.1,0,Math.PI*2); c.fillStyle = '#732726'; c.fill();
    }
    shape(c,'M56 34 L64 46 56 58 48 46Z','#942239','#fff1ae',2);
    shape(c,'M56 37 L56 47 50 46Z','#ffbd8a');
    for (const sign of [-1,1]) {
      c.save(); c.translate(56,0); c.scale(sign,1);
      shape(c,'M11 43 Q24 43 28 32 Q31 44 38 37','#87451c');
      shape(c,'M9 40 Q18 40 23 28 M33 39 Q42 34 45 28 M1 15 V28',null,'#fff8c4',1.5);
      c.restore();
    }
  });
  surface(scene,'glint',18,18,c => {
    shape(c,'M9 0 Q10 8 18 9 Q10 10 9 18 Q8 10 0 9 Q8 8 9 0','#ffffff');
  },1);
  for (const [key,size] of [['halo',192],['cinder',12]]) surface(scene,key,size,size,c => {
    const m=size/2;
    const glow=c.createRadialGradient(m,m,0,m,m,m);
    glow.addColorStop(0,'#ffffff'); glow.addColorStop(0.24,'#ffffff99'); glow.addColorStop(1,'#ffffff00');
    c.fillStyle=glow; c.fillRect(0,0,size,size);
  },1);
}
