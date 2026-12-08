// Geode Smash Tycoon - game data (all tuning lives here)

export const SAVE_KEY = 'geode_smash_save_v1';

// Rarity table. weight = base drop weight, mult = gem value multiplier
export const RARITIES = [
  { id: 0, name: 'Quartz',   label: 'Common',    weight: 600, mult: 1,    color: '#e9f1ff', glow: '#bcd6ff', css: '#cfdcf0' },
  { id: 1, name: 'Amethyst', label: 'Uncommon',  weight: 220, mult: 2.5,  color: '#a35cff', glow: '#b67bff', css: '#a66bff' },
  { id: 2, name: 'Citrine',  label: 'Rare',      weight: 100, mult: 6,    color: '#ffb21e', glow: '#ffc24d', css: '#ffb52e' },
  { id: 3, name: 'Emerald',  label: 'Epic',      weight: 50,  mult: 15,   color: '#19e07a', glow: '#3dff98', css: '#22d47a' },
  { id: 4, name: 'Sapphire', label: 'Legendary', weight: 20,  mult: 40,   color: '#2f7bff', glow: '#5c9bff', css: '#3f86ff' },
  { id: 5, name: 'Ruby',     label: 'Mythic',    weight: 8,   mult: 100,  color: '#ff2d55', glow: '#ff5577', css: '#ff3b5f' },
  { id: 6, name: 'Diamond',  label: 'Ultra',     weight: 1.8, mult: 300,  color: '#ffffff', glow: '#e6f6ff', css: '#e8f7ff' },
  { id: 7, name: 'Prismatic',label: 'Secret',    weight: 0.2, mult: 1500, color: '#ff7bf0', glow: '#ffffff', css: 'rainbow' },
];

// Worlds. hp/value multiply the base geode. cost = coins to unlock.
export const WORLDS = [
  {
    id: 0, name: 'Pebble River', short: 'River', cost: 0, hp: 1, value: 1,
    sky: ['#2fbcff', '#b8f0ff'], fog: '#8fdcff', table: '#e8923a', tableDark: '#9a521c',
    shell: ['#9a8a7a', '#75685b', '#b8a894'], band: '#fff3dc', decor: 'river', accent: '#2fd0ff',
  },
  {
    id: 1, name: 'Sunny Canyon', short: 'Canyon', cost: 3000, hp: 9, value: 10,
    sky: ['#ff7a2e', '#ffd36b'], fog: '#ffb35c', table: '#f09a4a', tableDark: '#a8521a',
    shell: ['#cf7a3c', '#a45524', '#e89a5a'], band: '#fff0d0', decor: 'canyon', accent: '#ff7a1a',
  },
  {
    id: 2, name: 'Frosty Cave', short: 'Frost', cost: 150000, hp: 80, value: 90,
    sky: ['#2f4fff', '#86dcff'], fog: '#6fb4ff', table: '#5fb0ee', tableDark: '#2f6aa8',
    shell: ['#86a6c8', '#5f7fa6', '#b6d2ee'], band: '#f2fdff', decor: 'frost', accent: '#4ff0ff',
  },
  {
    id: 3, name: 'Lava Mountain', short: 'Lava', cost: 8000000, hp: 700, value: 800,
    sky: ['#4a0628', '#ff4a1a'], fog: '#b8301a', table: '#5a3e36', tableDark: '#2e1f1b',
    shell: ['#423734', '#2a2221', '#5e4e4c'], band: '#ffc070', decor: 'lava', accent: '#ff6a00',
  },
  {
    id: 4, name: 'Star Crater', short: 'Star', cost: 450000000, hp: 6000, value: 7500,
    sky: ['#10043e', '#7a2ce0'], fog: '#3e1f8a', table: '#4a4290', tableDark: '#262150',
    shell: ['#544a78', '#342d52', '#7a6cae'], band: '#e2d4ff', decor: 'star', accent: '#d36bff',
  },
];

