// Static card, leader and rule data for Crown & Chronicle.
// All numbers are first-pass prototype balance.

export const MAX_BOARD = 7;
export const START_STABILITY = 30;
export const ERA_COSTS = { 1: 5, 2: 7, 3: 8, 4: 9, 5: 10 };
export const ERA_NAMES = {
  1: 'Foundations',
  2: 'Crowns',
  3: 'Empires',
  4: 'Revolutions',
  5: 'World Wars',
  6: 'Modern Age'
};

export const CALLINGS = {
  conqueror: {
    name: 'Conqueror',
    color: 0xc94b4b,
    light: 0xff9a8a,
    icon: 'swords',
    blurb: 'Attack and tempo'
  },
  lawgiver: {
    name: 'Lawgiver',
    color: 0xd4a843,
    light: 0xf4d58a,
    icon: 'scale',
    blurb: 'Economy and order'
  },
  revolutionary: {
    name: 'Revolutionary',
    color: 0xd9772b,
    light: 0xffb06b,
    icon: 'flame',
    blurb: 'Deathrattles and comebacks'
  },
  envoy: {
    name: 'Envoy',
    color: 0x4f9a8f,
    light: 0x8ed6c8,
    icon: 'handshake',
    blurb: 'Battle Plans and control'
  },
  sage: {
    name: 'Sage',
    color: 0x6d72c9,
    light: 0xa9adff,
    icon: 'book-open',
    blurb: 'Edicts and scaling'
  }
};

export const CALLING_ORDER = ['conqueror', 'lawgiver', 'revolutionary', 'envoy', 'sage'];

export const LEADERS = [
  {
    id: 'napoleon',
    name: 'Napoleon Bonaparte',
    title: 'Emperor of the French',
    callings: ['conqueror', 'lawgiver'],
    legacy: 'Vanguard grants +3 Attack instead of +2.',
    decree: 'Leftmost figure gains +2/+1 this combat.',
    portrait: {
      bg: 0x2a1f1a, skin: 0xe7b98a, hair: 0x2b211c, outfit: 0x1f355e,
      accent: 0xd4a843, hat: 'bicorne', beard: false
    }
  },
  {
    id: 'zhuge',
    name: 'Zhuge Liang',
    title: 'The Sleeping Dragon',
    callings: ['sage', 'envoy'],
    legacy: 'Your first Edict each turn costs 1 less (minimum 1).',
    decree: 'Discover an Edict; it costs 1 less this turn (minimum 0).',
    portrait: {
      bg: 0x17242a, skin: 0xd9b08c, hair: 0x2a2a2a, outfit: 0x3f5f5a,
      accent: 0xd4a843, hat: 'sage', beard: true
    }
  },
  {
    id: 'netanyahu',
    name: 'Benjamin Netanyahu',
    title: 'The Coalition Builder',
    callings: ['envoy', 'conqueror'],
    legacy: 'Coalition: start of combat, your figures gain +1 Health this combat for each different Calling you control (max +3).',
    decree: 'Rightmost figure gains Taunt and +2 Health this combat.',
    portrait: {
      bg: 0x1d2635, skin: 0xe0b08a, hair: 0x8a8a8a, outfit: 0x27364d,
      accent: 0x6fa8dc, hat: 'modern', beard: false
    }
  },
  {
    id: 'cleopatra',
    name: 'Cleopatra VII',
    title: 'The Last Pharaoh',
    callings: ['envoy', 'lawgiver'],
    legacy: 'Your first refresh each turn is free.',
    decree: 'Strongest figure gains +1/+1 this combat, plus +1/+1 for each Edict you cast this turn.',
    portrait: {
      bg: 0x2b1c2f, skin: 0xd9a574, hair: 0x1a1414, outfit: 0x6b2f5c,
      accent: 0xd4a843, hat: 'queen', beard: false
    }
  },
  {
    id: 'lincoln',
    name: 'Abraham Lincoln',
    title: 'The Union',
    callings: ['lawgiver', 'revolutionary'],
    legacy: 'Start of combat, if you control 4 or more figures, your figures gain +1/+1 this combat.',
    decree: 'Your figures gain +1 Health this combat.',
    portrait: {
      bg: 0x24201a, skin: 0xe2b48e, hair: 0x2b211c, outfit: 0x2c2c2c,
      accent: 0xd4a843, hat: 'tophat', beard: true
    }
  },
  {
    id: 'joan',
    name: 'Joan of Arc',
    title: 'The Maid of Orléans',
    callings: ['revolutionary', 'conqueror'],
    legacy: 'Whenever a friendly figure loses Divine Shield, it gains +1/+1 permanently.',
    decree: 'Strongest figure gains Divine Shield this combat.',
    portrait: {
      bg: 0x1f2638, skin: 0xe9c19a, hair: 0x8a5a2b, outfit: 0x8c8c9c,
      accent: 0xd4a843, hat: 'helmet', beard: false
    }
  }
];

