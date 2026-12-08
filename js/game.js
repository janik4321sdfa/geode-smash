// Geode Smash Tycoon - game rules and economy (no rendering here)
import {
  RARITIES, WORLDS, UPGRADES, BASE_GEODE_HP, BASE_GEM_VALUE, upgradeCost,
  hammerDamage, robotRate, robotDamage, polishMult, luckMult, cartPause,
  goldChance, GOLD_MULT, DAILY, FIRST_GOALS,
  FEVER_SECS, FEVER_DMG, FEVER_COINS, FEVER_CRIT, FEVER_FILL, FEVER_DECAY, FEVER_ROCK,
  BOSS_EVERY, BOSS_HP, BOSS_COINS, BONUS_COIN_SECS,
} from './data.js';

export const ALBUM_BONUS = 0.03;
export const OFFLINE_CAP = 2 * 3600;
export const OFFLINE_RATE = 0.5;
export const RUSH_SECS = 90;
export const ROCKS_PER_LEVEL = 3;
export const CRIT_CHANCE = 0.08;
export const CRIT_MULT = 5;

function todayKey(d = new Date()) {
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return todayKey(d);
}

export function defaultState() {
  return {
    v: 1,
    coins: 0,
    lifetime: 0,
    upg: { hammer: 0, robot: 0, polish: 0, luck: 0, cart: 0, gold: 0 },
    world: 0,
    unlocked: [true, false, false, false, false],
    rockLv: [0, 0, 0, 0, 0],
    smashedIn: [0, 0, 0, 0, 0],
    smashed: 0,
    album: {},
    best: -1,
    goal: 0,
    goalBase: 0,
    lucky: 1,
    dailyDay: '',
    dailyStreak: 0,
    lastSeen: Date.now(),
    rushLeft: 0,
    tut: 0,
    muted: false,
    goldFound: 0,
    playSecs: 0,
    bossIn: BOSS_EVERY - 1,
    bossWins: 0,
    music: true,
    fevers: 0,
    bonuses: 0,
  };
}

export class Game {
  constructor(saved) {
    const d = defaultState();
    this.s = Object.assign(d, saved || {});
    this.s.upg = Object.assign(d.upg, (saved && saved.upg) || {});
    for (const k of ['unlocked', 'rockLv', 'smashedIn']) {
      const base = defaultState()[k];
      const arr = Array.isArray(this.s[k]) ? this.s[k] : base;
      this.s[k] = base.map((v, i) => (arr[i] === undefined ? v : arr[i]));
    }
    this.rock = null;
    this.combo = 0;
    this.comboT = 0;
    this.fever = 0;      // meter 0..1
    this.feverLeft = 0;  // seconds of active fever
  }

  feverActive() { return this.feverLeft > 0; }

  startFever() {
    this.feverLeft = FEVER_SECS;
    this.fever = 0;
    this.s.fevers++;
  }

  // rocks left before the boss (0 = next rock is the boss)
  bossIn() { return Math.max(0, this.s.bossIn); }

  // ---------- derived numbers ----------
  get worldDef() { return WORLDS[this.s.world]; }

  rockLevel() { return this.s.rockLv[this.s.world]; }

  rockHp(lv = this.rockLevel(), w = this.s.world) {
    return BASE_GEODE_HP * WORLDS[w].hp * Math.pow(1.1, lv);
  }

  rockValue(lv = this.rockLevel(), w = this.s.world) {
    return BASE_GEM_VALUE * WORLDS[w].value * Math.pow(1.115, lv);
  }

  albumCount() { return Object.keys(this.s.album).length; }

  albumMult() { return 1 + ALBUM_BONUS * this.albumCount(); }

  rushActive() { return this.s.rushLeft > 0; }

  coinMult() {
    return polishMult(this.s.upg.polish) * this.albumMult() * (this.rushActive() ? 2 : 1)
      * (this.feverActive() ? FEVER_COINS : 1);
  }

  hitDamage() {
    const comboMult = 1 + Math.min(this.combo, 50) * 0.02;
    return hammerDamage(this.s.upg.hammer) * comboMult * (this.feverActive() ? FEVER_DMG : 1);
  }