// Fever (active-play reward), Boss geode, flying bonus
export const FEVER_SECS = 8;
export const FEVER_DMG = 2;
export const FEVER_COINS = 2;
export const FEVER_CRIT = 0.2;
export const FEVER_FILL = 0.004;   // per tap, x(1 + combo/40) up to x2  (~140 taps = ~35 s)
export const FEVER_ROCK = 0.06;    // per rock smashed while the player is tapping (combo > 0)
export const FEVER_DECAY = 0.07;   // per second while not tapping
export const BOSS_EVERY = 10;      // every 10th rock is a Boss
export const BOSS_HP = 4;
export const BOSS_COINS = 1.5;     // on top of guaranteed Rare+ gem
export const BONUS_COIN_SECS = 12; // flying bonus = N seconds of active income
export const BONUS_FIRST = [25, 40];
export const BONUS_EVERY = [35, 55];
export const BONUS_FLY_SECS = 7;

export const BASE_GEODE_HP = 6;
export const BASE_GEM_VALUE = 4;

// Upgrades. cost(l) = base * growth^l
export const UPGRADES = [
  { id: 'hammer', name: 'Hammer',     desc: 'Hit harder',             base: 12,  growth: 1.18, max: 999, icon: 'hammer' },
  { id: 'robot',  name: 'Robo Arm',   desc: 'Hits rocks for you',     base: 60,  growth: 1.22, max: 999, icon: 'robot' },
  { id: 'polish', name: 'Gem Polish', desc: 'Gems sell for more',     base: 150, growth: 1.24, max: 999, icon: 'polish' },
  { id: 'luck',   name: 'Lucky Lamp', desc: 'Find rare gems more',    base: 120, growth: 1.32, max: 30,  icon: 'lamp' },
  { id: 'cart',   name: 'Fast Cart',  desc: 'Next rock comes faster', base: 90,  growth: 1.55, max: 10,  icon: 'cart' },
  { id: 'gold',   name: 'Gold Finder',desc: 'More golden rocks',      base: 400, growth: 1.45, max: 15,  icon: 'gold' },
];

export function upgradeCost(u, lvl) {
  return Math.ceil(u.base * Math.pow(u.growth, lvl));
}

// Derived stats from upgrade levels
export function hammerDamage(lvl) { return (1 + lvl) * Math.pow(1.07, lvl); }
export function robotRate(lvl) { return lvl <= 0 ? 0 : Math.min(14, 0.6 + 0.25 * (lvl - 1)); }
export function robotDamage(hLvl, rLvl) { return hammerDamage(hLvl) * (0.6 + 0.02 * rLvl); }
export function polishMult(lvl) { return 1 + 0.2 * lvl; }
export function luckMult(lvl) { return 1 + 0.07 * lvl; }
export function cartPause(lvl) { return 1.1 * Math.pow(0.85, lvl); }
export function goldChance(lvl) { return 0.02 + 0.006 * lvl; }
export const GOLD_MULT = 7;

// Daily gift: 7 day cycle. Reward = seconds of income (min floor) + lucky rocks
export const DAILY = [
  { secs: 60,  min: 50,   lucky: 0 },
  { secs: 90,  min: 80,   lucky: 1 },
  { secs: 120, min: 120,  lucky: 0 },
  { secs: 180, min: 200,  lucky: 1 },
  { secs: 240, min: 300,  lucky: 1 },
  { secs: 300, min: 500,  lucky: 2 },
  { secs: 600, min: 1000, lucky: 3 },
];

// Handcrafted first goals (onboarding), then generated goals
export const FIRST_GOALS = [
  { type: 'crack', n: 3, text: 'Smash 3 rocks' },
  { type: 'upgrade', id: 'hammer', n: 3, text: 'Make the Hammer level 3' },
  { type: 'upgrade', id: 'robot', n: 1, text: 'Get the Robo Arm' },
  { type: 'rarity', n: 1, text: 'Find a purple Amethyst' },
  { type: 'crack', n: 25, text: 'Smash 25 rocks' },
  { type: 'upgrade', id: 'luck', n: 1, text: 'Get the Lucky Lamp' },
  { type: 'rarity', n: 2, text: 'Find a Rare gem' },
  { type: 'upgrade', id: 'polish', n: 2, text: 'Gem Polish level 2' },
  { type: 'world', n: 1, text: 'Travel to Sunny Canyon' },
  { type: 'album', n: 10, text: 'Find 10 different gems' },
];
