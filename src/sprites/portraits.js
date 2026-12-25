// Registers one portrait texture per leader, figure and token.
// Texture keys are `portrait-<id>`.

import { LEADERS, FIGURES, TOKENS } from '../data/cards.js';
import { renderPortrait } from '../core/PixelRenderer.js';

export function registerPortraits(scene) {
  for (const leader of LEADERS) {
    renderPortrait(scene, `portrait-${leader.id}`, leader.portrait);
  }
  for (const figure of FIGURES) {
    renderPortrait(scene, `portrait-${figure.id}`, figure.portrait);
  }
  for (const token of Object.values(TOKENS)) {
    renderPortrait(scene, `portrait-${token.id}`, token.portrait);
  }
}

export const ICON_NAMES = [
  'crown', 'coins', 'heart', 'flag', 'swords', 'scale', 'flame', 'handshake',
  'book-open', 'rotate-ccw', 'snowflake', 'chevron-left', 'chevron-right',
  'shield', 'sparkles', 'scroll-text', 'landmark', 'users', 'x', 'check',
  'arrow-right', 'zap', 'skull', 'trophy', 'star', 'eye', 'eye-off', 'lock',
  'info', 'clock', 'target', 'circle-help', 'medal', 'trash-2', 'play', 'shopping-cart'
];
