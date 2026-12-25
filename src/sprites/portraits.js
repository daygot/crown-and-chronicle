// Stable atlas order, independent of recruitment balance and shuffling.
import { surface } from './insignia.js';
const rulers = ['napoleon','zhuge','netanyahu','cleopatra','lincoln','joan'];
const figures = ['scribe','border_envoy','hannibal','boudica','pericles',
  'hypatia','sun_tzu','augustus','saladin','machiavelli',
  'tokugawa','catherine','mandela','genghis','qin',
  'churchill','alexander','leonardo','ashoka','charlemagne',
  'mansa_musa','unknown_soldier','rebel'];

export function registerPortraits(scene) {
  for (const key of ['sun','leaders','court','fields']) {
    if (!scene.textures.exists(key)) scene.load.image(key, 'assets/'+key+'.webp');
  }
}

export function installPaintings(scene) {
  for (const [name,ids,cols,rows] of [
    ['leaders',rulers,3,2], ['court',figures,5,5], ['fields',['pass','rift'],1,2]
  ]) {
    const sheet = scene.textures.get(name).getSourceImage();
    const w = sheet.width / cols, h = sheet.height / rows;
    ids.forEach((id,i) => {
      const key = name === 'fields' ? id : 'portrait-' + id;
      surface(scene,key,Math.floor(w),Math.floor(h),c => {
        c.drawImage(sheet, Math.round(i%cols*w)+2, Math.round(Math.floor(i/cols)*h)+2,
          Math.floor(w)-4, Math.floor(h)-4, 0,0,Math.floor(w),Math.floor(h));
      },1);
    });
  }
}

export const ICON_NAMES = [
  'crown', 'coins', 'heart', 'flag', 'swords', 'scale', 'flame', 'handshake',
  'book-open', 'rotate-ccw', 'snowflake', 'chevron-left', 'chevron-right',
  'shield', 'sparkles', 'scroll-text', 'landmark', 'users', 'x', 'check',
  'arrow-right', 'zap', 'skull', 'trophy', 'star', 'eye', 'eye-off', 'lock',
  'info', 'clock', 'target', 'circle-help', 'medal', 'trash-2', 'play', 'shopping-cart'
];
