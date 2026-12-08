// Geode Smash Tycoon - UI + game loop glue
import { sdk } from './sdk.js';
import { sfx } from './audio.js';
import { Game, ALBUM_BONUS, RUSH_SECS } from './game.js';
import { Stage } from './scene.js';
import {
  RARITIES, WORLDS, UPGRADES, DAILY, hammerDamage, robotRate, polishMult, luckMult, cartPause, goldChance,
  BONUS_FIRST, BONUS_EVERY, BONUS_FLY_SECS, BOSS_EVERY, FEVER_SECS,
} from './data.js';

const rand = (a, b) => a + Math.random() * (b - a);
const CONFETTI_COLORS = ['#ff5d7a', '#ffc93c', '#4fd36b', '#3fa8ff', '#b067ff', '#ff8a2a', '#2fe0d0'];
const COMBO_STEPS = [10, 25, 50, 100, 200, 300, 500, 750, 999];

const $ = (s) => document.querySelector(s);
const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

export function fmt(n) {
  if (!isFinite(n)) return '0';
  n = Math.max(0, n);
  if (n < 1000) return String(Math.floor(n));
  let i = 0;
  while (n >= 1000 && i < SUF.length - 1) { n /= 1000; i++; }
  const s = n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : String(Math.floor(n));
  return s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') + SUF[i];
}

function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + String(r).padStart(2, '0');
}