export const FIGURES = [
  {
    id: 'scribe', name: 'Scribe', era: 1, callings: ['sage'], atk: 1, hp: 2,
    text: 'When you cast an Edict, give this +1/+1.',
    portrait: { bg: 0x1b2436, skin: 0xe3b58d, hair: 0x3a2a1f, outfit: 0x4a5a7a, accent: 0xa9adff, hat: 'hood' }
  },
  {
    id: 'border_envoy', name: 'Border Envoy', era: 1, callings: ['envoy'], atk: 1, hp: 3,
    text: 'Start of combat: give a random friendly figure +1 Health this combat.',
    portrait: { bg: 0x182b2b, skin: 0xc78f62, hair: 0x2a1e18, outfit: 0x2f5f5a, accent: 0x8ed6c8, hat: 'cap' }
  },
  {
    id: 'hannibal', name: 'Hannibal', era: 2, callings: ['conqueror', 'sage'], atk: 3, hp: 2,
    text: 'Ignores Taunt.',
    portrait: { bg: 0x2a1c1c, skin: 0xb97a4e, hair: 0x1e1612, outfit: 0x4a2f2f, accent: 0xd4a843, hat: 'helmet', beard: true }
  },
  {
    id: 'boudica', name: 'Boudica', era: 2, callings: ['revolutionary', 'conqueror'], atk: 3, hp: 2,
    text: 'Deathrattle: Summon a 2/2 Rebel.',
    portrait: { bg: 0x2b2118, skin: 0xe6b98e, hair: 0xb5522b, outfit: 0x6a3d2a, accent: 0xffb06b, hat: 'laurel' }
  },
  {
    id: 'pericles', name: 'Pericles', era: 2, callings: ['lawgiver', 'envoy'], atk: 2, hp: 4,
    text: 'Start of combat: if you control 3 different Callings, your figures gain +1 Health this combat.',
    portrait: { bg: 0x1f2330, skin: 0xd9a574, hair: 0x4a3a2a, outfit: 0x3d4f6b, accent: 0xd4a843, hat: 'laurel', beard: true }
  },
  {
    id: 'hypatia', name: 'Hypatia', era: 2, callings: ['sage'], atk: 2, hp: 4,
    text: 'After you cast an Edict, gain 1 Authority next turn.',
    portrait: { bg: 0x24203a, skin: 0xd9a574, hair: 0x2a1f1f, outfit: 0x4a3f6b, accent: 0xa9adff, hat: 'hood' }
  },
  {
    id: 'sun_tzu', name: 'Sun Tzu', era: 3, callings: ['sage', 'envoy'], atk: 3, hp: 4,
    text: 'You choose your Battle Plan after seeing your opponent’s Battle Plan.',
    portrait: { bg: 0x1c2a24, skin: 0xd9b08c, hair: 0x2a2a2a, outfit: 0x3a5a4a, accent: 0xd4a843, hat: 'sage', beard: true }
  },
  {
    id: 'augustus', name: 'Augustus', era: 3, callings: ['lawgiver'], atk: 3, hp: 4,
    text: 'When you Ascend, gain 2 Authority.',
    portrait: { bg: 0x2b2420, skin: 0xd9a574, hair: 0x4a3a2a, outfit: 0x5a2f3a, accent: 0xd4a843, hat: 'laurel' }
  },
  {
    id: 'saladin', name: 'Saladin', era: 3, callings: ['envoy', 'conqueror'], atk: 3, hp: 5,
    text: 'After combat, if you won, gain 1 Authority next turn.',
    portrait: { bg: 0x26231c, skin: 0xb97a4e, hair: 0x1e1612, outfit: 0x3d5a4a, accent: 0xd4a843, hat: 'turban', beard: true }
  },
  {
    id: 'machiavelli', name: 'Machiavelli', era: 3, callings: ['envoy', 'sage'], atk: 3, hp: 3,
    text: 'Your Battle Plan is hidden from your opponent until combat ends.',
    portrait: { bg: 0x241c26, skin: 0xd9a574, hair: 0x2a1f1f, outfit: 0x3a2f4a, accent: 0x8ed6c8, hat: 'cap' }
  },
  {
    id: 'tokugawa', name: 'Tokugawa Ieyasu', era: 3, callings: ['lawgiver', 'conqueror'], atk: 3, hp: 4,
    text: 'Start of combat: your rightmost figure gains Taunt and +2 Health this combat.',
    portrait: { bg: 0x1f2424, skin: 0xd9b08c, hair: 0x1e1612, outfit: 0x2f3f4a, accent: 0xd4a843, hat: 'helmet', beard: true }
  },
  {
    id: 'catherine', name: 'Catherine the Great', era: 4, callings: ['lawgiver', 'envoy'], atk: 3, hp: 5,
    text: 'Whenever you cast an Edict, give a friendly figure +1/+1.',
    portrait: { bg: 0x24213a, skin: 0xe6b98e, hair: 0x5a3a2a, outfit: 0x3f4f7a, accent: 0xd4a843, hat: 'crown' }
  },
  {
    id: 'mandela', name: 'Nelson Mandela', era: 4, callings: ['revolutionary', 'envoy'], atk: 3, hp: 5,
    text: 'After combat, reduce the cost of your next Ascend by 1.',
    portrait: { bg: 0x1e2a24, skin: 0x8a5a36, hair: 0xd9d9d9, outfit: 0x2f4a3a, accent: 0x8ed6c8, hat: 'modern' }
  },
  {
    id: 'genghis', name: 'Genghis Khan', era: 4, callings: ['conqueror'], atk: 5, hp: 4,
    text: 'Whenever this attacks and kills a figure, gain +1/+1 permanently.',
    portrait: { bg: 0x2a1f18, skin: 0xb97a4e, hair: 0x1e1612, outfit: 0x4a2f2a, accent: 0xd4a843, hat: 'helmet', beard: true }
  },
  {
    id: 'qin', name: 'Qin Shi Huang', era: 4, callings: ['lawgiver', 'conqueror'], atk: 4, hp: 6,
    text: 'Your Ascend costs 3 less.',
    portrait: { bg: 0x241f2a, skin: 0xd9b08c, hair: 0x1e1612, outfit: 0x3a2f4a, accent: 0xd4a843, hat: 'crown', beard: true }
  },
  {
    id: 'churchill', name: 'Winston Churchill', era: 5, callings: ['conqueror', 'lawgiver'], atk: 4, hp: 6,
    text: 'While your Stability is below 15, your figures have +2/+2.',
    portrait: { bg: 0x23201c, skin: 0xe6b98e, hair: 0xbdbdbd, outfit: 0x2a2a2a, accent: 0xd4a843, hat: 'tophat' }
  },
  {
    id: 'alexander', name: 'Alexander the Great', era: 5, callings: ['conqueror'], atk: 6, hp: 5,
    text: 'When this attacks, give your other Conquerors +1 Attack this combat.',
    portrait: { bg: 0x2a201c, skin: 0xe0b08a, hair: 0xb98a3a, outfit: 0x4a3a2a, accent: 0xd4a843, hat: 'laurel' }
  },
  {
    id: 'leonardo', name: 'Leonardo da Vinci', era: 5, callings: ['sage'], atk: 3, hp: 6,
    text: 'Your Edicts cost 1 less (minimum 1).',
    portrait: { bg: 0x1f2424, skin: 0xd9a574, hair: 0xd9d9d9, outfit: 0x3a3a2a, accent: 0xa9adff, hat: 'hood', beard: true }
  },
  {
    id: 'ashoka', name: 'Ashoka', era: 6, callings: ['lawgiver', 'sage'], atk: 6, hp: 7,
    text: 'Start of combat: your figures gain +1/+1 this combat for each different Calling you control.',
    portrait: { bg: 0x26211a, skin: 0xb97a4e, hair: 0x1e1612, outfit: 0x5a3a2a, accent: 0xd4a843, hat: 'turban' }
  },
  {
    id: 'charlemagne', name: 'Charlemagne', era: 6, callings: ['lawgiver', 'conqueror'], atk: 7, hp: 7,
    text: 'Your Vanguard plan grants +4 Attack instead of +2.',
    portrait: { bg: 0x24201a, skin: 0xe0b08a, hair: 0x8a6a3a, outfit: 0x3a3a5a, accent: 0xd4a843, hat: 'crown', beard: true }
  },
  {
    id: 'mansa_musa', name: 'Mansa Musa', era: 6, callings: ['lawgiver', 'envoy'], atk: 5, hp: 8,
    text: 'At the start of each turn, gain 1 Authority.',
    portrait: { bg: 0x2b2418, skin: 0x8a5a36, hair: 0x1e1612, outfit: 0x5a4a2a, accent: 0xd4a843, hat: 'turban', beard: true }
  },
  {
    id: 'unknown_soldier', name: 'The Unknown Soldier', era: 6, callings: ['revolutionary'], atk: 6, hp: 6,
    text: 'Deathrattle: Summon a copy of this with 1 Health.',
    portrait: { bg: 0x1e2228, skin: 0xd9b08c, hair: 0x2a2a2a, outfit: 0x4a4a4a, accent: 0x8ed6c8, hat: 'helmet' }
  }
];

