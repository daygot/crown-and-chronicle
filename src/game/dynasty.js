// A Legacy is earned once per completed chapter and can be chosen again.
export const LEGACIES = {
  treasury: { name: 'Imperial Treasury', icon: 'coins', text: '+1 Authority every round.' },
  citadel: { name: 'Citadel', icon: 'heart', text: '+6 starting Stability each chapter.' },
  scouts: { name: 'Royal Scouts', icon: 'eye', text: 'One extra free refresh each round.' },
  armory: { name: 'Royal Armory', icon: 'swords', text: 'New figures gain +1 Attack.' },
  guard: { name: 'Palace Guard', icon: 'shield', text: 'New figures gain +2 Health.' }
};

export const HISTORY_LIMIT = 24;

export function heirs(game) {
  const board = game.player.board;
  const legends = board.filter(f => f.legend);
  return legends.length ? legends : board;
}

export function rivalStrength(chapter) {
  const bonus = chapter - 1;
  // A returning Legend can gain +1/+1 every battle. Concentrate the extra
  // pressure on one opposing Legend so ordinary recruits still matter.
  const champion = 4 * bonus + Math.floor(bonus * bonus / 2);
  return { count: chapter > 1 ? 2 : 1, bonus, champion };
}