  robotHitsPerSec() { return robotRate(this.s.upg.robot); }

  robotDps() {
    return this.robotHitsPerSec() * robotDamage(this.s.upg.hammer, this.s.upg.robot);
  }

  rarityWeights(lucky = false) {
    const l = luckMult(this.s.upg.luck);
    return RARITIES.map((r) => {
      if (lucky && r.id < 2) return 0;
      return r.weight * Math.pow(l, Math.sqrt(r.id));
    });
  }

  expectedMult() {
    const w = this.rarityWeights();
    const tot = w.reduce((a, b) => a + b, 0);
    let e = 0;
    RARITIES.forEach((r, i) => { e += (w[i] / tot) * r.mult; });
    const g = goldChance(this.s.upg.gold);
    return e * (1 + g * (GOLD_MULT - 1));
  }

  // coins per second from the robot alone (used for offline + rewards)
  idleIncome() {
    const dps = this.robotDps();
    if (dps <= 0) return 0;
    const hp = this.rockHp();
    const cycle = hp / dps + cartPause(this.s.upg.cart) + 1.2;
    const value = this.rockValue() * this.expectedMult() * polishMult(this.s.upg.polish) * this.albumMult();
    return value / cycle;
  }

  // a fair "active play" income estimate for rewards (robot + ~3 taps/s)
  activeIncome() {
    const dps = this.robotDps() + 3 * hammerDamage(this.s.upg.hammer);
    const hp = this.rockHp();
    const cycle = hp / dps + cartPause(this.s.upg.cart) + 1.2;
    const value = this.rockValue() * this.expectedMult() * polishMult(this.s.upg.polish) * this.albumMult();
    return value / cycle;
  }

