import { FIGURES } from '../src/data/cards.js';
import { createFigureInstance } from '../src/game/engine.js';

// Ownership is the ledger. A triple consumes three originals, a Renown
// promotion still owns just one. Combat tokens never enter the market.
const supply = [0, 15, 10, 8, 6, 5, 4];

export function stock(room) {
  const left = Object.fromEntries(FIGURES.map(c => [c.id, supply[c.era]]));
  for (const { player, pending } of room.seats) {
    if (!player || !player.stability) continue;
    for (const f of [...player.board, ...player.shop]) {
      if (f) left[f.cardId] -= f.copies || 1;
    }
    for (const offer of pending) for (const card of offer.choices) left[card.id]--;
  }
  return left;
}

function draw(left, eligible) {
  const cards = FIGURES.filter(c => left[c.id] > 0 && eligible(c));
  let n = Math.random() * cards.reduce((sum, c) => sum + left[c.id], 0);
  for (const c of cards) if ((n -= left[c.id]) < 0) return c;
}

export function marketFor(room, seat) {
  return {
    available: id => stock(room)[id] > 0,
    deal(era, count) {
      seat.player.shop = [];
      const left = stock(room);
      const current = c => c.era === era, lower = c => c.era < era;
      return Array.from({ length: count }, (_, i) => {
        const preferCurrent = i === 0 || Math.random() < 0.64;
        const c = draw(left, preferCurrent ? current : lower) || draw(left, preferCurrent ? lower : current);
        if (!c) return null;
        left[c.id]--;
        return createFigureInstance(c.id);
      });
    },
    discover(era) {
      const left = stock(room), choices = [], target = Math.min(6, era + 1);
      for (let i = 0; i < 3; i++) {
        const card = draw(left, c => c.era === target) || draw(left, c => c.era < target);
        if (!card) break;
        choices.push(card);
        left[card.id] = 0;
      }
      return choices;
    }
  };
}