export const TOKENS = {
  rebel: {
    id: 'rebel', name: 'Rebel', era: 1, callings: ['revolutionary'], atk: 2, hp: 2,
    text: 'A 2/2 Rebel summoned by Boudica.', token: true,
    portrait: { bg: 0x2b2118, skin: 0xd9a574, hair: 0x3a2a1f, outfit: 0x5a3a2a, accent: 0xffb06b, hat: 'cap' }
  }
};

export const EDICTS = [
  {
    id: 'tax_reform', name: 'Tax Reform', cost: 1, minEra: 1,
    text: 'Gain 1 Authority. Your next refresh this turn is free.'
  },
  {
    id: 'mobilization', name: 'Mobilization', cost: 2, minEra: 1,
    text: 'Your figures gain +1/+1 this combat.'
  },
  {
    id: 'borrowed_arrows', name: 'Borrowed Arrows', cost: 1, minEra: 2,
    text: 'Your first attack this combat deals 2 damage to its target before combat damage.'
  },
  {
    id: 'grand_embassy', name: 'Grand Embassy', cost: 1, minEra: 2,
    text: 'Your most common Calling gains +1/+1 this combat.'
  },
  {
    id: 'memoirs', name: 'Memoirs', cost: 2, minEra: 3,
    text: 'Add a copy of the last figure in your Chronicle to your court.'
  },
  {
    id: 'scorched_earth', name: 'Scorched Earth', cost: 2, minEra: 3,
    text: 'At the start of your next combat, give your opponent’s figures -1 Attack this combat.'
  },
  {
    id: 'industrialize', name: 'Industrialize', cost: 4, minEra: 4,
    text: 'Your first refresh each turn is free for the rest of the game.'
  },
  {
    id: 'the_long_march', name: 'The Long March', cost: 2, minEra: 2,
    text: 'Give your strongest figure +2/+2. If you control 4 or fewer figures, give it +2/+2 more.'
  }
];

