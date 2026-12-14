// ROLE: every number the game runs on — 6 hero classes, 8 enemy kinds,
// 18 named skills, 9 terrains and a 12-chapter campaign whose maps are
// written out tile by tile. COUNTS is recounted from these tables and
// printed in the title bar, so the numbers on screen are always true.

// Terrain legend for the map strings below.
//   . sand    , grass   T pinewood (cover)   ^ high rock (+2 dmg, +1 range for bows)
//   ~ shallow (tide walks here first)   W deep water (impassable)
//   # ruin wall (impassable)   B the beacon (seize it)   = causeway
// Palette is saturated and solid — gold sand, deep grass, dark pine,
// blue water — so every tile reads as real ground at a glance.
export const TERRAIN = {
  '.': { name: 'Sand',      cost: 1, def: 0, color: '#eebd5e', edge: '#d99a35' },
  ',': { name: 'Grass',     cost: 1, def: 0, color: '#62b83e', edge: '#478f2a' },
  'T': { name: 'Pinewood',  cost: 2, def: 2, color: '#3f8f3a', edge: '#2c6b28', cover: true },
  '^': { name: 'High rock', cost: 2, def: 1, color: '#a98f6f', edge: '#84684a', high: true },
  '~': { name: 'Shallows',  cost: 2, def: 0, color: '#45b6d9', edge: '#2a8fb5', wet: true },
  'W': { name: 'Deep water', cost: 99, def: 0, color: '#1b74ad', edge: '#12567f', wet: true },
  '#': { name: 'Ruin wall', cost: 99, def: 0, color: '#7d6c55', edge: '#5d4f3c' },
  'B': { name: 'Beacon',    cost: 1, def: 2, color: '#ffd94d', edge: '#e0b62e', beacon: true },
  '=': { name: 'Causeway',  cost: 1, def: 0, color: '#c2a26e', edge: '#9c7d4c' },
};

// Six hero classes. move = tiles per turn, rng = [min,max] attack range,
// spd sets the turn order, skill is the class's named special.
export const HEROES = [
  { id: 'warden',  name: 'Warden',     hero: 'Mara',  color: '#e8452c', dark: '#a82c18', hp: 34, atk: 11, def: 4, move: 4, rng: [1, 1], spd: 7,  weapon: 'sword',  skill: 'riposte',
    blurb: 'Beacon-keeper with a red cloak. Counters every blow.' },
  { id: 'lancer',  name: 'Lancer',     hero: 'Theo',  color: '#f59b23', dark: '#b96e0e', hp: 30, atk: 10, def: 3, move: 5, rng: [1, 2], spd: 9,  weapon: 'spear',  skill: 'charge',
    blurb: 'Long spear, longer stride. Hits two tiles away, unanswered.' },
  { id: 'archer',  name: 'Archer',     hero: 'Ilsa',  color: '#2fa84f', dark: '#1d7034', hp: 24, atk: 10, def: 2, move: 4, rng: [2, 3], spd: 8,  weapon: 'bow',    skill: 'volley',
    blurb: 'Shoots over the shallows. High rock stretches her range.' },
  { id: 'caller',  name: 'Tidecaller', hero: 'Sef',   color: '#1f9bb5', dark: '#136a7d', hp: 25, atk: 9,  def: 2, move: 4, rng: [1, 2], spd: 6,  weapon: 'staff',  skill: 'surge',
    blurb: 'Calls the sea itself: shoves enemies into the flood.' },
  { id: 'mender',  name: 'Mender',     hero: 'June',  color: '#f2f0e6', dark: '#c9c2a8', hp: 26, atk: 7,  def: 3, move: 4, rng: [1, 1], spd: 8,  weapon: 'lantern', skill: 'mend',
    blurb: 'Carries the spare flame. Heals allies at range 2.' },
  { id: 'bulwark', name: 'Bulwark',    hero: 'Odo',   color: '#5b6ee1', dark: '#3a47a3', hp: 42, atk: 9,  def: 7, move: 3, rng: [1, 1], spd: 4,  weapon: 'shield', skill: 'aegis',
    blurb: 'A walking harbour wall. Shields the ally beside him.' },
];

