"""Geode Smash Tycoon media: 4 gameplay screenshots (1920x1080), covers, 2 preview videos.
Headless Chrome CDP, deterministic stepping via window.__GS._update(dt).
Usage: python make_media.py [shots|covers|videos|all]
"""
import base64, io, json, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
import av
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import websocket

CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
MEDIA = Path(r"H:\arena\geode\media")
URL = "http://127.0.0.1:8795/?v=media"


class CDP:
    def __init__(self, ws):
        self.ws = websocket.create_connection(ws, timeout=60)
        self.seq = 0

    def call(self, m, p=None):
        self.seq += 1
        cid = self.seq
        self.ws.send(json.dumps({"id": cid, "method": m, "params": p or {}}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get("id") == cid:
                if "error" in msg:
                    raise RuntimeError(f"{m}: {msg['error']}")
                return msg.get("result", {})

    def ev(self, expr):
        r = self.call("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": True})
        if r.get("exceptionDetails"):
            raise RuntimeError("JS: " + json.dumps(r["exceptionDetails"])[:600])
        return r.get("result", {}).get("value")

    def shot(self):
        d = self.call("Page.captureScreenshot", {"format": "png"})
        return Image.open(io.BytesIO(base64.b64decode(d["data"]))).convert("RGB")


class Browser:
    def __init__(self, w, h, port):
        self.w, self.h = w, h
        ud = tempfile.mkdtemp(prefix="geo_media_")
        self.proc = subprocess.Popen([CHROME, "--headless=new", "--no-first-run", "--no-default-browser-check",
                                      "--autoplay-policy=no-user-gesture-required", "--ignore-gpu-blocklist",
                                      "--enable-webgl", f"--remote-debugging-port={port}", f"--user-data-dir={ud}",
                                      f"--window-size={w},{h + 120}", "about:blank"],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ws = None
        for _ in range(60):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=1) as r:
                    for t in json.loads(r.read().decode()):
                        if t.get("type") == "page" and t.get("webSocketDebuggerUrl"):
                            ws = t["webSocketDebuggerUrl"]
                if ws:
                    break
            except Exception:
                pass
            time.sleep(0.25)
        if not ws:
            raise RuntimeError("no CDP")
        self.c = CDP(ws)
        self.c.call("Page.enable")
        self.c.call("Emulation.setDeviceMetricsOverride", {"width": w, "height": h, "deviceScaleFactor": 1, "mobile": w < h})
        self.c.call("Page.navigate", {"url": URL})
        for _ in range(120):
            try:
                if self.c.ev("Boolean(window.__GS && window.__GS.stage && window.__GS.game && !document.querySelector('#loading:not(.gone)'))"):
                    break
            except Exception:
                pass
            time.sleep(0.25)
        time.sleep(0.6)
        self.c.ev(PREP)

    def close(self):
        try:
            self.c.ws.close()
        except Exception:
            pass
        self.proc.terminate()
        try:
            self.proc.wait(timeout=5)
        except Exception:
            self.proc.kill()


PREP = r"""(() => {
  const a = window.__GS, g = a.game;
  a.paused = true; a._closeModal && a._closeModal();
  window.__forceR = -1;
  if (!g.__origRoll) { g.__origRoll = g.rollRarity.bind(g); g.rollRarity = (l) => window.__forceR >= 0 ? window.__forceR : g.__origRoll(l); }
  window.__step = (n, dt) => { for (let i = 0; i < n; i++) a._update(dt || 1/30); };
  window.__setup = (o) => {
    const s = g.s;
    s.tut = 9; s.smashed = Math.max(s.smashed, o.smashed || 40);
    Object.assign(s.upg, o.upg || {});
    s.coins = o.coins || 0; s.lifetime = Math.max(s.lifetime, (o.coins || 0) * 3);
    s.unlocked = [true, true, true, true, true];
    for (let w = 0; w < 5; w++) for (let r = 0; r < (o.album || 0); r++) s.album[w + '_' + r] = 1;
    s.best = Math.max(s.best, 6); s.lucky = o.lucky ?? 3;
    a.stage.setHammerTier(Math.floor(s.upg.hammer / 15)); a.stage.setRobot(s.upg.robot);
    a._refreshAll();
  };
  window.__breakNow = (r) => {
    window.__forceR = r;
    let guard = 0;
    while (a.stage.rockState !== 'idle' && guard++ < 400) a._update(1/30);
    g.rock.hp = Math.min(g.rock.hp, 1); a._tap();
    window.__forceR = -1;
  };
  return true;
})()"""


def travel(b, w):
    b.c.ev(f"(async () => {{ const a = window.__GS; a.game.unlockWorld({w}); a.game.s.unlocked[{w}] = true; await a._travel({w}, true); a._closeModal(); return a.game.s.world; }})()")
    b.c.ev("window.__step(40)")


def open_with(b, rarity, frames=11):
    b.c.ev("document.getElementById('toasts').innerHTML = ''")
    """spawn rock with rarity, smash it, step until geode is open and gem visible"""
    b.c.ev(f"window.__forceR = {rarity}; window.__GS.game.rock = null; window.__GS.stage._disposeRock(); window.__GS.stage.rockState = 'none'; window.__GS.nextRockIn = 0; window.__step(30); window.__forceR = -1;")
    b.c.ev("(() => { const a = window.__GS; for (let i = 0; i < 4; i++) { a._tap(); a._update(1/30); a._update(1/30); } })()")
    b.c.ev(f"window.__breakNow({rarity})")
    b.c.ev(f"window.__step({frames})")


STATE = {"coins": 2480000, "upg": {"hammer": 46, "robot": 24, "polish": 18, "luck": 12, "cart": 9, "gold": 7}, "album": 5, "world": 0}


def shots():
    b = Browser(1920, 1080, 9311)
    try:
        b.c.ev(f"window.__setup({json.dumps(STATE)})")
        plan = [("gameplay_1_river.png", 0, 4), ("gameplay_2_frost.png", 2, 6), ("gameplay_3_lava.png", 3, 5), ("gameplay_4_star.png", 4, 7)]
        for name, w, r in plan:
            travel(b, w)
            open_with(b, r)
            b.c.ev("document.getElementById('toasts').innerHTML = ''")
            b.c.shot().save(MEDIA / name)
            print("OK", name, flush=True)
        b.c.ev("window.__GS._showAlbum()")
        b.c.ev("window.__step(12)")
        b.c.shot().save(MEDIA / "gameplay_5_album.png")
        print("OK gameplay_5_album.png", flush=True)
    finally:
        b.close()


def font(sz):
    for f in [r"C:\Windows\Fonts\ariblk.ttf", r"C:\Windows\Fonts\segoeuib.ttf"]:
        try:
            return ImageFont.truetype(f, sz)
        except Exception:
            pass
    return ImageFont.load_default()


def title(img, lines, y_frac, size):
    d = ImageDraw.Draw(img)
    W, H = img.size
    y = int(H * y_frac)
    for i, (txt, col) in enumerate(lines):
        fs = int(size * (1 if i == 0 else 0.78))
        while True:
            f = font(fs)
            bb = d.textbbox((0, 0), txt, font=f, stroke_width=int(size * 0.09))
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            if tw <= W * 0.9 or fs < 20:
                break
            fs -= 2
        x = (W - tw) // 2
        sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((x + int(size * 0.05), y + int(size * 0.08)), txt, font=f, fill=(20, 8, 40, 200), stroke_width=int(size * 0.09), stroke_fill=(20, 8, 40, 200))
        img.paste(Image.alpha_composite(img.convert("RGBA"), sh.filter(ImageFilter.GaussianBlur(size * 0.04))).convert("RGB"))
        d = ImageDraw.Draw(img)
        d.text((x, y), txt, font=f, fill=col, stroke_width=int(size * 0.09), stroke_fill=(33, 16, 66))
        y += int(th * 1.12)
    return img


def covers():
    specs = [("cover_landscape_1920x1080.png", 1920, 1080, 4, 0.06, 150, 9321),
             ("cover_portrait_800x1200.png", 800, 1200, 3, 0.06, 98, 9322),
             ("cover_portrait_1080x1920.png", 1080, 1920, 3, 0.06, 132, 9323),
             ("cover_square_800x800.png", 800, 800, 4, 0.05, 84, 9324)]
    for name, w, h, world, yf, size, port in specs:
        b = Browser(w, h, port)
        try:
            b.c.ev(f"window.__setup({json.dumps({**STATE, 'world': 0})})")
            travel(b, world)
            b.c.ev("document.getElementById('ui').style.visibility = 'hidden'")
            b.c.ev("(() => { const a = window.__GS; a._resize(); })()")
            open_with(b, 7, frames=13)
            img = b.c.shot()
            img = title(img, [("GEODE SMASH", (255, 226, 92)), ("TYCOON", (255, 255, 255))], yf, size)
            img.save(MEDIA / name)
            print("OK", name, flush=True)
        finally:
            b.close()
    land = Image.open(MEDIA / "cover_landscape_1920x1080.png")
    itch = land.resize((630, 354), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (630, 500), (33, 16, 66))
    sq = Image.open(MEDIA / "cover_square_800x800.png").resize((500, 500), Image.Resampling.LANCZOS)
    canvas = land.resize((889, 500), Image.Resampling.LANCZOS).crop((130, 0, 760, 500))
    canvas.save(MEDIA / "cover_itch_630x500.png")
    print("OK cover_itch_630x500.png")


def video(name, w, h, port, fps=30, secs=15):
    b = Browser(w, h, port)
    try:
        b.c.ev(f"window.__setup({json.dumps({'coins': 900, 'upg': {'hammer': 8, 'robot': 0, 'polish': 3, 'luck': 1, 'cart': 0, 'gold': 1}, 'album': 1, 'world': 0, 'smashed': 12})})")
        b.c.ev("window.__step(30)")
        out = MEDIA / name
        cont = av.open(str(out), mode="w")
        st = cont.add_stream("libx264", rate=fps)
        st.width, st.height = w, h
        st.pix_fmt = "yuv420p"
        st.options = {"crf": "21", "preset": "medium"}
        total = fps * secs
        rar_seq = [1, 2, 3, 4, 2, 5, 3, 6, 4, 7, 5, 6]
        ri = 0
        events = {int(3.2 * fps): "buyRobot", int(5.5 * fps): "w1", int(8.0 * fps): "buy", int(10.0 * fps): "w3", int(12.8 * fps): "w4"}
        for i in range(total):
            ev = events.get(i)
            if ev == "buyRobot":
                b.c.ev("(() => { const a = window.__GS; a.game.s.coins += 5000; a.buyMode = 10; a._buy('robot'); a.buyMode = 1; })()")
            elif ev == "buy":
                b.c.ev("(() => { const a = window.__GS; a.game.s.coins += 1e6; a.buyMode = 10; a._buy('hammer'); a._buy('robot'); a.buyMode = 1; })()")
            elif ev and ev.startswith("w"):
                wi = int(ev[1])
                b.c.ev(f"(async () => {{ const a = window.__GS; a.game.s.unlocked[{wi}] = true; a.game.s.coins += 1e9; await a._travel({wi}, true); }})()")
            # tap rhythm ~7/s; force a nice rarity sequence on every new rock
            st_state = b.c.ev("window.__GS.stage.rockState")
            if st_state == "none" or st_state == "empty":
                b.c.ev(f"window.__forceR = {rar_seq[ri % len(rar_seq)]};")
            elif st_state == "idle":
                ri_cur = rar_seq[ri % len(rar_seq)]
                b.c.ev("window.__forceR = -1;")
            if i % 4 == 0 and st_state == "idle":
                b.c.ev("(() => { const a = window.__GS, r = a.game.rock; if (r && r.hp > r.maxHp * 0.34) r.hp = Math.max(r.hp - r.maxHp * 0.22, 1); a._tap(); })()")
                if b.c.ev("window.__GS.stage.rockState") == "open":
                    ri += 1
            b.c.ev(f"window.__GS._update({1 / fps:.5f})")
            img = b.c.shot()
            if img.size != (w, h):
                img = img.resize((w, h), Image.Resampling.LANCZOS)
            for p in st.encode(av.VideoFrame.from_image(img)):
                cont.mux(p)
        for p in st.encode():
            cont.mux(p)
        cont.close()
        print(f"OK {name} {out.stat().st_size / 1048576:.2f} MB", flush=True)
    finally:
        b.close()


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("shots", "all"):
        shots()
    if what in ("covers", "all"):
        covers()
    if what in ("videos", "all"):
        video("preview_gameplay_15s.mp4", 1280, 720, 9331)
        video("preview_portrait_2x3_15s.mp4", 800, 1200, 9332)