  // ---------- rocks ----------
  rollRarity(lucky) {
    const w = this.rarityWeights(lucky);
    const tot = w.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot;
    for (let i = 0; i < w.length; i++) {
      r -= w[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  newRock(forceLucky = false) {
    const lucky = !!forceLucky;
    const boss = !lucky && this.s.bossIn <= 0;
    const gold = !lucky && !boss && Math.random() < goldChance(this.s.upg.gold);
    const hp = this.rockHp() * (gold ? 1.5 : 1) * (lucky ? 1.2 : 1) * (boss ? BOSS_HP : 1);
    this.rock = {
      hp,
      maxHp: hp,
      rarity: this.rollRarity(lucky || boss),
      gold,
      lucky,
      boss,
      world: this.s.world,
      level: this.rockLevel(),
      seed: Math.random() * 100,
    };
    return this.rock;
  }

  // returns {dmg, crit, broke}
  hit(kind = 'tap') {
    const r = this.rock;
    if (!r || r.hp <= 0) return null;
    let dmg;
    let crit = false;
    let feverStart = false;
    if (kind === 'tap') {
      this.combo = Math.min(this.combo + 1, 999);
      this.comboT = 0.75;
      dmg = this.hitDamage();
      const cc = CRIT_CHANCE + (this.feverActive() ? FEVER_CRIT : 0);
      if (Math.random() < cc) {
        dmg *= CRIT_MULT;
        crit = true;
      }
      if (!this.feverActive()) {
        this.fever += FEVER_FILL * (1 + Math.min(this.combo, 40) / 40);
        if (this.fever >= 1) {
          this.startFever();
          feverStart = true;
        }
      }
    } else {
      dmg = kind;
    }
    r.hp -= dmg;
    const broke = r.hp <= 0;
    if (broke) r.hp = 0;
    return { dmg, crit, broke, feverStart };
  }

  // reward for the broken rock. Returns details for the reveal.
  crack() {
    const r = this.rock;
    const rar = RARITIES[r.rarity];
    let value = this.rockValue(r.level, r.world) * rar.mult * this.coinMult();
    if (r.gold) value *= GOLD_MULT;
    if (r.boss) value *= BOSS_COINS;
    value = Math.max(1, Math.round(value));
    if (this.combo > 0 && !this.feverActive()) {
      this.fever = Math.min(0.999, this.fever + FEVER_ROCK * (r.boss ? 3 : 1));
    }
    if (r.boss) {
      this.s.bossIn = BOSS_EVERY - 1;
      this.s.bossWins++;
    } else if (!r.lucky) {
      this.s.bossIn = Math.max(0, this.s.bossIn - 1);
    }
    const key = r.world + '_' + r.rarity;
    const isNew = !this.s.album[key];
    this.s.album[key] = (this.s.album[key] || 0) + 1;
    if (r.rarity > this.s.best) this.s.best = r.rarity;
    if (r.gold) this.s.goldFound++;
    this.addCoins(value);
    this.s.smashed++;
    this.s.smashedIn[r.world]++;
    let levelUp = false;
    if (this.s.smashedIn[r.world] % ROCKS_PER_LEVEL === 0) {
      this.s.rockLv[r.world]++;
      levelUp = true;
    }
    return {
      value, rarity: r.rarity, gold: r.gold, lucky: r.lucky, boss: !!r.boss, fever: this.feverActive(),
      isNew, levelUp, key, world: r.world,
    };
  }

  addCoins(v) {
    this.s.coins += v;
    this.s.lifetime += v;
  }

  // hold = no rock to hit right now (reveal / next rock rolling in): combo is kept alive
  tick(dt, hold = false) {
    this.s.playSecs += dt;
    if (this.comboT > 0 && !hold) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    if (this.s.rushLeft > 0) this.s.rushLeft = Math.max(0, this.s.rushLeft - dt);
    if (this.feverLeft > 0) this.feverLeft = Math.max(0, this.feverLeft - dt);
    else if (this.combo === 0 && this.fever > 0) this.fever = Math.max(0, this.fever - FEVER_DECAY * dt);
  }

  // flying bonus orb reward
  claimBonus() {
    this.s.bonuses++;
    const r = Math.random();
    if (r < 0.15) {
      this.s.lucky += 1;
      return { kind: 'lucky' };
    }
    if (r < 0.45 && !this.feverActive()) {
      this.startFever();
      return { kind: 'fever' };
    }
    const coins = Math.round(Math.max(25, this.activeIncome() * BONUS_COIN_SECS));
    this.addCoins(coins);
    return { kind: 'coins', coins };
  }

  pause() { return cartPause(this.s.upg.cart); }

  // ---------- upgrades ----------
  upgradeDef(id) { return UPGRADES.find((u) => u.id === id); }

  // how many levels and total cost for buy mode (1, 10, or 'max')
  buyQuote(id, mode) {
    const u = this.upgradeDef(id);
    let lvl = this.s.upg[id];
    let n = 0;
    let cost = 0;
    const want = mode === 'max' ? 1e9 : mode;
    while (n < want && lvl < u.max) {
      const c = upgradeCost(u, lvl);
      if (mode === 'max' && cost + c > this.s.coins) break;
      cost += c;
      lvl++;
      n++;
    }
    if (mode === 'max' && n === 0 && lvl < u.max) {
      return { n: 1, cost: upgradeCost(u, lvl), maxed: false };
    }
    return { n, cost, maxed: this.s.upg[id] >= u.max };
  }

  buy(id, mode) {
    const q = this.buyQuote(id, mode);
    if (q.maxed || q.n === 0 || q.cost > this.s.coins) return false;
    this.s.coins -= q.cost;
    this.s.upg[id] += q.n;
    return q.n;
  }

  // ---------- worlds ----------
  canTravel(i) { return !this.s.unlocked[i] && this.s.coins >= WORLDS[i].cost; }

  unlockWorld(i) {
    if (this.s.unlocked[i]) return true;
    if (this.s.coins < WORLDS[i].cost) return false;
    this.s.coins -= WORLDS[i].cost;
    this.s.unlocked[i] = true;
    return true;
  }

  // ---------- goals ----------
  goalDef(idx = this.s.goal) {
    if (idx < FIRST_GOALS.length) return FIRST_GOALS[idx];
    const k = idx - FIRST_GOALS.length;
    const kinds = ['crack', 'rockLv', 'album', 'crack', 'rarity', 'buyAny'];
    const kind = kinds[k % kinds.length];
    const round = Math.floor(k / kinds.length);
    switch (kind) {
      case 'crack': {
        const n = 40 + 30 * Math.floor(k / 3);
        return { type: 'crack', n, text: 'Smash ' + n + ' rocks' };
      }
      case 'rockLv': {
        const n = this.rockLevel() + 5;
        return { type: 'rockLv', n, text: 'Reach Rock Level ' + n, fixed: true };
      }
      case 'album': {
        const n = Math.min(40, this.albumCount() + 2);
        return { type: 'album', n, text: 'Find ' + n + ' different gems' };
      }
      case 'rarity': {
        const n = Math.min(7, 3 + round);
        return { type: 'rarity', n, text: 'Find a ' + RARITIES[n].label + ' gem' };
      }
      default: {
        const n = 10 + 5 * round;
        return { type: 'buyAny', n, text: 'Buy ' + n + ' upgrades', base: true };
      }
    }
  }

  totalUpgrades() {
    return Object.values(this.s.upg).reduce((a, b) => a + b, 0);
  }

  goalProgress(g = this.currentGoal()) {
    const s = this.s;
    switch (g.type) {
      case 'crack': return [Math.min(g.n, s.smashed - s.goalBase), g.n];
      case 'upgrade': return [Math.min(g.n, s.upg[g.id]), g.n];
      case 'rarity': return [s.best >= g.n ? 1 : 0, 1];
      case 'world': return [s.unlocked[g.n] ? 1 : 0, 1];
      case 'album': return [Math.min(g.n, this.albumCount()), g.n];
      case 'rockLv': return [Math.min(g.n, this.rockLevel()), g.n];
      case 'buyAny': return [Math.min(g.n, this.totalUpgrades() - s.goalBase), g.n];
      default: return [0, 1];
    }
  }

  currentGoal() {
    if (!this._goalCache || this._goalCache.idx !== this.s.goal) {
      this._goalCache = { idx: this.s.goal, def: this.goalDef() };
    }
    return this._goalCache.def;
  }

  goalReward() {
    const secs = 30;
    const v = Math.max(30, this.activeIncome() * secs);
    return { coins: Math.round(v), lucky: this.s.goal % 3 === 2 ? 1 : 0 };
  }

  goalDone() {
    const [a, b] = this.goalProgress();
    return a >= b;
  }

  claimGoal() {
    if (!this.goalDone()) return null;
    const rw = this.goalReward();
    this.addCoins(rw.coins);
    this.s.lucky += rw.lucky;
    this.s.goal++;
    this._goalCache = null;
    const g = this.currentGoal();
    this.s.goalBase = g.type === 'buyAny' ? this.totalUpgrades() : this.s.smashed;
    return rw;
  }

  // ---------- daily ----------
  dailyAvailable() { return this.s.dailyDay !== todayKey(); }

  dailyIndex() {
    if (!this.dailyAvailable()) return this.s.dailyStreak % DAILY.length;
    const cont = this.s.dailyDay === yesterdayKey();
    return cont ? (this.s.dailyStreak + 1) % DAILY.length : 0;
  }

  dailyReward(idx = this.dailyIndex()) {
    const d = DAILY[idx];
    const coins = Math.round(Math.max(d.min, this.activeIncome() * d.secs));
    return { coins, lucky: d.lucky };
  }

  claimDaily() {
    if (!this.dailyAvailable()) return null;
    const cont = this.s.dailyDay === yesterdayKey();
    const idx = this.dailyIndex();
    const rw = this.dailyReward(idx);
    this.s.dailyStreak = cont ? this.s.dailyStreak + 1 : 0;
    this.s.dailyDay = todayKey();
    this.addCoins(rw.coins);
    this.s.lucky += rw.lucky;
    return { ...rw, idx };
  }

  // ---------- offline ----------
  offlineEarnings() {
    const secs = Math.min(OFFLINE_CAP, Math.max(0, (Date.now() - (this.s.lastSeen || Date.now())) / 1000));
    if (secs < 60) return null;
    const v = Math.round(this.idleIncome() * secs * OFFLINE_RATE);
    if (v <= 0) return null;
    return { coins: v, secs };
  }
}