// ---------- icons ----------
function gemSvg(color, size = 24, extra = '') {
  const fill = color === 'rainbow' ? 'url(#rbw)' : color;
  return `<svg class="gem-ico ${extra}" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M9 4h14l7 8-14 17L2 12z" fill="${fill}" stroke="#2b1a4a" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M2 12h28M9 4l3 8 4 17 4-17 3-8M12 12l4-8 4 8" fill="none" stroke="#2b1a4a" stroke-opacity=".35" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M10 6.5 8 11" stroke="#fff" stroke-opacity=".8" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

const COIN_SVG = `<svg class="coin-ico" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#ffc93c" stroke="#a86a00" stroke-width="2.5"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#e59a00" stroke-width="2"/><path d="M12 10.5c1.2-1 2.4-1.4 4-1.4" stroke="#fff6c8" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>`;

const ICONS = {
  hammer: `<svg viewBox="0 0 48 48"><rect x="21" y="18" width="6" height="26" rx="3" fill="#b0743d" stroke="#3a2412" stroke-width="2.5"/><rect x="8" y="6" width="32" height="14" rx="4" fill="#aeb7c2" stroke="#2b3138" stroke-width="2.5"/><rect x="11" y="9" width="12" height="3" rx="1.5" fill="#fff" opacity=".7"/></svg>`,
  robot: `<svg viewBox="0 0 48 48"><rect x="10" y="16" width="28" height="22" rx="7" fill="#7fa7ff" stroke="#1f2f66" stroke-width="2.5"/><circle cx="19" cy="27" r="4" fill="#fff"/><circle cx="29" cy="27" r="4" fill="#fff"/><circle cx="19" cy="27" r="2" fill="#1f2f66"/><circle cx="29" cy="27" r="2" fill="#1f2f66"/><path d="M24 16V9" stroke="#1f2f66" stroke-width="2.5"/><circle cx="24" cy="8" r="3.5" fill="#ffc93c" stroke="#1f2f66" stroke-width="2"/><rect x="18" y="33" width="12" height="2.6" rx="1.3" fill="#1f2f66"/></svg>`,
  polish: `<svg viewBox="0 0 48 48"><path d="M14 8h20l8 10-18 22L6 18z" fill="#5fd3ff" stroke="#123a55" stroke-width="2.5" stroke-linejoin="round"/><path d="M6 18h36" stroke="#123a55" stroke-width="2" opacity=".5"/><path d="M38 4l1.6 3.4L43 9l-3.4 1.6L38 14l-1.6-3.4L33 9l3.4-1.6z" fill="#fff" stroke="#123a55" stroke-width="1.5"/></svg>`,
  lamp: `<svg viewBox="0 0 48 48"><path d="M24 6a13 13 0 0 0-8 23v5h16v-5A13 13 0 0 0 24 6z" fill="#ffe066" stroke="#7a5200" stroke-width="2.5"/><rect x="17" y="36" width="14" height="6" rx="2" fill="#8a96a8" stroke="#2b3138" stroke-width="2.5"/><path d="M20 16c1.4-2 3-3 5.5-3" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>`,
  cart: `<svg viewBox="0 0 48 48"><path d="M6 14h36l-5 18H11z" fill="#ff8f4a" stroke="#5a2400" stroke-width="2.5" stroke-linejoin="round"/><circle cx="16" cy="38" r="4.5" fill="#56606e" stroke="#20252c" stroke-width="2.5"/><circle cx="33" cy="38" r="4.5" fill="#56606e" stroke="#20252c" stroke-width="2.5"/><circle cx="20" cy="12" r="5" fill="#a58b72" stroke="#3d2c1e" stroke-width="2"/><circle cx="29" cy="11" r="4" fill="#8d7b6a" stroke="#3d2c1e" stroke-width="2"/></svg>`,
  gold: `<svg viewBox="0 0 48 48"><path d="M24 7c9 0 16 7 16 16 0 6-4 13-16 18C12 36 8 29 8 23 8 14 15 7 24 7z" fill="#ffcf3a" stroke="#7a5200" stroke-width="2.5"/><path d="M16 18c2-4 5-6 9-6" stroke="#fff6c8" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M33 30l1.4 3 3 1.4-3 1.4-1.4 3-1.4-3-3-1.4 3-1.4z" fill="#fff"/></svg>`,
  map: `<svg viewBox="0 0 48 48"><path d="M6 12l12-5 12 5 12-5v29l-12 5-12-5-12 5z" fill="#9de07a" stroke="#1f4d14" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 7v29M30 12v29" stroke="#1f4d14" stroke-width="2" opacity=".5"/><path d="M32 18c0 4-4 8-4 8s-4-4-4-8a4 4 0 0 1 8 0z" fill="#ff4f6d" stroke="#5a0b1a" stroke-width="2"/></svg>`,
  book: `<svg viewBox="0 0 48 48"><path d="M8 8h14a4 4 0 0 1 4 4v28a4 4 0 0 0-4-4H8z" fill="#c69cff" stroke="#3b1f66" stroke-width="2.5" stroke-linejoin="round"/><path d="M40 8H26a4 4 0 0 0-4 4v28a4 4 0 0 1 4-4h14z" fill="#e0c8ff" stroke="#3b1f66" stroke-width="2.5" stroke-linejoin="round"/><path d="M29 17l3-3h4l3 3-5 6z" fill="#5fd3ff" stroke="#123a55" stroke-width="1.8"/></svg>`,
  gift: `<svg viewBox="0 0 48 48"><rect x="7" y="18" width="34" height="9" rx="2" fill="#ff5d7a" stroke="#5a0b1a" stroke-width="2.5"/><rect x="10" y="27" width="28" height="15" rx="2" fill="#ff7f96" stroke="#5a0b1a" stroke-width="2.5"/><rect x="21" y="18" width="6" height="24" fill="#ffd34d" stroke="#5a0b1a" stroke-width="2"/><path d="M24 18c-3-7-11-8-11-3 0 3 6 3 11 3zm0 0c3-7 11-8 11-3 0 3-6 3-11 3z" fill="#ffd34d" stroke="#5a0b1a" stroke-width="2.2"/></svg>`,
  sound: `<svg viewBox="0 0 48 48"><path d="M8 19h8l10-8v26l-10-8H8z" fill="#fff" stroke="#2b1a4a" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 17c3 3 3 11 0 14M36 13c5 5 5 17 0 22" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`,
  mute: `<svg viewBox="0 0 48 48"><path d="M8 19h8l10-8v26l-10-8H8z" fill="#fff" stroke="#2b1a4a" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 18l10 12M42 18L32 30" stroke="#ff5d7a" stroke-width="3.5" stroke-linecap="round"/></svg>`,
  music: `<svg viewBox="0 0 48 48"><path d="M18 34V12l20-5v22" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/><ellipse cx="13" cy="35" rx="6" ry="5" fill="#fff"/><ellipse cx="33" cy="30" rx="6" ry="5" fill="#fff"/></svg>`,
  musicOff: `<svg viewBox="0 0 48 48"><path d="M18 34V12l20-5v22" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round" opacity=".55"/><ellipse cx="13" cy="35" rx="6" ry="5" fill="#fff" opacity=".55"/><ellipse cx="33" cy="30" rx="6" ry="5" fill="#fff" opacity=".55"/><path d="M8 8l32 32" stroke="#ff5d7a" stroke-width="4" stroke-linecap="round"/></svg>`,
  flame: `<svg viewBox="0 0 48 48"><path d="M24 4c2 8 12 12 12 24a12 12 0 0 1-24 0c0-6 3-9 5-12 1 4 3 6 5 6-2-6 0-13 2-18z" fill="#ff8a2a" stroke="#5a1a00" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 22c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 1 2 2 3 3 3-1-3 0-6 0-9z" fill="#ffe066"/></svg>`,
  star: `<svg viewBox="0 0 48 48"><path d="M24 4l5.6 12.2 13.4 1.4-10 9 2.9 13.2L24 33.1l-11.9 6.7L15 26.6l-10-9 13.4-1.4z" fill="#ffe066" stroke="#7a5200" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 17l3-6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  rush: `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="#ffc93c" stroke="#7a5200" stroke-width="2.5"/><text x="24" y="31" text-anchor="middle" font-size="19" font-weight="700" fill="#7a3b00" font-family="Fredoka, sans-serif">2x</text></svg>`,
  lucky: `<svg viewBox="0 0 48 48"><path d="M24 7c9 0 16 7 16 16 0 7-5 13-16 18C13 36 8 30 8 23 8 14 15 7 24 7z" fill="#b48cff" stroke="#3b1f66" stroke-width="2.5"/><path d="M24 15l2.6 5.4 5.9.8-4.3 4.1 1 5.8L24 28.4l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z" fill="#fff3a8" stroke="#7a5200" stroke-width="1.6"/></svg>`,
  play: `<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="4" fill="#fff"/><path d="M10 9l5 3-5 3z" fill="#2b1a4a"/></svg>`,
  lock: `<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2.5" fill="#fff"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#fff" stroke-width="2.6" fill="none"/></svg>`,
  hand: `<svg viewBox="0 0 64 64"><path d="M26 30V10a5 5 0 0 1 10 0v16l11 2.4a6 6 0 0 1 4.6 7L49 50a8 8 0 0 1-8 6H30a8 8 0 0 1-6.3-3.1L13 39.5a4.5 4.5 0 0 1 6.6-6.1z" fill="#fff" stroke="#2b1a4a" stroke-width="3.2" stroke-linejoin="round"/></svg>`,
};

const UPG_INFO = {
  hammer: (l) => ({ now: 'Power ' + fmt(hammerDamage(l)), next: fmt(hammerDamage(l + 1)) }),
  robot: (l) => (l === 0
    ? { now: 'A robot hits rocks', next: '' }
    : { now: robotRate(l).toFixed(1) + ' hits / sec', next: robotRate(l + 1).toFixed(1) }),
  polish: (l) => ({ now: 'Coins x' + polishMult(l).toFixed(1), next: 'x' + polishMult(l + 1).toFixed(1) }),
  luck: (l) => ({ now: 'Luck x' + luckMult(l).toFixed(2), next: 'x' + luckMult(l + 1).toFixed(2) }),
  cart: (l) => ({ now: 'Next rock ' + cartPause(l).toFixed(2) + 's', next: cartPause(l + 1).toFixed(2) + 's' }),
  gold: (l) => ({ now: 'Gold rock ' + (goldChance(l) * 100).toFixed(1) + '%', next: (goldChance(l + 1) * 100).toFixed(1) + '%' }),
};

// ---------- app ----------
class App {
  async start() {
    await sdk.init();
    const saved = await sdk.loadData();
    this.game = new Game(saved);
    const s = this.game.s;
    if (sdk.isMuted()) s.muted = true;
    sfx.setMuted(!!s.muted);
    sfx.setWorld?.(s.world);
    sfx.music?.(s.music !== false);

    this.stage = new Stage($('#stage'));
    this.stage.lowFx = matchMedia('(pointer: coarse)').matches;
    this.stage.setWorld(WORLDS[s.world]);
    this.stage.setHammerTier(Math.floor(s.upg.hammer / 15));
    this.stage.setRobot(s.upg.robot);
    this.stage.onCoinArrive = (res) => this._coinArrived(res);
    this.stage.onEmpty = () => { this.nextRockIn = this.game.pause(); };

    this.buyMode = 1;
    this.paused = false;
    this.modalOpen = false;
    this.robotPhase = 0.5;
    this.nextRockIn = 0.2;
    this.useLucky = false;
    this.holding = false;
    this.holdT = 0;
    this.saveT = 0;
    this.uiT = 0;
    this.shownCoins = s.coins;
    this.feverWas = false;
    this.comboShown = 0;
    this.comboStep = 0;
    this.bonusT = rand(BONUS_FIRST[0], BONUS_FIRST[1]);
    this.orb = null;

    document.querySelectorAll('[data-icon]').forEach((el) => {
      const k = el.dataset.icon;
      const svg = k === 'coin' ? COIN_SVG : ICONS[k];
      if (svg) el.insertAdjacentHTML('afterbegin', `<span class="ico">${svg}</span>`);
    });
    this._buildShop();
    this._bindInput();
    this._bindUi();
    sdk.onMuteChange((m) => sfx.setMuted(m || !!this.game.s.muted));
    document.addEventListener('visibilitychange', () => {
      sfx.setMuted(document.hidden || sdk.isMuted() || !!this.game.s.muted);
    });
    sdk.onPauseChange((p) => { this.paused = p; });
    window.addEventListener('resize', () => this._resize());
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this._resize());
    this._resize();
    this._refreshAll();

    const loader = $('#loading');
    if (loader) loader.classList.add('gone');
    setTimeout(() => loader && loader.remove(), 600);

    sdk.gameplayStart();
    if (sdk.sendGameReady) sdk.sendGameReady();
    const off = this.game.offlineEarnings();
    if (off) this._showOffline(off);
    else if (this.game.dailyAvailable() && s.smashed > 0) this._showDaily();

    const save = () => this.save();
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    window.addEventListener('pagehide', save);
    window.addEventListener('beforeunload', save);

    this.last = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  save() {
    this.game.s.lastSeen = Date.now();
    sdk.saveData(this.game.s);
  }

  // ---------- loop ----------
  _loop(now) {
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    if (!this.paused) this._update(dt);
    requestAnimationFrame((t) => this._loop(t));
  }

  _update(dt) {
    const g = this.game;
    const st = this.stage;
    g.tick(dt, st.rockState !== 'idle');

    // spawn next rock
    if (!st.rockGroup && st.rockState !== 'open' && st.rockState !== 'fly') {
      this.nextRockIn -= dt;
      if (this.nextRockIn <= 0) this._spawn();
    }

    // hold to smash
    if (this.holding) {
      this.holdT -= dt;
      if (this.holdT <= 0) {
        this.holdT = 0.15;
        this._tap();
      }
    }

    // robot
    const rate = g.robotHitsPerSec();
    if (rate > 0) {
      const visRate = Math.min(rate, 3.2);
      if (st.canHit()) {
        this.robotPhase += dt * visRate;
        while (this.robotPhase >= 1) {
          this.robotPhase -= 1;
          this._robotHit(g.robotDps() / visRate);
        }
      } else {
        this.robotPhase = Math.min(this.robotPhase + dt * visRate, 0.78);
      }
    }
    if (st.robotLevel !== g.s.upg.robot) st.setRobot(g.s.upg.robot);
    this._updateFever(dt);
    this._updateCombo();
    this._updateBonus(dt);
    st.update(dt, this.robotPhase);

    this._updateLabels();
    this._updateCoins(dt);
    this.uiT -= dt;
    if (this.uiT <= 0) {
      this.uiT = 0.2;
      this._refreshLive();
    }
    this.saveT += dt;
    if (this.saveT > 6) {
      this.saveT = 0;
      this.save();
    }
  }

  _spawn() {
    const g = this.game;
    let lucky = false;
    if (this.useLucky && g.s.lucky > 0) {
      g.s.lucky--;
      lucky = true;
      this.useLucky = false;
    }
    const rock = g.newRock(lucky);
    this.stage.setBoss?.(!!rock.boss);
    this.stage.spawnRock(rock);
    sfx.roll();
    if (rock.boss) {
      sfx.boss?.();
      this._banner('BOSS GEODE!', 'boss', 'Big rock, big gem');
    }
    if (rock.gold) this._toast('Golden rock! 7x coins', 'gold');
    if (rock.lucky) this._toast('Lucky rock! A rare gem is inside', 'lucky');
    this._refreshLucky();
  }

  _tap() {
    sfx.unlock();
    const st = this.stage;
    if (st.rockState === 'open') {
      st.skipHold();
      return;
    }
    if (!st.canHit()) return;
    const r = this.game.hit('tap');
    if (!r) return;
    const rock = this.game.rock;
    const frac = 1 - rock.hp / rock.maxHp;
    st.hitFx('tap', frac, r.crit);
    sfx.hit(r.crit ? 1.6 : 1, frac);
    this._floatDamage(r.dmg, r.crit, 'tap');
    if (this.game.s.tut === 0) this.game.s.tut = 1;
    if (r.broke) this._broke();
  }

  _robotHit(dmg) {
    const st = this.stage;
    if (!st.canHit()) return;
    const r = this.game.hit(dmg);
    if (!r) return;
    const rock = this.game.rock;
    const frac = 1 - rock.hp / rock.maxHp;
    st.hitFx('robot', frac, false);
    sfx.robotHit(frac);
    this._floatDamage(r.dmg, false, 'robot');
    if (r.broke) this._broke();
  }

  _broke() {
    const res = this.game.crack();
    const st = this.stage;
    // fade any damage numbers so they never cover the reveal
    document.querySelectorAll('#fx-layer .dmg').forEach((d) => d.classList.add('fade'));
    st.crack(res);
    sfx.crack(res.rarity, res.gold, res.boss);
    sfx.reveal?.(res.rarity);
    const coins = Math.round(8 + res.rarity * 3 + (res.gold ? 8 : 0) + (res.boss ? 10 : 0));
    st.coinBurst?.(Math.min(30, coins), res.rarity);
    this.pendingReveal = res;
    this.revealT = 0;
    this._showReveal(res);
    const big = res.rarity >= 4 || res.boss || (res.isNew && res.rarity >= 2);
    if (big) {
      st.celebrate?.(res.rarity);
      const p = st.gemScreen();
      this._confetti(res.rarity >= 5 || res.boss ? 90 : 55, p.x, p.y);
      sfx.confetti?.();
    } else if (res.isNew) {
      const p = st.gemScreen();
      this._confetti(28, p.x, p.y);
    }
    if (res.boss) this._toast('Boss smashed! ' + RARITIES[res.rarity].name + ' found', 'gold');
    if (res.rarity >= 3 || res.isNew || res.boss) sdk.happytime();
    if (res.isNew) setTimeout(() => sfx.newGem(), 380);
    if (this.game.s.tut === 1) this.game.s.tut = 2;
    this._refreshAll();
  }

  _coinArrived(res) {
    sfx.coin();
    const el = $('#coins-pill');
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
    this._hideReveal();
    if (res.levelUp) this._toast('Bigger rocks! Rock level ' + (this.game.s.rockLv[res.world] + 1), 'info');
  }

  // ---------- fever / combo / bonus ----------
  _updateFever() {
    const g = this.game;
    const on = g.feverActive();
    const frac = on ? g.feverLeft / FEVER_SECS : g.fever;
    this.stage.setFever?.(on, on ? frac : 0);
    if (on !== this.feverWas) {
      this.feverWas = on;
      sfx.fever?.(on);
      document.body.classList.toggle('fever', on);
      if (on) {
        this._banner('FEVER!', 'fever', '2x power  -  2x coins');
        this._confetti(60, window.innerWidth / 2, window.innerHeight * 0.4);
        sdk.happytime();
      }
    }
    const bar = this._feverFill || (this._feverFill = $('#fever-fill'));
    bar.style.width = (Math.min(1, frac) * 100).toFixed(1) + '%';
    const lbl = this._feverLbl || (this._feverLbl = $('#fever-txt'));
    const txt = on ? 'FEVER ' + Math.ceil(g.feverLeft) + 's' : (g.fever > 0.85 ? 'ALMOST!' : 'FEVER');
    if (lbl.textContent !== txt) lbl.textContent = txt;
    $('#fever').classList.toggle('hot', !on && g.fever > 0.85);
  }

  _updateCombo() {
    const n = this.game.combo;
    if (n === this.comboShown) return;
    const el = $('#combo');
    this.stage.setCombo?.(n);
    if (n < 5) {
      el.classList.remove('on');
      this.comboShown = n;
      this.comboStep = 0;
      return;
    }
    const tier = n >= 100 ? 4 : n >= 50 ? 3 : n >= 25 ? 2 : n >= 10 ? 1 : 0;
    const words = ['COMBO', 'GREAT!', 'SUPER!', 'ON FIRE!', 'UNSTOPPABLE!'];
    el.className = 'combo on t' + tier;
    el.innerHTML = `<b>x${n}</b><span>${words[tier]}</span>`;
    void el.offsetWidth;
    el.classList.add('bump');
    const step = COMBO_STEPS.filter((s) => n >= s).length;
    if (step > this.comboStep) {
      this.comboStep = step;
      sfx.combo?.(n);
    }
    this.comboShown = n;
  }

  _updateBonus(dt) {
    if (this.orb) {
      const o = this.orb;
      o.t += dt;
      const k = o.t / BONUS_FLY_SECS;
      if (k >= 1) {
        o.el.remove();
        this.orb = null;
        return;
      }
      const w = window.innerWidth;
      const h = window.innerHeight;
      const x = o.dir > 0 ? -60 + k * (w + 120) : w + 60 - k * (w + 120);
      const y = h * o.y + Math.sin(o.t * 2.4) * h * 0.06;
      o.x = x; o.yy = y;
      o.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${Math.sin(o.t * 3) * 12}deg)`;
      return;
    }
    if (this.modalOpen || this.game.s.smashed < 3) return;
    this.bonusT -= dt;
    if (this.bonusT <= 0) this._spawnOrb();
  }

  _spawnOrb() {
    this.bonusT = rand(BONUS_EVERY[0], BONUS_EVERY[1]);
    const el = document.createElement('button');
    el.className = 'bonus-orb';
    el.setAttribute('aria-label', 'Bonus');
    el.innerHTML = `<span class="orb-in">${ICONS.star}</span>`;
    $('#ui').appendChild(el);
    this.orb = { el, t: 0, dir: Math.random() < 0.5 ? 1 : -1, y: rand(0.3, 0.45), x: -100, yy: 0 };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._catchOrb();
    });
  }

  _catchOrb() {
    const o = this.orb;
    if (!o) return;
    this.orb = null;
    sfx.unlock();
    o.el.classList.add('caught');
    setTimeout(() => o.el.remove(), 350);
    const rw = this.game.claimBonus();
    sfx.bonus?.();
    this.stage.bonusBurst?.(o.x, o.yy);
    this._confetti(40, o.x, o.yy);
    if (rw.kind === 'coins') {
      this._toast('Star bonus! +' + fmt(rw.coins) + ' coins', 'gold');
      this._floatText('+' + fmt(rw.coins), o.x, o.yy, 'bonus');
      sfx.coin();
    } else if (rw.kind === 'lucky') {
      this._toast('Star bonus! +1 Lucky Rock', 'lucky');
      this._refreshLucky();
    } else {
      this._toast('Star bonus! FEVER time!', 'gold');
    }
    this._refreshAll();
  }

  // ---------- confetti / banner ----------
  _confetti(n, x, y) {
    if (this.stage.lowFx) n = Math.ceil(n * 0.5);
    const layer = $('#fx-layer');
    if (layer.querySelectorAll('.cf').length > 160) return;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('i');
      el.className = 'cf' + (Math.random() < 0.3 ? ' round' : '');
      const a = Math.random() * Math.PI * 2;
      const v = rand(120, 380);
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.setProperty('--dx', Math.round(Math.cos(a) * v) + 'px');
      el.style.setProperty('--dy', Math.round(Math.sin(a) * v * 0.7 - 160) + 'px');
      el.style.setProperty('--r', Math.round(rand(-720, 720)) + 'deg');
      el.style.setProperty('--c', CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
      el.style.animationDuration = rand(0.9, 1.5).toFixed(2) + 's';
      layer.appendChild(el);
      setTimeout(() => el.remove(), 1600);
    }
  }

  _banner(title, kind, sub = '') {
    const el = $('#banner');
    el.className = 'banner ' + kind;
    el.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => el.classList.remove('show'), 1700);
  }

  _floatText(text, x, y, cls = '') {
    const el = document.createElement('div');
    el.className = 'dmg ' + cls;
    el.textContent = text;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    $('#fx-layer').appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  _updateCoins(dt) {
    const target = this.game.s.coins;
    const d = target - this.shownCoins;
    if (Math.abs(d) < 1 || target < this.shownCoins) this.shownCoins = target;
    else this.shownCoins += d * Math.min(1, dt * 9);
    const t = fmt(this.shownCoins);
    const el = this._coinsEl || (this._coinsEl = $('#coins'));
    if (el.textContent !== t) el.textContent = t;
  }

  // ---------- floating labels ----------
  _floatDamage(dmg, crit, kind) {
    const st = this.stage;
    const p = st.rockTopScreen();
    const el = document.createElement('div');
    const fever = this.game.feverActive();
    el.className = 'dmg' + (crit ? ' crit' : '') + (kind === 'robot' ? ' robot' : '') + (fever && kind !== 'robot' ? ' fev' : '');
    el.textContent = (crit ? 'CRIT! ' : '') + fmt(dmg);
    if (this.stage.lowFx && $('#fx-layer').querySelectorAll('.dmg').length > 14) return;
    const dx = kind === 'robot' ? -60 - Math.random() * 30 : 30 + Math.random() * 50;
    el.style.left = (p.x + dx) + 'px';
    el.style.top = (p.y + 10 + Math.random() * 20) + 'px';
    $('#fx-layer').appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  _showReveal(res) {
    const rar = RARITIES[res.rarity];
    const el = $('#reveal');
    const color = rar.css === 'rainbow' ? '#ff7bf0' : rar.css;
    el.style.setProperty('--rc', color);
    el.className = 'reveal r' + res.rarity + (rar.css === 'rainbow' ? ' rainbow' : '') + (res.boss ? ' boss' : '');
    el.innerHTML = `${res.isNew ? '<div class="new-badge">NEW GEM!</div>' : ''}
      <div class="rv-name" data-t="${res.gold ? 'Golden ' : ''}${rar.name}">${res.gold ? 'Golden ' : ''}${rar.name}</div>
      <div class="rv-tier">${rar.label}</div>
      <div class="rv-value">${COIN_SVG}<span>+${fmt(res.value)}</span></div>`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    this.revealOn = true;
  }

  _hideReveal() {
    this.revealOn = false;
    $('#reveal').classList.remove('show');
  }

  _updateLabels() {
    const st = this.stage;
    const hp = $('#hp');
    if (st.rockState === 'idle' && this.game.rock) {
      const p = st.rockTopScreen();
      hp.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y - 30)}px)`;
      const k = this.game.rock.hp / this.game.rock.maxHp;
      const fill = this._hpFill || (this._hpFill = hp.querySelector('.hp-bar > div'));
      fill.style.width = (k * 100).toFixed(1) + '%';
      hp.classList.add('on');
      const r = this.game.rock;
      hp.classList.toggle('boss', !!r.boss);
      const bi = this.game.bossIn();
      const tag = r.boss ? 'BOSS' : r.gold ? 'GOLDEN' : r.lucky ? 'LUCKY' : (bi <= 3 ? 'Boss in ' + bi : '');
      const tagEl = this._hpTag || (this._hpTag = $('#hp-tag'));
      if (tagEl.textContent !== tag) tagEl.textContent = tag;
      // combo label sits to the right of the rock
      $('#combo').style.transform = `translate(${Math.round(p.x + 110)}px, ${Math.round(p.y + 40)}px)`;
    } else {
      hp.classList.remove('on');
    }
    if (this.revealOn && (st.rockState === 'open')) {
      const p = st.gemScreen();
      // keep the label below the goal panel and above the shop
      const u = Math.abs(parseFloat(getComputedStyle($('#reveal')).marginTop)) / 11 || 8;
      const gr = $('#goal').getBoundingClientRect();
      const sr = $('#shop').getBoundingClientRect();
      const minY = gr.bottom + u * 11 + 6;
      const maxY = sr.top - u * 16;
      const y = Math.max(minY, Math.min(maxY > minY ? maxY : minY, p.y));
      $('#reveal').style.transform = `translate(${Math.round(p.x)}px, ${Math.round(y)}px)`;
    }
    // tutorial hand
    const hand = $('#tut-hand');
    const tut = this.game.s.tut;
    if (tut <= 1 && this.game.s.smashed === 0 && st.rockState === 'idle' && !this.modalOpen) {
      const p = st.rockTopScreen();
      hand.style.transform = `translate(${Math.round(p.x + 20)}px, ${Math.round(p.y + 70)}px)`;
      hand.classList.add('on');
    } else {
      hand.classList.remove('on');
    }
  }

  // ---------- input ----------
  _bindInput() {
    const c = $('#stage');
    c.addEventListener('pointerdown', (e) => {
      if (this.modalOpen) return;
      e.preventDefault();
      this.holding = true;
      this.holdT = 0.28;
      this._tap();
    });
    const up = () => { this.holding = false; };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', up);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (this.modalOpen) return;
        e.preventDefault();
        if (!e.repeat) this._tap();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    }, { passive: false });
  }

  _bindUi() {
    $('#btn-music').addEventListener('click', () => {
      const s = this.game.s;
      s.music = s.music === false;
      sfx.unlock();
      sfx.music?.(s.music);
      this._refreshMute();
      this.save();
    });
    $('#btn-mute').addEventListener('click', () => {
      const s = this.game.s;
      s.muted = !s.muted;
      sfx.unlock();
      sfx.setMuted(s.muted || sdk.isMuted());
      this._refreshMute();
      this.save();
    });
    $('#btn-daily').addEventListener('click', () => { sfx.unlock(); sfx.click(); this._showDaily(); });
    $('#btn-worlds').addEventListener('click', () => { sfx.unlock(); sfx.click(); this._showWorlds(); });
    $('#btn-album').addEventListener('click', () => { sfx.unlock(); sfx.click(); this._showAlbum(); });
    $('#btn-rush').addEventListener('click', () => this._rush());
    $('#btn-lucky').addEventListener('click', () => this._luckyClick());
    $('#goal-claim').addEventListener('click', () => this._claimGoal());
    document.querySelectorAll('.mode-btn').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.unlock();
        sfx.click();
        this.buyMode = b.dataset.mode === 'max' ? 'max' : Number(b.dataset.mode);
        document.querySelectorAll('.mode-btn').forEach((x) => x.classList.toggle('on', x === b));
        this._refreshShop();
      });
    });
  }

  // ---------- shop ----------
  _buildShop() {
    const wrap = $('#cards');
    wrap.innerHTML = '';
    this.cards = {};
    for (const u of UPGRADES) {
      const el = document.createElement('button');
      el.className = 'card';
      el.dataset.id = u.id;
      el.innerHTML = `<div class="c-ico">${ICONS[u.icon]}</div>
        <div class="c-body"><div class="c-name">${u.name} <span class="c-lv"></span></div>
        <div class="c-eff"></div></div>
        <div class="c-price">${COIN_SVG}<span></span></div>`;
      el.addEventListener('click', () => this._buy(u.id));
      wrap.appendChild(el);
      this.cards[u.id] = el;
    }
  }

  _buy(id) {
    sfx.unlock();
    const n = this.game.buy(id, this.buyMode);
    if (!n) {
      sfx.nope();
      const el = this.cards[id];
      el.classList.remove('shake');
      void el.offsetWidth;
      el.classList.add('shake');
      return;
    }
    sfx.buy();
    const s = this.game.s;
    if (id === 'hammer') this.stage.setHammerTier(Math.floor(s.upg.hammer / 15));
    if (id === 'robot') {
      this.stage.setRobot(s.upg.robot);
      if (s.upg.robot === n) this._toast('Your Robo Arm is here! It smashes rocks for you', 'info');
    }
    const el = this.cards[id];
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    this._refreshAll();
  }

  _refreshShop() {
    const g = this.game;
    let bestAffordable = null;
    for (const u of UPGRADES) {
      const el = this.cards[u.id];
      const lvl = g.s.upg[u.id];
      const q = g.buyQuote(u.id, this.buyMode);
      const info = UPG_INFO[u.id](lvl);
      const can = !q.maxed && q.n > 0 && q.cost <= g.s.coins;
      el.querySelector('.c-lv').textContent = lvl > 0 ? 'Lv ' + lvl : '';
      el.querySelector('.c-eff').innerHTML = q.maxed
        ? info.now
        : (info.next ? `${info.now} <b>&rarr; ${info.next}</b>` : info.now);
      el.querySelector('.c-price span').textContent = q.maxed ? 'MAX' : (q.n > 1 ? 'x' + q.n + ' ' : '') + fmt(q.cost);
      el.classList.toggle('can', can);
      el.classList.toggle('maxed', q.maxed);
      el.classList.remove('hint');
      if (can && !bestAffordable) bestAffordable = u.id;
    }
    // onboarding arrows
    const s = g.s;
    if (s.smashed >= 1 && s.upg.hammer === 0 && this.cards.hammer.classList.contains('can')) this.cards.hammer.classList.add('hint');
    else if (s.upg.hammer >= 3 && s.upg.robot === 0 && this.cards.robot.classList.contains('can')) this.cards.robot.classList.add('hint');
  }

  // ---------- goals ----------
  _refreshGoal() {
    const g = this.game;
    const goal = g.currentGoal();
    const [a, b] = g.goalProgress(goal);
    const done = a >= b;
    $('#goal-text').textContent = goal.text;
    $('#goal-count').textContent = b > 1 ? fmt(a) + ' / ' + fmt(b) : (done ? 'Done!' : '');
    $('#goal-fill').style.width = Math.min(100, (a / b) * 100).toFixed(1) + '%';
    const rw = g.goalReward();
    $('#goal-reward').innerHTML = `${COIN_SVG}<span>${fmt(rw.coins)}</span>${rw.lucky ? `<i class="mini-lucky">${ICONS.lucky}</i>` : ''}`;
    $('#goal').classList.toggle('done', done);
  }

  _claimGoal() {
    sfx.unlock();
    const rw = this.game.claimGoal();
    if (!rw) return;
    sfx.goal();
    sdk.happytime();
    const gr = $('#goal-claim').getBoundingClientRect();
    this._confetti(45, gr.left + gr.width / 2, gr.top + gr.height / 2);
    this._toast('Goal done! +' + fmt(rw.coins) + ' coins' + (rw.lucky ? ' and a Lucky Rock' : ''), 'gold');
    this._refreshAll();
    this.save();
  }

  // ---------- refresh ----------
  _refreshLive() {
    const g = this.game;
    const ips = g.idleIncome() * (g.rushActive() ? 2 : 1);
    $('#cps').textContent = ips > 0 ? '+' + fmt(ips) + ' / sec' : '';
    this._refreshShop();
    this._refreshGoal();
    this._refreshRush();
    this._refreshWorldBadge();
    $('#btn-daily').classList.toggle('ready', g.dailyAvailable());
  }

  _refreshAll() {
    this._refreshLive();
    this._refreshLucky();
    this._refreshMute();
    const g = this.game;
    $('#album-count').textContent = g.albumCount() + '/40';
    $('#world-name').textContent = g.worldDef.name;
    $('#rock-lv').textContent = 'Rock level ' + (g.rockLevel() + 1);
  }

  _refreshLucky() {
    const n = this.game.s.lucky;
    $('#lucky-count').textContent = n > 0 ? String(n) : '+1';
    $('#btn-lucky').classList.toggle('armed', this.useLucky);
    $('#btn-lucky').classList.toggle('ad', n <= 0);
    $('#lucky-sub').textContent = this.useLucky ? 'Next rock!' : n > 0 ? 'Tap to use' : 'Watch ad';
  }

  _refreshRush() {
    const g = this.game;
    const b = $('#btn-rush');
    if (g.rushActive()) {
      b.classList.add('active');
      $('#rush-sub').textContent = fmtTime(g.s.rushLeft);
    } else {
      b.classList.remove('active');
      $('#rush-sub').textContent = 'Watch ad';
    }
    $('#rush-badge').classList.toggle('on', g.rushActive());
  }

  _refreshWorldBadge() {
    const g = this.game;
    const next = WORLDS.findIndex((w, i) => !g.s.unlocked[i]);
    $('#btn-worlds').classList.toggle('ready', next > 0 && g.s.coins >= WORLDS[next].cost);
  }

  _refreshMute() {
    const m = !!this.game.s.muted;
    $('#btn-mute').innerHTML = m ? ICONS.mute : ICONS.sound;
    $('#btn-mute').setAttribute('aria-label', m ? 'Sound off' : 'Sound on');
    const mu = this.game.s.music !== false;
    $('#btn-music').innerHTML = mu ? ICONS.music : ICONS.musicOff;
    $('#btn-music').classList.toggle('off', !mu);
  }

  // ---------- ads ----------
  async _ad() {
    sfx.unlock();
    if (!sdk.isRewardedAvailable()) {
      this._toast('No video right now. Try again later', 'info');
      return false;
    }
    sdk.gameplayStop();
    const r = await sdk.requestAd('rewarded');
    if (!this.modalOpen) sdk.gameplayStart();
    if (!r.ok) {
      this._toast('No video right now. Try again later', 'info');
      return false;
    }
    return true;
  }

  async _rush() {
    if (this.game.rushActive()) return;
    if (await this._ad()) {
      this.game.s.rushLeft = RUSH_SECS;
      sfx.goal();
      this._toast('2x coins for 90 seconds!', 'gold');
      this._refreshRush();
    }
  }

  async _luckyClick() {
    sfx.unlock();
    const s = this.game.s;
    if (s.lucky > 0) {
      sfx.click();
      this.useLucky = !this.useLucky;
      this._refreshLucky();
      return;
    }
    if (await this._ad()) {
      s.lucky += 1;
      this.useLucky = true;
      sfx.goal();
      this._refreshLucky();
    }
  }

  // ---------- modals ----------
  _openModal(html, cls = '') {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-back"><div class="modal ${cls}">${html}</div></div>`;
    root.classList.add('on');
    this.modalOpen = true;
    this.holding = false;
    sdk.gameplayStop();
    const back = root.querySelector('.modal-back');
    back.addEventListener('pointerdown', (e) => { if (e.target === back) this._closeModal(); });
    root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { sfx.click(); this._closeModal(); }));
    return root.querySelector('.modal');
  }

  _closeModal() {
    const root = $('#modal-root');
    root.classList.remove('on');
    root.innerHTML = '';
    this.modalOpen = false;
    sdk.gameplayStart();
    this._refreshAll();
  }

  _showOffline(off) {
    const m = this._openModal(`
      <div class="m-title">Welcome back!</div>
      <div class="m-text">While you were away, your Robo Arm found</div>
      <div class="big-coins">${COIN_SVG}<span>${fmt(off.coins)}</span></div>
      <div class="m-row">
        <button class="btn" data-act="take">Collect</button>
        <button class="btn btn-ad" data-act="double">${ICONS.play}<span>Collect x2</span></button>
      </div>`, 'm-small');
    m.querySelector('[data-act="take"]').addEventListener('click', () => {
      this.game.addCoins(off.coins);
      sfx.unlock(); sfx.coin();
      this._closeModal();
    });
    m.querySelector('[data-act="double"]').addEventListener('click', async () => {
      const ok = await this._ad();
      this.game.addCoins(off.coins * (ok ? 2 : 1));
      sfx.coin();
      this._closeModal();
    });
  }

  _showDaily() {
    const g = this.game;
    const avail = g.dailyAvailable();
    const cur = g.dailyIndex();
    const days = DAILY.map((d, i) => {
      const rw = g.dailyReward(i);
      const state = i < cur || (!avail && i === cur) ? 'got' : i === cur ? 'now' : '';
      return `<div class="day ${state}"><div class="d-n">Day ${i + 1}</div>
        <div class="d-ico">${i === 6 ? ICONS.gift : COIN_SVG}</div>
        <div class="d-v">${fmt(rw.coins)}</div>${d.lucky ? `<div class="d-l">${ICONS.lucky}<span>x${d.lucky}</span></div>` : ''}</div>`;
    }).join('');
    const m = this._openModal(`
      <div class="m-title">Daily gift</div>
      <div class="m-text">${avail ? 'Come back every day for bigger gifts!' : 'Come back tomorrow for the next gift!'}</div>
      <div class="days">${days}</div>
      <div class="m-row">${avail ? '<button class="btn btn-go" data-act="claim">Take gift</button>' : '<button class="btn" data-close>OK</button>'}</div>`);
    const b = m.querySelector('[data-act="claim"]');
    if (b) {
      b.addEventListener('click', () => {
        const rw = g.claimDaily();
        if (rw) {
          sfx.goal();
          this._toast('+' + fmt(rw.coins) + ' coins' + (rw.lucky ? ' and ' + rw.lucky + ' Lucky Rock' + (rw.lucky > 1 ? 's' : '') : ''), 'gold');
        }
        this.save();
        this._closeModal();
      });
    }
  }

  _showWorlds() {
    const g = this.game;
    const cards = WORLDS.map((w, i) => {
      const un = g.s.unlocked[i];
      const here = g.s.world === i;
      const prevOk = i === 0 || g.s.unlocked[i - 1];
      const can = !un && prevOk && g.s.coins >= w.cost;
      let btn;
      if (here) btn = '<div class="w-here">You are here</div>';
      else if (un) btn = `<button class="btn btn-go" data-go="${i}">Go</button>`;
      else if (!prevOk) btn = `<div class="w-lock">${ICONS.lock}<span>Unlock ${WORLDS[i - 1].short} first</span></div>`;
      else btn = `<button class="btn ${can ? 'btn-go' : 'btn-off'}" data-buy="${i}">${COIN_SVG}<span>${fmt(w.cost)}</span></button>`;
      return `<div class="world ${here ? 'here' : ''} ${un ? '' : 'locked'}" style="--s0:${w.sky[0]};--s1:${w.sky[1]};--t:${w.table}">
        <div class="w-pic"><div class="w-rock"></div></div>
        <div class="w-name">${w.name}</div>
        <div class="w-info">Coins x${fmt(w.value)}</div>
        ${btn}</div>`;
    }).join('');
    const m = this._openModal(`
      <div class="m-title">Worlds</div>
      <div class="m-text">New worlds have bigger rocks and more coins.</div>
      <div class="worlds">${cards}</div>
      <div class="m-row"><button class="btn" data-close>Close</button></div>`, 'm-wide');
    m.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => this._travel(Number(b.dataset.go))));
    m.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.buy);
      if (!g.unlockWorld(i)) { sfx.nope(); return; }
      sdk.happytime();
      this._travel(i, true);
    }));
  }

  async _travel(i, isNew = false) {
    const g = this.game;
    this._closeModal();
    if (g.s.world === i) return;
    if (!isNew) {
      sdk.gameplayStop();
      await sdk.requestAd('midgame');
      sdk.gameplayStart();
    }
    g.s.world = i;
    g.rock = null;
    this.stage._disposeRock();
    this.stage.rockState = 'none';
    this.stage.setWorld(WORLDS[i]);
    this.nextRockIn = 0.3;
    sfx.setWorld?.(i);
    sfx.world();
    if (isNew) {
      this._confetti(90, window.innerWidth / 2, window.innerHeight * 0.4);
      sfx.confetti?.();
    }
    this._toast((isNew ? 'New world: ' : 'Welcome to ') + WORLDS[i].name + '!', 'gold');
    this._refreshAll();
    this.save();
  }

  _showAlbum() {
    const g = this.game;
    const rows = WORLDS.map((w, wi) => {
      const cells = RARITIES.map((r, ri) => {
        const n = g.s.album[wi + '_' + ri];
        if (!n) return `<div class="cell unk" title="?"><span>?</span></div>`;
        return `<div class="cell" style="--rc:${r.css === 'rainbow' ? '#ff7bf0' : r.css}">${gemSvg(r.css, 30, r.css === 'rainbow' ? 'rb' : '')}<i>${n > 99 ? '99+' : n}</i></div>`;
      }).join('');
      return `<div class="a-row"><div class="a-w" style="--s0:${w.sky[0]}">${w.short}</div>${cells}</div>`;
    }).join('');
    const head = RARITIES.map((r) => `<div class="a-h" style="color:${r.css === 'rainbow' ? '#ff7bf0' : r.css}">${r.label}</div>`).join('');
    const bonus = Math.round(g.albumCount() * ALBUM_BONUS * 100);
    this._openModal(`
      <div class="m-title">Gem book</div>
      <div class="m-text">Every new gem gives <b>+3% coins</b> forever. Bonus now: <b>+${bonus}%</b></div>
      <div class="album"><div class="a-row a-head"><div class="a-w"></div>${head}</div>${rows}</div>
      <div class="m-row"><button class="btn" data-close>Close</button></div>`, 'm-wide');
  }

  // ---------- toast ----------
  _toast(text, kind = 'info') {
    const wrap = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = text;
    wrap.appendChild(el);
    while (wrap.children.length > 3) wrap.firstElementChild.remove();
    setTimeout(() => el.classList.add('out'), 2300);
    setTimeout(() => el.remove(), 2800);
  }

  // ---------- layout ----------
  _resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const top = $('#hud-top').getBoundingClientRect().bottom;
    const shop = $('#shop').getBoundingClientRect();
    const bottomPad = h - shop.top;
    this.stage.resize(w, h, top, bottomPad);
    const coin = $('#coins-pill .coin-ico').getBoundingClientRect();
    this.stage.coinTarget = { x: (coin.left + coin.width / 2) / w, y: (coin.top + coin.height / 2) / h };
  }
}

const app = new App();
window.__GS = app;
app.start().catch((e) => {
  console.error(e);
  const l = $('#loading');
  if (l) l.innerHTML = '<div class="load-err">Something went wrong. Please reload.</div>';
});