export const TURNING_POINTS = [
  {
    id: 'revolution', name: 'Age of Revolution', rounds: [4, 5],
    text: 'Figures cost 1 less. Selling grants +1 Authority.'
  },
  {
    id: 'industrial', name: 'Industrial Age', rounds: [8, 9],
    text: 'Edicts cost 1 less. First refresh each turn is free. Ascending costs 1 less.'
  },
  {
    id: 'total_war', name: 'Total War', rounds: [12, 13],
    text: 'All figures gain +2 Attack. The damage cap becomes 20.'
  }
];

export const CALLING_KEYS = CALLING_ORDER;

export function leaderById(id) {
  return LEADERS.find((leader) => leader.id === id) || LEADERS[0];
}

export function figureById(id) {
  return FIGURES.find((figure) => figure.id === id) || TOKENS[id] || null;
}

export function edictById(id) {
  return EDICTS.find((edict) => edict.id === id) || null;
}

export function turningPointForRound(round) {
  return TURNING_POINTS.find((tp) => tp.rounds.includes(round)) || null;
}

export function nextTurningPointAfter(round) {
  return TURNING_POINTS
    .filter((tp) => tp.rounds[0] > round)
    .sort((a, b) => a.rounds[0] - b.rounds[0])[0] || null;
}

export function figuresForEra(era) {
  return FIGURES.filter((figure) => figure.era === era);
}

export function edictsForEra(era) {
  return EDICTS.filter((edict) => edict.minEra <= era);
}