// Eight enemy kinds: storm-built husks that walk out of the sea.
export const ENEMIES = [
  { id: 'husk',    name: 'Rust Husk',     color: '#8a6d4f', dark: '#5f4a33', hp: 22, atk: 8,  def: 2, move: 3, rng: [1, 1], spd: 5,  weapon: 'claw',  skill: 'shamble' },
  { id: 'imp',     name: 'Gale Imp',      color: '#9b59d0', dark: '#6d3799', hp: 16, atk: 9,  def: 1, move: 5, rng: [1, 1], spd: 11, weapon: 'claw',  skill: 'gust' },
  { id: 'brute',   name: 'Brine Brute',   color: '#3f7d5c', dark: '#29523c', hp: 40, atk: 12, def: 4, move: 3, rng: [1, 1], spd: 3,  weapon: 'club',  skill: 'slam' },
  { id: 'kelp',    name: 'Kelp Stalker',  color: '#4d9e57', dark: '#2f6b37', hp: 20, atk: 10, def: 2, move: 4, rng: [1, 2], spd: 10, weapon: 'vine',  skill: 'snare' },
  { id: 'spitter', name: 'Storm Spitter', color: '#d05a8a', dark: '#993f63', hp: 18, atk: 9,  def: 1, move: 3, rng: [2, 3], spd: 6,  weapon: 'spit',  skill: 'spray' },
  { id: 'revenant',name: 'Iron Revenant', color: '#6e7a8a', dark: '#454f5c', hp: 34, atk: 11, def: 6, move: 3, rng: [1, 1], spd: 4,  weapon: 'sword', skill: 'dread' },
  { id: 'herald',  name: 'Tempest Herald',color: '#e0a81c', dark: '#a37810', hp: 28, atk: 12, def: 3, move: 4, rng: [1, 2], spd: 8,  weapon: 'staff', skill: 'tempest' },
  { id: 'bell',    name: 'THE DROWNED BELL', color: '#37474f', dark: '#1d2a30', hp: 80, atk: 14, def: 6, move: 2, rng: [1, 2], spd: 5, weapon: 'bell', skill: 'toll', boss: true },
];

// Eighteen named skills: six hero specials, eight enemy traits, four
// field rules every unit lives by (tide, cover, high ground, counter).
export const SKILLS = [
  { id: 'riposte', name: 'Riposte',       who: 'Warden',     text: 'Counters at full strength, even at range 2.' },
  { id: 'charge',  name: 'Charge',        who: 'Lancer',     text: '+3 damage after moving 3+ tiles.' },
  { id: 'volley',  name: 'Volley',        who: 'Archer',     text: 'One arrow per enemy in range.' },
  { id: 'surge',   name: 'Surge',         who: 'Tidecaller', text: 'Shoves target 2 tiles; flood bites 6.' },
  { id: 'mend',    name: 'Mend',          who: 'Mender',     text: 'Restores 14 HP to an ally within 2 tiles.' },
  { id: 'aegis',   name: 'Aegis',         who: 'Bulwark',    text: 'Adjacent allies take 4 less damage.' },
  { id: 'shamble', name: 'Shamble',       who: 'Rust Husk',  text: 'Never stops coming: +1 move when hurt.' },
  { id: 'gust',    name: 'Gust',          who: 'Gale Imp',   text: 'Strikes first in the turn order, always.' },
  { id: 'slam',    name: 'Slam',          who: 'Brine Brute',text: 'Pushes its victim back a tile.' },
  { id: 'snare',   name: 'Snare',         who: 'Kelp Stalker',text: 'Snared units lose 2 move next turn.' },
  { id: 'spray',   name: 'Spray',         who: 'Storm Spitter', text: 'Splashes 3 damage onto neighbours.' },
  { id: 'dread',   name: 'Dread',         who: 'Iron Revenant', text: 'Adjacent heroes lose 2 attack.' },
  { id: 'tempest', name: 'Tempest',       who: 'Tempest Herald', text: 'Calls lightning on the beacon every other round.' },
  { id: 'toll',    name: 'The Toll',      who: 'Drowned Bell', text: 'Every toll floods another column and shakes the shore.' },
  { id: 'tide',    name: 'The Tide',      who: 'The sea',    text: 'Each round the flood takes one more column from the west.' },
  { id: 'cover',   name: 'Cover',         who: 'Pinewood',   text: 'Units in pinewood take 2 less damage.' },
  { id: 'high',    name: 'High Ground',   who: 'High rock',  text: '+2 damage; bows reach one tile farther.' },
  { id: 'counter', name: 'Counter',       who: 'Everyone',   text: 'A defender in range strikes back for half.' },
];

