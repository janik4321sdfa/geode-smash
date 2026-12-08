"""Integration test v1.1: console errors, 3-min economy sim with Fever/Boss/Bonus, frame time, screenshots."""
import json, sys, time
sys.path.insert(0, r"H:\arena\geode\media")
import make_media as mm

b = mm.Browser(1280, 720, 9341)
c = b.c
errs = []
c.call("Runtime.enable")
c.call("Log.enable")
# collect errors via in-page hooks too
c.ev("""(() => { window.__errs = []; window.addEventListener('error', e => window.__errs.push(String(e.message)));
 const oe = console.error; console.error = (...a) => { window.__errs.push(a.map(String).join(' ')); oe(...a); }; })()""")
c.ev("localStorage.clear(); true")
c.ev("location.reload(); true")
time.sleep(2.5)
for _ in range(80):
    try:
        if c.ev("Boolean(window.__GS && window.__GS.stage && window.__GS.game && !document.querySelector('#loading:not(.gone)'))"):
            break
    except Exception:
        pass
    time.sleep(0.25)
c.ev("""(() => { window.__errs = []; window.addEventListener('error', e => window.__errs.push(String(e.message)));
 const oe = console.error; console.error = (...a) => { window.__errs.push(a.map(String).join(' ')); oe(...a); }; })()""")

res = c.ev(r"""(() => {
  const a = window.__GS, g = a.game;
  a.paused = true; a._closeModal && a._closeModal();
  window.__rf = a.stage._renderFrame; a.stage._renderFrame = () => {};
  const out = { t2: null, fevers: 0, bosses: 0, orbs: 0, caught: 0, smashed: 0, buys: 0, maxCombo: 0 };
  let feverWas = false, tapAcc = 0, bossSeen = 0;
  const dt = 1/60;
  const buyOrder = ['hammer','robot','hammer','polish','luck','hammer','cart','robot','gold'];
  let renderMs = 0, frames = 0;
  for (let i = 0; i < 180 * 60; i++) {
    tapAcc += dt * 6;
    while (tapAcc >= 1) { tapAcc -= 1; a._tap(); }
    const t0 = performance.now();
    a._update(dt);
    renderMs += performance.now() - t0; frames++;
    if (g.feverActive() && !feverWas) out.fevers++;
    feverWas = g.feverActive();
    if (g.rock && g.rock.boss && g.rock.hp > 0 && bossSeen !== g.s.smashed) { bossSeen = g.s.smashed; out.bosses++; }
    out.maxCombo = Math.max(out.maxCombo, g.combo);
    if (a.orb) { if (!a.orb.counted) { a.orb.counted = 1; out.orbs++; } if (a.orb.t > 1.2) { a._catchOrb(); out.caught++; } }
    if (i % 30 === 0) {
      for (const id of buyOrder) { if (g.buy(id, 1)) out.buys++; }
      a._refreshAll();
    }
    // world 2 unlock moment: count coins incl. what we spent? track lifetime >= 3000 + spend
    if (out.t2 === null && g.s.lifetime >= 3000 + 0) out.tLife3k = out.tLife3k ?? +(i/60).toFixed(1);
    if (out.t2 === null && g.s.coins >= 3000) out.t2 = +(i/60).toFixed(1);
  }
  out.smashed = g.s.smashed; out.coins = Math.round(g.s.coins); out.lifetime = Math.round(g.s.lifetime);
  out.upg = g.s.upg; out.msPerUpdate = +(renderMs / frames).toFixed(2);
  out.quality = a.stage.quality; out.domNodes = document.querySelectorAll('#fx-layer *').length;
  a.stage._renderFrame = window.__rf;
  let t0 = performance.now(); for (let i = 0; i < 120; i++) a._update(1/60); out.msPerFrameWithRender = +((performance.now() - t0) / 120).toFixed(2);
  out.quality = a.stage.quality;
  out.errs = window.__errs.slice(0, 10);
  return out;
})()""")
print(json.dumps(res, indent=1))

# --- second run: 3-min economy with NO fever/boss effects to compare (baseline buy strategy only buys until 3000 saved)
res2 = c.ev(r"""(() => {
  const a = window.__GS; const G = a.game.constructor; a.stage._renderFrame = () => {};
  localStorage.clear();
  const g = new G(null); a.game = g; a.stage._disposeRock(); a.stage.rockState = 'none'; g.rock = null;
  a.nextRockIn = 0.2;
  const dt = 1/60; let tapAcc = 0; let t2 = null;
  const buyOrder = ['hammer','robot','hammer','polish','luck','hammer'];
  for (let i = 0; i < 300 * 60; i++) {
    tapAcc += dt * 5;
    while (tapAcc >= 1) { tapAcc -= 1; a._tap(); }
    a._update(dt);
    if (a.orb && a.orb.t > 1.5) a._catchOrb();
    // realistic kid: buys upgrades while cheap (< 25% of the 3000 goal), else saves
    if (i % 30 === 0) for (const id of buyOrder) { const q = g.buyQuote(id, 1); if (q.cost < 400 && g.s.coins - q.cost > 0) g.buy(id, 1); }
    if (t2 === null && g.s.coins >= 3000) { t2 = +(i/60).toFixed(1); break; }
  }
  a.stage._renderFrame = window.__rf;
  return { t2_world2_saver: t2, smashed: g.s.smashed, fevers: g.s.fevers, bossWins: g.s.bossWins, bonuses: g.s.bonuses, upg: g.s.upg, errs: window.__errs.slice(0,5) };
})()""")
print(json.dumps(res2, indent=1))

# --- screenshots of key moments
shots = {}
def snap(name):
    img = c.shot()
    p = mm.MEDIA / f"_t_{name}.jpg"
    img.save(p, quality=82)
    shots[name] = str(p)

c.ev("""(() => { const a = window.__GS, g = a.game; g.s.tut = 9; g.s.smashed = Math.max(g.s.smashed, 40); g.combo = 0; g.feverLeft = 0; a._refreshAll(); })()""")
# combo + fever
c.ev("""(() => { const a = window.__GS, g = a.game; for (let i=0;i<60;i++){ if (a.stage.canHit()) { a._tap(); } a._update(1/30);} g.startFever(); for (let i=0;i<18;i++){ a._tap(); a._update(1/60);} })()""")
snap("fever")
# boss
c.ev("""(() => { const a = window.__GS, g = a.game; g.feverLeft = 0; a._update(1/60); g.s.bossIn = 0; a.stage._disposeRock(); a.stage.rockState='none'; g.rock=null; a.nextRockIn=0; for (let i=0;i<40;i++) a._update(1/30); for (let i=0;i<4;i++){ a._tap(); a._update(1/30);} })()""")
snap("boss")
# boss crack
c.ev("""(() => { const a = window.__GS, g = a.game; if (g.rock) g.rock.hp = 0.0001; for (let i=0;i<3;i++){ a._tap(); a._update(1/60);} for (let i=0;i<14;i++) a._update(1/30); })()""")
snap("boss_crack")
# flying orb
c.ev("""(() => { const a = window.__GS; for (let i=0;i<120;i++) a._update(1/30); a._spawnOrb(); for (let i=0;i<70;i++) a._update(1/30); })()""")
snap("orb")
errs = c.ev("window.__errs")
print("SHOTS", json.dumps(shots))
print("ERRS_FINAL", json.dumps(errs))
b.close()
