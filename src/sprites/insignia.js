import { GOLD } from './palette.js';
import { renderPixelArt } from '../core/PixelRenderer.js';

// Heraldry and tiny illuminated details shared by the title and chapter art.
export function insignia(scene) {
  const crown = [
    '             8',
    '            585',
    '     5     54745     5',
    '    584     545     485',
    ' 5   45     535     54   5',
    '585  354   54345   453  585',
    ' 54   55   54345   55   45',
    ' 454  454 5483845 454  454',
    '  45445445457675454454454',
    '  34554355476667455345543',
    '  35753334576665433357543',
    '   464322345666543223464',
    '   343222234565432222343',
    '   255555555444555555542',
    '    3222333333333332223',
    '    5558544458544458544',
    '    2322322222222223222'
  ];
  const pixel = (key, lines, palette, factor) => {
    const width = Math.max(...lines.map(s => s.length));
    renderPixelArt(scene, lines.map(s => Array.from(s.padEnd(width), Number)), palette, key, factor);
  };
  pixel('regalia', crown, GOLD, 4);
  pixel('glint', ['   1','   1','  121','1123211','  121','   1','   1'], [null,0xaaaaff,0xfffbec,0xffffff], 2);
  pixel('cinder', [' 1 ','131',' 1 '], [null,0xedad72,0xffefa6,0xffffff], 2);
  if (scene.textures.exists('halo')) return;
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const ctx = c.getContext('2d');
  const light = ctx.createRadialGradient(96,96,0,96,96,96);
  light.addColorStop(0, '#ffffff');
  light.addColorStop(0.33, '#ffffff88');
  light.addColorStop(1, '#ffffff00');
  ctx.fillStyle = light;
  ctx.fillRect(0,0,192,192);
  scene.textures.addCanvas('halo', c);
}