const M = (name, objective, goal, tideStart, rows, heroes, foes, intro) =>
  ({ name, objective, goal, tideStart, rows, heroes, foes, intro });

// Twelve chapters, west sea to east beacon. Heroes deploy at the given
// tiles; foes are [enemyId, x, y]. The tide starts west of tideStart
// and floods one more column at each round's end, eastward: during
// round r the flooded front stands at tideStart + r - 2, and the
// striped column east of it floods when the round ends.
export const CHAPTERS = [
  M('First Light', 'rout', 'Rout every husk', 0,
    ['WW~~....T...', 'W~~..,,..T..', '~~...,,...^.', '~..,,..##...', '~....,,.....', '~~..,....T..', 'W~~....,,...', 'WW~~..T...B.'],
    [[4, 3], [4, 4], [5, 2], [5, 5]],
    [['husk', 8, 2], ['husk', 9, 4], ['husk', 8, 6], ['imp', 10, 3]],
    'The storm left something walking on the beach.'),
  M('Causeway', 'seize', 'Seize the beacon', 1,
    ['WW~~...#....', 'W~~..,,#..T.', '~~..===....^', '~..=...##...', '~..=..,,..B.', '~~.=....T...', 'W~~===......', 'WW~~...,,.T.'],
    [[3, 3], [3, 4], [4, 2], [4, 5], [5, 4]],
    [['husk', 7, 3], ['husk', 8, 5], ['kelp', 9, 2], ['imp', 8, 1]],
    'Hold the causeway before the tide takes it.'),
  M('Pinewood Ambush', 'rout', 'Rout the ambush', 0,
    ['WW~~.T.T.T..', 'W~~.T..T..T.', '~~.T.,,.T...', '~..T.,,,.##.', '~...,,T....B', '~~.T.,,.T...', 'W~~..T...T..', 'WW~~.T.T....'],
    [[3, 3], [3, 4], [4, 2], [4, 5], [5, 4]],
    [['kelp', 7, 2], ['kelp', 8, 5], ['imp', 9, 3], ['husk', 8, 4], ['husk', 10, 6]],
    'The pines are moving. They are not pines.'),
  M('High Rock', 'rout', 'Rout the spitters', 1,
    ['WW~~....^^..', 'W~~..,,.^^T.', '~~...,,.^...', '~..,,..##...', '~....,,..^B.', '~~..,..^^...', 'W~~....,,...', 'WW~~..T...^.'],
    [[4, 3], [4, 4], [5, 2], [5, 5], [6, 4]],
    [['spitter', 9, 1], ['spitter', 10, 4], ['husk', 8, 3], ['husk', 8, 6], ['imp', 10, 2]],
    'Take the high rock or be spat off the shore.'),
  M('The Brute', 'rout', 'Bring down the Brute', 1,
    ['WW~~........', 'W~~..,,..T..', '~~...,,.....', '~..,,..##.B.', '~....,,.....', '~~..,....T..', 'W~~....,,...', 'WW~~..T.....'],
    [[4, 2], [4, 3], [4, 4], [5, 5], [5, 1], [6, 4]],
    [['brute', 9, 3], ['husk', 8, 2], ['husk', 8, 5], ['imp', 10, 4], ['kelp', 9, 6]],
    'Something big is dragging itself out of the surf.'),
  M('Floodplain', 'survive', 'Survive 6 rounds', 2,
    ['WW~~........', 'W~~~~..,,.T.', '~~~~...,,...', '~~~..,,..##B', '~~~....,,...', '~~~~..,..T..', 'W~~~~...,,..', 'WW~~..T.....'],
    [[6, 2], [6, 3], [6, 4], [7, 5], [7, 1], [8, 4]],
    [['husk', 10, 2], ['husk', 10, 5], ['imp', 11, 3], ['kelp', 10, 6], ['spitter', 11, 1]],
    'The plain is drowning. Just stay lit until dawn.'),
  M('Beacon Hill', 'seize', 'Seize the beacon', 1,
    ['WW~~....T...', 'W~~..,,..^^.', '~~...,,.^B^.', '~..,,..###..', '~....,,.....', '~~..,..T....', 'W~~....,,.T.', 'WW~~..T.....'],
    [[4, 3], [4, 4], [5, 2], [5, 5], [6, 4], [6, 6]],
    [['revenant', 8, 2], ['husk', 8, 4], ['husk', 9, 5], ['spitter', 10, 3], ['imp', 9, 1], ['kelp', 8, 6]],
    'The beacon is dark. Someone has to climb and light it.'),
  M('Iron Shore', 'rout', 'Rout the revenants', 2,
    ['WW~~...#....', 'W~~..,,#..T.', '~~..,,.#....', '~..,,..##.B.', '~....,,.....', '~~..,..#..T.', 'W~~....#....', 'WW~~..T..#..'],
    [[5, 2], [5, 3], [5, 4], [6, 5], [6, 1], [7, 4]],
    [['revenant', 9, 2], ['revenant', 9, 5], ['husk', 8, 3], ['imp', 10, 4], ['spitter', 11, 2], ['kelp', 10, 6]],
    'Old armour, older grudges, walking ashore.'),
  M('Herald of Rain', 'rout', 'Silence the Herald', 2,
    ['WW~~....T...', 'W~~..,,.....', '~~...,,..^..', '~..,,..##.B.', '~....,,.....', '~~..,....T..', 'W~~....,,...', 'WW~~..T.....'],
    [[5, 2], [5, 3], [5, 4], [6, 5], [6, 1], [7, 4]],
    [['herald', 10, 3], ['imp', 9, 2], ['imp', 9, 5], ['husk', 8, 4], ['kelp', 10, 6], ['spitter', 11, 1]],
    'It is calling the storm by name. Stop the sentence.'),
  M('The Long Dark', 'survive', 'Survive 8 rounds', 3,
    ['WWWWW.......', 'WW~~..,,..T.', 'W~~...,,....', '~~~..,,..##B', '~~~....,,...', 'W~~..,....T.', 'WW~~....,,..', 'WWWWW..T....'],
    [[7, 2], [7, 3], [7, 4], [8, 5], [8, 1], [9, 4]],
    [['revenant', 10, 2], ['brute', 10, 5], ['imp', 11, 3], ['imp', 11, 6], ['kelp', 10, 1], ['spitter', 11, 4]],
    'Eight rounds of dark. The flame is the only argument.'),
  M('Bell Foundry', 'seize', 'Seize the beacon', 2,
    ['WW~~..#.#...', 'W~~..,,#..T.', '~~...,,.#...', '~..,,..##.B.', '~....,,.#...', '~~..,..#..T.', 'W~~....#....', 'WW~~..T..#..'],
    [[5, 2], [5, 3], [5, 4], [6, 5], [6, 1], [7, 4]],
    [['herald', 10, 2], ['revenant', 9, 4], ['brute', 10, 6], ['imp', 9, 1], ['kelp', 10, 3], ['spitter', 11, 5]],
    'They cast the Bell here, a hundred years drowned.'),
  M('THE DROWNED BELL', 'boss', 'Destroy the Drowned Bell', 2,
    ['WW~~........', 'W~~..,,..T..', '~~...,,..^..', '~..,,..##.B.', '~....,,.....', '~~..,....T..', 'W~~....,,...', 'WW~~..T.....'],
    [[5, 1], [5, 2], [5, 4], [5, 5], [6, 3], [6, 6]],
    [['bell', 9, 3], ['herald', 10, 1], ['revenant', 8, 5], ['imp', 10, 6], ['kelp', 8, 2], ['spitter', 11, 4]],
    'When it tolls, the sea stands up. Ring it silent.'),
];

export const GRID_W = 12;
export const GRID_H = 8;

export const COUNTS = {
  heroes: HEROES.length,
  enemies: ENEMIES.length,
  skills: SKILLS.length,
  chapters: CHAPTERS.length,
  terrains: Object.keys(TERRAIN).length,
};
