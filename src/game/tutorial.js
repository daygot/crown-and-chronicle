import { createGame, createFigureInstance } from './engine.js';

export function startTutorial() {
  const run = createGame('napoleon');
  run.tutorial = true;
  // A real Era 1 shop with a pair worth freezing. No changes to combat or rewards.
  run.player.shop = ['border_envoy', 'border_envoy', 'scribe'].map(id => createFigureInstance(id));
  return run;
}

// Derive the instruction from the actual court so a resize, replay, or rejected
// action never advances the lesson or requires a separate tutorial save.
export function lessonFor(run, selected, modal) {
  const p = run.player;
  if (modal?.type === 'report') {
    const r = modal.report;
    const result = r.rivalDamage ? `Your rival lost ${r.rivalDamage} Stability.`
      : r.playerDamage ? `You lost ${r.playerDamage} Stability.` : 'A draw costs neither side Stability.';
    return { step: 6, title: 'Read the report', body: result + ' At zero, a ruler falls. Choose Continue for round two.' };
  }
  if (modal?.type === 'battlePlan') return {
    step: 5, title: 'Choose a plan', body: 'Napoleon gives Vanguard +3 Attack. Pick any plan to see your army fight automatically.'
  };
  if (p.board.length < run.round) {
    const first = run.round === 1;
    const offer = first ? 1 : 0;
    if (selected?.type === 'shop' && selected.index === offer) return {
      offer, step: first ? 2 : 8, title: 'Recruit the Envoy',
      body: first ? 'Use the gold cart to spend 3 Authority. The Envoy joins your Court and fights for you.'
        : 'Use the cart for a second Envoy. A third copy would combine all three into a Legend.'
    };
    return first ? {
      offer, step: 1, title: 'Build your Court',
      body: 'Outlast three rivals to win the crown. Select the middle Border Envoy to inspect its Attack and Health.'
    } : {
      offer, step: 7, title: 'Build a pair',
      body: 'Freeze kept your offers. You have 4 Authority this round. Select the Border Envoy on the left.'
    };
  }
  if (run.round === 1) return p.frozen ? {
    step: 4, title: 'March to battle', symbol: 'swords',
    body: 'The second Envoy will wait for you. Select the crossed swords to face your first rival.'
  } : {
    step: 3, title: 'Save an offer', symbol: 'snowflake',
    body: 'Use the snowflake to freeze the remaining recruits for next round. Freezing costs nothing.'
  };
  if (!p.decreeUsed) return {
    step: 9, title: 'Issue a Decree', symbol: 'scroll-text',
    body: 'Select the scroll. Your last Authority gives the leftmost Envoy +2 Attack and +1 Health for this battle.'
  };
  return { done: true };
}
