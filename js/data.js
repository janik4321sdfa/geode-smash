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
    sky: ['#7fd3ff', '#d9f4ff'], fog: '#bfe8ff', table: '#c98a4b', tableDark: '#8a5a2b',
    shell: ['#8d8377', '#6f665c', '#a59b8e'], band: '#e8e2d6', decor: 'river',
  },
  {
    id: 1, name: 'Sunny Canyon', short: 'Canyon', cost: 3000, hp: 9, value: 10,
    sky: ['#ffb36b', '#ffe2b3'], fog: '#ffd29a', table: '#d9a066', tableDark: '#9c6431',
    shell: ['#c07a45', '#9a5a2e', '#d89a63'], band: '#ffe7c7', decor: 'canyon',
  },
  {
    id: 2, name: 'Frosty Cave', short: 'Frost', cost: 150000, hp: 80, value: 90,
    sky: ['#4b6fd6', '#a9d4ff'], fog: '#9cc4f5', table: '#7ea6c9', tableDark: '#4d6f8e',
    shell: ['#8aa0b8', '#6a7f96', '#b4c7da'], band: '#f2fbff', decor: 'frost',
  },
  {
    id: 3, name: 'Lava Mountain', short: 'Lava', cost: 8000000, hp: 700, value: 800,
    sky: ['#3a0f1e', '#a3301f'], fog: '#6e2418', table: '#4a3a36', tableDark: '#2a201d',
    shell: ['#3b3533', '#272221', '#55494a'], band: '#ffb070', decor: 'lava',
  },
  {
    id: 4, name: 'Star Crater', short: 'Star', cost: 450000000, hp: 6000, value: 7500,
    sky: ['#0b0b2e', '#3a1f6e'], fog: '#241a4d', table: '#3b3a5c', tableDark: '#22213a',
    shell: ['#4a4560', '#2f2b42', '#6b6390'], band: '#d6c8ff', decor: 'star',
  },
];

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
