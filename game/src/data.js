// data.js — unit classes, terrain rules and the three campaign chapters.
export const TILE = 78, COLS = 12, ROWS = 9;

export const TERRAIN = {
  '.': { name: 'Plain',  cost: 1, evade: 0,  def: 0, color: '#8a9a52', dark: '#7c8c48' },
  'F': { name: 'Forest', cost: 2, evade: 20, def: 1, color: '#476b35', dark: '#3d5e2d' },
  'H': { name: 'Hill',   cost: 2, evade: 10, def: 1, color: '#a8895a', dark: '#987a4e', rangeBonus: 1, hitBonus: 10 },
  'W': { name: 'River',  cost: 99, evade: 0, def: 0, color: '#3d6e8f', dark: '#35627f', blocked: true },
  'B': { name: 'Bridge', cost: 1, evade: 0,  def: 0, color: '#9a7a52', dark: '#8a6c46' },
  'T': { name: 'Fort',   cost: 1, evade: 15, def: 2, color: '#8d8578', dark: '#7c7568', heal: 6 },
  'R': { name: 'Ruins',  cost: 2, evade: 15, def: 1, color: '#7a7264', dark: '#6b6455' },
};

export const CLASSES = {
  knight:  { label: 'Knight',   glyph: '♞', hp: 30, atk: 11, def: 6, move: 4, range: [1, 1], speed: 6,  ability: 'Shieldwall', abilityText: '+4 DEF until next round' },
  cavalry: { label: 'Cavalry',  glyph: '♜', hp: 26, atk: 10, def: 4, move: 7, range: [1, 1], speed: 9,  ability: 'Charge',     abilityText: '+5 damage if moved 4+ tiles' },
  archer:  { label: 'Archer',   glyph: '♝', hp: 20, atk: 10, def: 2, move: 5, range: [2, 3], speed: 8,  ability: 'Volley',     abilityText: 'strike at range 2–4, −3 damage' },
  mage:    { label: 'Pyromancer', glyph: '♟', hp: 18, atk: 13, def: 1, move: 4, range: [1, 2], speed: 7, ability: 'Ember Nova', abilityText: 'fire hits target + adjacent foes' },
  cleric:  { label: 'Cleric',   glyph: '✚', hp: 20, atk: 7,  def: 3, move: 5, range: [1, 2], speed: 7,  ability: 'Mend',       abilityText: 'heal an ally for 12 HP' },
  brute:   { label: 'Cinder Brute', glyph: '♞', hp: 34, atk: 12, def: 5, move: 4, range: [1, 1], speed: 5 },
  raider:  { label: 'Ash Raider',   glyph: '♜', hp: 24, atk: 10, def: 3, move: 6, range: [1, 1], speed: 8 },
  hexer:   { label: 'Hexer',        glyph: '♟', hp: 18, atk: 12, def: 1, move: 4, range: [1, 2], speed: 7 },
  slinger: { label: 'Slinger',      glyph: '♝', hp: 19, atk: 9,  def: 2, move: 5, range: [2, 3], speed: 8 },
  warlord: { label: 'Warlord Vex',  glyph: '♛', hp: 48, atk: 15, def: 7, move: 5, range: [1, 2], speed: 8 },
};

const P = (cls, name, x, y) => ({ cls, name, x, y, side: 'player' });
const E = (cls, name, x, y) => ({ cls, name, x, y, side: 'enemy' });

export const CHAPTERS = [
  {
    title: 'Chapter 1 — The Ford of Cinders',
    objective: 'Rout the ash raiders holding the ford.',
    map: [
      '....FF...HH.',
      '..F....W..F..',
      '.....F.W.H...',
      '.HH....B....F',
      '....F..B..T..',
      '..F....W...H.',
      '....R..W.F...',
      '.F.....W..F..',
      '....HH...FF..',
    ],
    units: [
      P('knight', 'Ser Bram', 1, 4), P('cavalry', 'Yara', 1, 2), P('archer', 'Fenwick', 0, 5),
      P('mage', 'Odile', 0, 3), P('cleric', 'Sister Wren', 1, 6),
      E('raider', 'Raider', 9, 3), E('raider', 'Raider', 10, 5), E('slinger', 'Slinger', 10, 2),
      E('brute', 'Brute', 9, 4), E('hexer', 'Hexer', 11, 4), E('raider', 'Raider', 8, 6),
    ],
  },
  {
    title: 'Chapter 2 — Ruins of the Ninth Bell',
    objective: 'Take the ruins. The hexers hold the high ground.',
    map: [
      '.FF...RR...H.',
      '....F.RR.F...',
      '.H....WW...F.',
      '...F..BB..H..',
      '.T....WW...T.',
      '....F.WW.F...',
      '.H....RR...H.',
      '...F..RR..F..',
      '.FF...RR...F.',
    ],
    units: [
      P('knight', 'Ser Bram', 1, 4), P('cavalry', 'Yara', 0, 2), P('archer', 'Fenwick', 0, 6),
      P('mage', 'Odile', 1, 3), P('cleric', 'Sister Wren', 0, 4),
      E('brute', 'Brute', 8, 4), E('hexer', 'Hexer', 9, 1), E('hexer', 'Hexer', 9, 7),
      E('slinger', 'Slinger', 10, 3), E('raider', 'Raider', 8, 2), E('raider', 'Raider', 8, 6),
      E('brute', 'Brute', 10, 5),
    ],
  },
  {
    title: 'Chapter 3 — The Ashen Banner',
    objective: 'Defeat Warlord Vex beneath his own banner.',
    map: [
      'HH..F....F.HH',
      'H....TT....H.',
      '..F..TT..F...',
      '....FFFF.....',
      '.F...RR...F..',
      '....FFFF.....',
      '..H..WW..H...',
      '.F...BB...F..',
      '....F..F.....',
    ],
    units: [
      P('knight', 'Ser Bram', 5, 8), P('cavalry', 'Yara', 3, 7), P('archer', 'Fenwick', 4, 8),
      P('mage', 'Odile', 7, 8), P('cleric', 'Sister Wren', 6, 8),
      E('warlord', 'Warlord Vex', 6, 1), E('brute', 'Brute', 4, 2), E('brute', 'Brute', 7, 2),
      E('hexer', 'Hexer', 3, 1), E('hexer', 'Hexer', 8, 1), E('slinger', 'Slinger', 2, 3),
      E('slinger', 'Slinger', 9, 3), E('raider', 'Raider', 5, 4),
    ],
  },
];
