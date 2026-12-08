// Geode Smash Tycoon - 3D stage (three.js). Only visuals live here.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RARITIES } from './data.js';

const TAU = Math.PI * 2;
const ROCK_Y = 0.62;
const HAMMER_HIT = new THREE.Vector3(0.36, 1.38, 0.28);
const ROBOT_BASE = new THREE.Vector2(-1.9, 0.18);
const ROBOT_HIT = new THREE.Vector2(-0.42, 1.36);
const ROBOT_UP = new THREE.Vector2(-1.2, 1.95);
const ROBOT_Z = -0.25;
const L1 = 1.35;
const L2 = 1.15;

// ---------- small helpers ----------
function hash(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let r = 0;
  for (let dx = 0; dx < 2; dx++) {
    for (let dy = 0; dy < 2; dy++) {
      for (let dz = 0; dz < 2; dz++) {
        r += hash(xi + dx, yi + dy, zi + dz) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
      }
    }
  }
  return r;
}

function rng(seed) {
  let s = Math.floor(seed * 9973) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeBack = (t) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const clamp01 = (t) => Math.max(0, Math.min(1, t));

function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeTextures() {
  const glow = canvasTex(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.22, 'rgba(255,255,255,0.6)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.15)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
  const rays = canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    const n = 14;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate((i / n) * TAU);
      const gr = g.createLinearGradient(0, 0, s / 2, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(s / 2, -s * 0.05);
      g.lineTo(s / 2, s * 0.05);
      g.closePath();
      g.fill();
      g.restore();
    }
  });
  const star = canvasTex(64, (g, s) => {
    const c = s / 2;
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.15, 'rgba(255,255,255,0.8)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.moveTo(c, 2); g.lineTo(c + 3, c - 3); g.lineTo(s - 2, c); g.lineTo(c + 3, c + 3);
    g.lineTo(c, s - 2); g.lineTo(c - 3, c + 3); g.lineTo(2, c); g.lineTo(c - 3, c - 3);
    g.closePath();
    g.fill();
  });
  const shadow = canvasTex(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)');
    gr.addColorStop(0.6, 'rgba(0,0,0,0.25)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
  return { glow, rays, star, shadow };
}

function gradientTex(top, bottom) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top);
  gr.addColorStop(1, bottom);
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function std(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: o.r ?? 0.85, metalness: o.m ?? 0, flatShading: o.flat ?? true,
    emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.o ?? 1,
    envMapIntensity: o.env ?? 0.6, vertexColors: !!o.vc,
  });
}

// ---------- geode geometry ----------
function radiusFn(seed) {
  return (d) => {
    const n1 = vnoise(d.x * 1.7 + seed, d.y * 1.7 + seed * 0.7, d.z * 1.7 - seed);
    const n2 = vnoise(d.x * 4.3 - seed, d.y * 4.3 + 3.1, d.z * 4.3 + seed * 1.3);
    return 0.88 + 0.22 * n1 + 0.07 * n2;
  };
}

function shapePoint(d, R, out) {
  const r = R(d);
  out.set(d.x * r, d.y * r * 0.92, d.z * r * 0.96);
  if (out.y < -0.6) out.y = -0.6 + (out.y + 0.6) * 0.22;
  return out;
}

function shellHalf(sign, R, palette, seed, scale = 1) {
  const geo = new THREE.SphereGeometry(1, 30, 22, sign > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
  const pos = geo.attributes.position;
  const d = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    shapePoint(d, R, p);
    p.x = sign > 0 ? Math.max(0, p.x) : Math.min(0, p.x);
    pos.setXYZ(i, p.x * scale, p.y * scale, p.z * scale);
  }
  const g = geo.toNonIndexed();
  geo.dispose();
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  const cols = new Float32Array(n * 3);
  const c0 = new THREE.Color(palette[0]);
  const c1 = new THREE.Color(palette[1]);
  const c2 = new THREE.Color(palette[2]);
  const c = new THREE.Color();
  const a = g.attributes.position;
  for (let i = 0; i < n; i += 3) {
    const cx = (a.getX(i) + a.getX(i + 1) + a.getX(i + 2)) / 3;
    const cy = (a.getY(i) + a.getY(i + 1) + a.getY(i + 2)) / 3;
    const cz = (a.getZ(i) + a.getZ(i + 1) + a.getZ(i + 2)) / 3;
    const k = vnoise(cx * 3 + seed, cy * 3, cz * 3 - seed);
    if (k < 0.45) c.copy(c0).lerp(c1, k / 0.45);
    else c.copy(c0).lerp(c2, (k - 0.45) / 0.55);
    const j = 0.92 + hash(cx * 50, cy * 50, cz * 50) * 0.16;
    c.multiplyScalar(j);
    for (let v = 0; v < 3; v++) {
      cols[(i + v) * 3] = c.r;
      cols[(i + v) * 3 + 1] = c.g;
      cols[(i + v) * 3 + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

// flat cut face: outer rim (shell color) + crust band (light)
function cutFace(R, rimColor, bandColor, sign) {
  const N = 56;
  const verts = [];
  const cols = [];
  const d = new THREE.Vector3();
  const o = new THREE.Vector3();
  const rim = new THREE.Color(rimColor);
  const band = new THREE.Color(bandColor);
  const ring = [];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * TAU;
    d.set(0, Math.cos(a), Math.sin(a));
    shapePoint(d, R, o);
    ring.push(o.clone());
  }
  const x = -sign * 0.002;
  const push = (p, c) => {
    verts.push(x, p.y, p.z);
    cols.push(c.r, c.g, c.b);
  };
  const lerpS = (p, s) => new THREE.Vector3(0, p.y * s, p.z * s);
  for (let k = 0; k < N; k++) {
    const A = ring[k];
    const B = ring[(k + 1) % N];
    const layers = [[1, 0.86, rim], [0.86, 0.72, band]];
    for (const [s0, s1, col] of layers) {
      const a0 = lerpS(A, s0), b0 = lerpS(B, s0), a1 = lerpS(A, s1), b1 = lerpS(B, s1);
      push(a0, col); push(b0, col); push(a1, col);
      push(b0, col); push(b1, col); push(a1, col);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

function gemGeometry() {
  const pts = [
    new THREE.Vector2(0.0, -0.62),
    new THREE.Vector2(0.52, -0.02),
    new THREE.Vector2(0.52, 0.06),
    new THREE.Vector2(0.33, 0.3),
    new THREE.Vector2(0.0, 0.3),
  ];
  const g = new THREE.LatheGeometry(pts, 8);
  const ng = g.toNonIndexed();
  g.dispose();
  ng.computeVertexNormals();
  return ng;
}

function rainbowColors(geo) {
  const n = geo.attributes.position.count;
  const cols = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    c.setHSL((i / n + Math.random() * 0.1) % 1, 0.85, 0.62);
    for (let v = 0; v < 3; v++) {
      cols[(i + v) * 3] = c.r;
      cols[(i + v) * 3 + 1] = c.g;
      cols[(i + v) * 3 + 2] = c.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
}

function surfaceTube(R, seed, color, len = 7) {
  const r = rng(seed);
  const d = new THREE.Vector3(r() - 0.5, 0.3 + r() * 0.7, 0.4 + r() * 0.6).normalize();
  const pts = [];
  const p = new THREE.Vector3();
  const step = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.16);
  for (let i = 0; i < len; i++) {
    shapePoint(d, R, p);
    pts.push(p.clone().multiplyScalar(1.012));
    step.add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.12)).setLength(0.16);
    d.add(step).normalize();
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, len * 4, 0.02, 4, false);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
}

function seamTube(R, color) {
  const pts = [];
  const d = new THREE.Vector3();
  const o = new THREE.Vector3();
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * TAU;
    d.set(0, Math.cos(a), Math.sin(a));
    shapePoint(d, R, o);
    pts.push(o.clone().multiplyScalar(1.01));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const g = new THREE.TubeGeometry(curve, 96, 0.022, 4, true);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
}

// ---------- the stage ----------
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 120);
    this.camBase = new THREE.Vector3(0, 2.45, 6.4);
    this.camLook = new THREE.Vector3(0, 0.95, 0);
    this.shake = 0;
    this.tex = makeTextures();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x666666, 1.0);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.0);
    this.sun.position.set(3, 6, 4);
    this.scene.add(this.sun);
    this.gemLight = new THREE.PointLight(0xffffff, 0, 6, 1.6);
    this.gemLight.position.set(0, 1.6, 0.8);
    this.scene.add(this.gemLight);

    this.decor = new THREE.Group();
    this.scene.add(this.decor);
    this.ambient = null;

    // table
    this.table = new THREE.Group();
    this.scene.add(this.table);

    // blob shadow under rock
    this.shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.0),
      new THREE.MeshBasicMaterial({ map: this.tex.shadow, transparent: true, depthWrite: false })
    );
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.012;
    this.scene.add(this.shadowMesh);

    this._buildHammer();
    this._buildRobot();
    this._buildFx();

    this.rockGroup = null;
    this.rockState = 'none';
    this.rockT = 0;
    this.rockInfo = null;
    this.squash = { s: 0, v: 0 };
    this.wobble = 0;
    this.hammerT = 1;
    this.robotPhase = 0;
    this.robotLevel = 0;
    this.time = 0;
    this.onCoinArrive = null;
    this.onEmpty = null;
    this.coinTarget = { x: 0.5, y: 0.06 };
    this.viewW = 1;
    this.viewH = 1;
    this.lowFx = false;
  }

  // ---------- setup ----------
  _buildHammer() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.35, 8), std(0x9a6232, { r: 0.7 }));
    handle.position.y = 0.66;
    g.add(handle);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.32, 8), std(0xd8452f, { r: 0.6 }));
    grip.position.y = 0.2;
    g.add(grip);
    this.hammerHeadMat = std(0x8f969e, { r: 0.35, m: 0.6, env: 1 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.34, 0.34), this.hammerHeadMat);
    head.position.y = 1.32;
    g.add(head);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.38), std(0x5b6168, { r: 0.3, m: 0.7, env: 1 }));
    face.position.set(-0.31, 1.32, 0);
    g.add(face);
    this.hammerGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.tex.glow, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.hammerGlow.position.set(0, 1.32, 0);
    this.hammerGlow.scale.setScalar(1.3);
    g.add(this.hammerGlow);
    this.hammer = g;
    this.scene.add(g);
  }

  setHammerTier(tier) {
    const tiers = [
      { c: 0x8f969e, m: 0.6, glow: 0 },
      { c: 0xb8c3cc, m: 0.8, glow: 0 },
      { c: 0xffc83d, m: 0.9, glow: 0.25 },
      { c: 0x7fe7ff, m: 0.4, glow: 0.35 },
      { c: 0xff3b6b, m: 0.5, glow: 0.45 },
      { c: 0xc56bff, m: 0.5, glow: 0.55 },
    ];
    const t = tiers[Math.min(tier, tiers.length - 1)];
    this.hammerHeadMat.color.setHex(t.c);
    this.hammerHeadMat.metalness = t.m;
    this.hammerHeadMat.emissive.setHex(t.c);
    this.hammerHeadMat.emissiveIntensity = t.glow * 0.6;
    this.hammerGlow.material.color.setHex(t.c);
    this.hammerGlowBase = t.glow;
  }

  _buildRobot() {
    const g = new THREE.Group();
    this.robotMat = std(0x9aa4b1, { r: 0.4, m: 0.7, env: 1 });
    this.robotAccent = std(0xffb21e, { r: 0.5, m: 0.2, e: 0x000000 });
    const dark = std(0x30363f, { r: 0.5, m: 0.6 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.3, 10), dark);
    base.position.set(ROBOT_BASE.x, 0.15, ROBOT_Z);
    g.add(base);
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 10), this.robotAccent);
    baseRing.position.set(ROBOT_BASE.x, 0.26, ROBOT_Z);
    g.add(baseRing);
    this.rSeg1 = new THREE.Mesh(new THREE.BoxGeometry(L1, 0.2, 0.22), this.robotMat);
    this.rSeg2 = new THREE.Mesh(new THREE.BoxGeometry(L2, 0.17, 0.19), this.robotMat);
    this.rJ0 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), this.robotAccent);
    this.rJ1 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), this.robotAccent);
    this.rHead = new THREE.Group();
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.3, 10), dark);
    piston.position.y = 0.12;
    this.rHead.add(piston);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 10), this.robotAccent);
    band.position.y = 0.2;
    this.rHead.add(band);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x6cf6ff }));
    eye.position.set(0.12, 0.14, 0.18);
    this.rHead.add(eye);
    g.add(this.rSeg1, this.rSeg2, this.rJ0, this.rJ1, this.rHead);
    this.robot = g;
    g.visible = false;
    this.scene.add(g);
    this._poseRobot(ROBOT_UP);
  }

  setRobot(level) {
    this.robotLevel = level;
    this.robot.visible = level > 0;
    const tiers = [0x9aa4b1, 0x4f8cff, 0xffc83d, 0xc56bff, 0xff4f7b];
    const i = level >= 60 ? 4 : level >= 35 ? 3 : level >= 20 ? 2 : level >= 8 ? 1 : 0;
    this.robotMat.color.setHex(tiers[i]);
  }

  _poseRobot(T) {
    const B = ROBOT_BASE;
    const dx = T.x - B.x;
    const dy = T.y - B.y;
    let d = Math.hypot(dx, dy);
    d = Math.min(d, L1 + L2 - 0.01);
    const phi = Math.atan2(dy, dx);
    const a = Math.acos(clamp01((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    const ex = B.x + L1 * Math.cos(phi + a);
    const ey = B.y + L1 * Math.sin(phi + a);
    const tx = B.x + d * Math.cos(phi);
    const ty = B.y + d * Math.sin(phi);
    this.rSeg1.position.set((B.x + ex) / 2, (B.y + ey) / 2, ROBOT_Z);
    this.rSeg1.rotation.z = Math.atan2(ey - B.y, ex - B.x);
    this.rSeg2.position.set((ex + tx) / 2, (ey + ty) / 2, ROBOT_Z);
    this.rSeg2.rotation.z = Math.atan2(ty - ey, tx - ex);
    this.rJ0.position.set(B.x, B.y, ROBOT_Z);
    this.rJ1.position.set(ex, ey, ROBOT_Z);
    this.rHead.position.set(tx, ty - 0.3, ROBOT_Z);
  }

  _buildFx() {
    // chips
    this.chipMax = 160;
    const chipGeo = new THREE.DodecahedronGeometry(1, 0);
    this.chipMesh = new THREE.InstancedMesh(chipGeo, std(0xffffff, { r: 0.8 }), this.chipMax);
    this.chipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.chipMesh.frustumCulled = false;
    this.chips = [];
    const c = new THREE.Color(0x888888);
    for (let i = 0; i < this.chipMax; i++) {
      this.chips.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 0.05 });
      this.chipMesh.setColorAt(i, c);
    }
    this.chipIdx = 0;
    this.scene.add(this.chipMesh);
    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3();

    // sparkles
    this.sparks = [];
    for (let i = 0; i < 48; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.tex.star, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      s.visible = false;
      this.scene.add(s);
      this.sparks.push({ s, life: 0, max: 1, v: new THREE.Vector3(), size: 0.2 });
    }
    this.sparkIdx = 0;

    // gem + glow + rays
    this.gemGeo = gemGeometry();
    this.gemMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.15, flatShading: true, envMapIntensity: 1.6 });
    this.gem = new THREE.Mesh(this.gemGeo, this.gemMat);
    this.gem.visible = false;
    this.scene.add(this.gem);
    this.gemGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.tex.glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.gemGlow.visible = false;
    this.scene.add(this.gemGlow);
    this.rays = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.tex.rays, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.rays.visible = false;
    this.scene.add(this.rays);
  }

  // ---------- world ----------
  setWorld(w) {
    this.world = w;
    this.scene.background = gradientTex(w.sky[0], w.sky[1]);
    this.scene.fog = new THREE.Fog(w.fog, 13, 38);
    const dark = w.decor === 'lava' || w.decor === 'star';
    this.hemi.color.set(dark ? 0xffd2c0 : 0xffffff);
    this.hemi.groundColor.set(w.tableDark);
    this.hemi.intensity = dark ? 0.75 : 1.05;
    this.sun.intensity = dark ? 1.3 : 2.1;
    this.sun.color.set(w.decor === 'lava' ? 0xffb38a : w.decor === 'star' ? 0xc9b8ff : 0xfff4e0);

    // rebuild table + decor
    for (const grp of [this.table, this.decor]) {
      while (grp.children.length) {
        const o = grp.children.pop();
        o.traverse((m) => {
          if (m.geometry) m.geometry.dispose();
          if (m.material && m.material.dispose) m.material.dispose();
        });
      }
    }
    if (this.ambient) {
      this.scene.remove(this.ambient);
      this.ambient.geometry.dispose();
      this.ambient.material.dispose();
      this.ambient = null;
    }
    this._buildTable(w);
    this._buildDecor(w);
    this._buildAmbient(w);
  }

  _buildTable(w) {
    const top = std(w.table, { r: 0.75 });
    const side = std(w.tableDark, { r: 0.85 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.4, 0.62, 14), [side, top, side]);
    body.position.y = -0.31;
    this.table.add(body);
    // top rings / detail
    const ringMat = std(new THREE.Color(w.tableDark).lerp(new THREE.Color(w.table), 0.5), { r: 0.8 });
    for (const r of [1.5, 0.9]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 4, 40), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.004;
      this.table.add(ring);
    }
    if (w.decor === 'lava') {
      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(2.27, 0.05, 6, 48), new THREE.MeshBasicMaterial({ color: 0xff7a1a }));
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = -0.05;
      this.table.add(glowRing);
    }
    if (w.decor === 'star') {
      const neon = new THREE.Mesh(new THREE.TorusGeometry(2.27, 0.04, 6, 48), new THREE.MeshBasicMaterial({ color: 0x8f7bff }));
      neon.rotation.x = -Math.PI / 2;
      neon.position.y = 0.0;
      this.table.add(neon);
    }
    // ground
    const groundCol = {
      river: 0x7cc25a, canyon: 0xe0a060, frost: 0xeaf4ff, lava: 0x2e2220, star: 0x2a2450,
    }[w.decor];
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 40), std(groundCol, { r: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.62;
    this.table.add(ground);
  }

  _buildDecor(w) {
    const r = rng(7 + w.id * 13);
    const add = (geo, mat, x, y, z, s = 1, ry = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.setScalar(s);
      m.rotation.y = ry;
      this.decor.add(m);
      return m;
    };
    // positions in a ring, mostly behind and to the sides of the table
    const spots = [];
    for (let i = 0; i < 46; i++) {
      const a = -Math.PI * 0.05 + r() * Math.PI * 1.1;
      const dist = 5 + r() * 13;
      const x = Math.cos(a) * dist * 1.35;
      const z = -Math.sin(a) * dist + 1.5;
      if (z > 1.2 && Math.abs(x) < 5) continue;
      spots.push([x, z, r()]);
    }
    const G = -0.62;
    if (w.decor === 'river') {
      const leaf = [std(0x4fae4a), std(0x3d9a43), std(0x67c25a)];
      const trunk = std(0x7a4b2a);
      const rock = std(0x9aa0a6);
      const water = new THREE.Mesh(new THREE.PlaneGeometry(90, 3.4), std(0x48b6ff, { r: 0.2, m: 0.1, env: 1.2 }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, G + 0.01, -9);
      this.decor.add(water);
      spots.forEach(([x, z, k], i) => {
        if (Math.abs(z + 9) < 2.2) return;
        if (k < 0.55) {
          const s = 0.8 + k;
          add(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 6), trunk, x, G + 0.6 * s, z, s);
          add(new THREE.ConeGeometry(0.9, 1.8, 7), leaf[i % 3], x, G + 1.9 * s, z, s, k * 6);
          add(new THREE.ConeGeometry(0.7, 1.4, 7), leaf[(i + 1) % 3], x, G + 2.6 * s, z, s, k * 3);
        } else if (k < 0.8) {
          add(new THREE.IcosahedronGeometry(0.7, 0), leaf[i % 3], x, G + 0.4, z, 0.7 + k * 0.6, k * 5);
        } else {
          add(new THREE.DodecahedronGeometry(0.6, 0), rock, x, G + 0.25, z, 0.6 + k * 0.6, k * 4);
        }
      });
    } else if (w.decor === 'canyon') {
      const mesa = [std(0xd2693c), std(0xc45a32), std(0xe08550)];
      const cactus = std(0x3f9e57);
      spots.forEach(([x, z, k], i) => {
        if (k < 0.4 && Math.hypot(x, z) > 9) {
          const h = 2 + k * 9;
          add(new THREE.CylinderGeometry(1.6 + k * 2, 2.2 + k * 2, h, 7), mesa[i % 3], x, G + h / 2, z, 1, k * 9);
        } else if (k < 0.7) {
          const s = 0.7 + k * 0.6;
          add(new THREE.CylinderGeometry(0.16, 0.18, 1.6, 7), cactus, x, G + 0.8 * s, z, s);
          const arm = add(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 6), cactus, x + 0.25 * s, G + 1.0 * s, z, s);
          arm.rotation.z = -0.9;
        } else {
          add(new THREE.DodecahedronGeometry(0.6, 0), mesa[(i + 1) % 3], x, G + 0.2, z, 0.5 + k * 0.7, k * 3);
        }
      });
    } else if (w.decor === 'frost') {
      const ice = std(0x9fe3ff, { r: 0.15, m: 0.1, env: 1.4, e: 0x2b7fb3, ei: 0.25 });
      const pine = std(0x2f6b5a);
      const snow = std(0xffffff);
      spots.forEach(([x, z, k], i) => {
        if (k < 0.45) {
          const h = 1.2 + k * 4;
          const sp = add(new THREE.ConeGeometry(0.35 + k * 0.4, h, 5), ice, x, G + h / 2, z, 1, k * 7);
          sp.rotation.z = (k - 0.22) * 0.6;
        } else if (k < 0.85) {
          const s = 0.8 + k * 0.7;
          add(new THREE.ConeGeometry(0.85, 1.8, 7), pine, x, G + 1.0 * s, z, s);
          add(new THREE.ConeGeometry(0.42, 0.75, 7), snow, x, G + 1.75 * s, z, s);
        } else {
          add(new THREE.IcosahedronGeometry(0.6, 0), snow, x, G + 0.2, z, 0.6 + k, k * 4);
        }
      });
    } else if (w.decor === 'lava') {
      const rock = std(0x2b2422, { r: 0.95 });
      const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a });
      spots.forEach(([x, z, k], i) => {
        if (k < 0.3) {
          const pool = new THREE.Mesh(new THREE.CircleGeometry(1 + k * 4, 9), lavaMat);
          pool.rotation.x = -Math.PI / 2;
          pool.position.set(x, G + 0.02, z);
          this.decor.add(pool);
        } else {
          const h = 0.8 + k * 5;
          const sp = add(new THREE.ConeGeometry(0.5 + k, h, 5), rock, x, G + h / 2, z, 1, k * 8);
          sp.rotation.z = (k - 0.6) * 0.4;
        }
      });
      const volcano = add(new THREE.CylinderGeometry(2.5, 11, 9, 9, 1, true), rock, 4, G + 4.5, -26);
      volcano.rotation.y = 0.3;
      const crater = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 6), lavaMat);
      crater.position.set(4, G + 8.8, -26);
      crater.scale.y = 0.25;
      this.decor.add(crater);
    } else if (w.decor === 'star') {
      const crys = [
        std(0x6cf6ff, { r: 0.1, env: 1.4, e: 0x2bb3c9, ei: 0.6 }),
        std(0xff7bf0, { r: 0.1, env: 1.4, e: 0xc93ab8, ei: 0.6 }),
      ];
      const rock = std(0x4a4266);
      spots.forEach(([x, z, k], i) => {
        if (k < 0.5) {
          const h = 1 + k * 4;
          const sp = add(new THREE.OctahedronGeometry(0.5, 0), crys[i % 2], x, G + h * 0.5, z, 1, k * 6);
          sp.scale.set(0.6 + k, h, 0.6 + k);
        } else {
          add(new THREE.DodecahedronGeometry(0.7, 0), rock, x, G + 0.2, z, 0.5 + k, k * 4);
        }
      });
      const planet = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), std(0x8f6bff, { r: 0.6, e: 0x3b1f8a, ei: 0.5 }));
      planet.position.set(-14, 9, -38);
      this.decor.add(planet);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(8, 0.5, 4, 48), new THREE.MeshBasicMaterial({ color: 0xffc2f5, transparent: true, opacity: 0.7 }));
      ring.position.copy(planet.position);
      ring.rotation.set(1.2, 0.3, 0.2);
      this.decor.add(ring);
    }
  }

  _buildAmbient(w) {
    const n = 140;
    const pos = new Float32Array(n * 3);
    const r = rng(99 + w.id);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * 22;
      pos[i * 3 + 1] = r() * 9 - 0.5;
      pos[i * 3 + 2] = -r() * 16 + 3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const cfg = {
      river: { c: 0xfff6b0, s: 0.09, add: false, o: 0.8 },
      canyon: { c: 0xffe0b0, s: 0.07, add: false, o: 0.6 },
      frost: { c: 0xffffff, s: 0.12, add: false, o: 0.95 },
      lava: { c: 0xff8a2a, s: 0.12, add: true, o: 1 },
      star: { c: 0xffffff, s: 0.1, add: true, o: 1 },
    }[w.decor];
    const mat = new THREE.PointsMaterial({
      color: cfg.c, size: cfg.s, map: this.tex.glow, transparent: true, opacity: cfg.o, depthWrite: false,
      blending: cfg.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.ambient = new THREE.Points(geo, mat);
    this.ambient.userData.kind = w.decor;
    this.scene.add(this.ambient);
  }

  // ---------- rock lifecycle ----------
  spawnRock(rock) {
    this._disposeRock();
    const w = this.world;
    const rar = RARITIES[rock.rarity];
    const seed = rock.seed;
    const R = radiusFn(seed);
    let palette = w.shell;
    let shellOpts = { r: 0.9, m: 0, env: 0.5 };
    if (rock.gold) {
      palette = ['#ffcf4a', '#e0a21b', '#fff0a8'];
      shellOpts = { r: 0.32, m: 0.85, env: 1.3 };
    } else if (rock.lucky) {
      palette = ['#b48cff', '#8c62e8', '#ffb3f2'];
      shellOpts = { r: 0.45, m: 0.2, env: 1.0 };
    }
    const shellMat = std(0xffffff, { ...shellOpts, vc: true });
    const faceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 0.4 });
    const crystalColor = new THREE.Color(rar.color);
    const cavityCol = crystalColor.clone().multiplyScalar(0.35);
    const cavityMat = std(cavityCol, { r: 0.6, e: crystalColor, ei: 0.12 });
    cavityMat.side = THREE.BackSide;
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.12, metalness: 0.05, flatShading: true, emissive: crystalColor, emissiveIntensity: 0.28, envMapIntensity: 1.5,
    });

    const group = new THREE.Group();
    const halves = [];
    const coneGeo = new THREE.ConeGeometry(1, 1, 5);
    coneGeo.translate(0, 0.5, 0);
    const r = rng(seed + 1);
    for (const sign of [-1, 1]) {
      const half = new THREE.Group();
      half.add(new THREE.Mesh(shellHalf(sign, R, palette, seed), shellMat));
      half.add(new THREE.Mesh(cutFace(R, palette[1], w.band, sign), faceMat));
      const cav = new THREE.Mesh(shellHalf(sign, R, ['#ffffff', '#ffffff', '#ffffff'], seed, 0.7), cavityMat);
      cav.scale.x = 0.85;
      half.add(cav);
      // crystals on the cavity, pointing to the centre
      const count = 30;
      const inst = new THREE.InstancedMesh(coneGeo, crystalMat, count);
      const d = new THREE.Vector3();
      const p = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);
      const q = new THREE.Quaternion();
      const m = new THREE.Matrix4();
      const sc = new THREE.Vector3();
      const col = new THREE.Color();
      for (let i = 0; i < count; i++) {
        d.set(sign * (0.15 + r() * 0.85), r() * 2 - 1, r() * 2 - 1).normalize();
        shapePoint(d, R, p);
        p.multiplyScalar(0.7);
        p.x *= 0.85;
        const dir = p.clone().multiplyScalar(-1).normalize();
        dir.x -= sign * 0.35;
        dir.add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5)).normalize();
        q.setFromUnitVectors(up, dir);
        const wdt = 0.05 + r() * 0.07;
        sc.set(wdt, 0.16 + r() * 0.26, wdt);
        m.compose(p, q, sc);
        inst.setMatrixAt(i, m);
        if (rock.rarity === 7) col.setHSL(r(), 0.85, 0.65);
        else col.copy(crystalColor).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.18);
        inst.setColorAt(i, col);
      }
      half.add(inst);
      halves.push(half);
      group.add(half);
    }
    // cracks + seam glow (hint of what's inside)
    const glowCol = new THREE.Color(rar.glow);
    const cracks = [];
    for (let i = 0; i < 3; i++) {
      const t = surfaceTube(R, seed + i * 3.7, glowCol, 6 + i);
      t.visible = false;
      group.add(t);
      cracks.push(t);
    }
    const seam = seamTube(R, glowCol);
    group.add(seam);

    group.position.set(5.5, ROCK_Y, 0);
    this.scene.add(group);
    this.rockGroup = group;
    this.rockInfo = { rock, halves, cracks, seam, shellMat, mats: [shellMat, faceMat, cavityMat, crystalMat], coneGeo, rarity: rock.rarity, flash: 0 };
    this.rockState = 'enter';
    this.rockT = 0;
    this.squash.s = 0;
    this.squash.v = 0;
    this.chipColor = new THREE.Color(palette[0]);
    this.chipColor2 = new THREE.Color(palette[1]);
  }

  _disposeRock() {
    if (!this.rockGroup) return;
    this.scene.remove(this.rockGroup);
    this.rockGroup.traverse((o) => {
      if (o.geometry && o.geometry !== this.rockInfo.coneGeo) o.geometry.dispose();
    });
    this.rockInfo.coneGeo.dispose();
    this.rockInfo.mats.forEach((m) => m.dispose());
    this.rockGroup.traverse((o) => {
      if (o.isMesh && o.material && o.material.isMeshBasicMaterial) o.material.dispose();
    });
    this.rockGroup = null;
    this.rockInfo = null;
  }

  canHit() {
    return this.rockState === 'idle';
  }

  // called after damage. frac = damage taken so far (0..1)
  hitFx(kind, frac, crit) {
    if (!this.rockGroup) return;
    const info = this.rockInfo;
    const at = kind === 'robot'
      ? new THREE.Vector3(ROBOT_HIT.x + 0.05, ROBOT_HIT.y - 0.02, 0.1)
      : HAMMER_HIT.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.12, 0, (Math.random() - 0.5) * 0.12));
    if (kind === 'robot') {
      this.robotKick = 1;
    } else {
      this.hammerT = 0.55;
    }
    const power = kind === 'robot' ? 0.6 : crit ? 2.2 : 1;
    this.squash.v -= (kind === 'robot' ? 2.2 : 4.2) * (crit ? 1.6 : 1);
    this.wobble = Math.min(1, this.wobble + (crit ? 0.6 : 0.3));
    info.flash = crit ? 0.5 : 0.22;
    const n = this.lowFx ? 3 : kind === 'robot' ? 4 : crit ? 14 : 7;
    this._chips(at, n, power);
    if (crit) {
      this.shake = Math.max(this.shake, 0.12);
      this._sparks(at, 6, 0xfff3b0, 0.35);
    }
    // damage visuals
    info.seam.material.opacity = Math.min(0.95, frac * 1.1);
    const show = frac > 0.75 ? 3 : frac > 0.5 ? 2 : frac > 0.25 ? 1 : 0;
    info.cracks.forEach((c, i) => { c.visible = i < show; });
  }

  _chips(at, n, power) {
    for (let k = 0; k < n; k++) {
      const c = this.chips[this.chipIdx];
      const i = this.chipIdx;
      this.chipIdx = (this.chipIdx + 1) % this.chipMax;
      c.life = 0.9 + Math.random() * 0.5;
      c.p.copy(at);
      c.v.set((Math.random() - 0.3) * 3.2, 1.6 + Math.random() * 2.8, (Math.random() - 0.2) * 2.6).multiplyScalar(0.8 + power * 0.25);
      c.w.set(Math.random() * 10, Math.random() * 10, Math.random() * 10);
      c.s = 0.035 + Math.random() * 0.05 * (0.8 + power * 0.3);
      this.chipMesh.setColorAt(i, Math.random() < 0.6 ? this.chipColor : this.chipColor2);
    }
    if (this.chipMesh.instanceColor) this.chipMesh.instanceColor.needsUpdate = true;
  }

  _sparks(at, n, color, size = 0.25, spread = 1) {
    for (let k = 0; k < n; k++) {
      const sp = this.sparks[this.sparkIdx];
      this.sparkIdx = (this.sparkIdx + 1) % this.sparks.length;
      sp.life = sp.max = 0.5 + Math.random() * 0.6;
      sp.s.visible = true;
      sp.s.position.copy(at);
      sp.v.set((Math.random() - 0.5) * 3 * spread, (Math.random() * 2.2 + 0.4) * spread, (Math.random() - 0.5) * 2 * spread);
      sp.size = size * (0.6 + Math.random() * 0.8);
      sp.s.material.color.set(color);
    }
  }

  // start the crack open animation
  crack(res) {
    if (!this.rockGroup) return;
    this.rockState = 'open';
    this.rockT = 0;
    this.hold = [0.25, 0.3, 0.55, 0.85, 1.1, 1.35, 1.6, 2.0][res.rarity] + (res.isNew ? 0.4 : 0);
    this.crackRes = res;
    const info = this.rockInfo;
    info.cracks.forEach((c) => { c.visible = false; });
    info.seam.visible = false;
    const rar = RARITIES[res.rarity];
    const col = new THREE.Color(rar.color);
    // gem
    if (res.rarity === 7) {
      if (!this.gemGeo.attributes.color) rainbowColors(this.gemGeo);
      this.gemMat.vertexColors = true;
      this.gemMat.color.set(0xffffff);
      this.gemMat.emissive.set(0x442244);
    } else {
      this.gemMat.vertexColors = false;
      this.gemMat.color.copy(col);
      this.gemMat.emissive.copy(col).multiplyScalar(0.25);
    }
    this.gemMat.needsUpdate = true;
    this.gem.visible = true;
    this.gem.scale.setScalar(0.01);
    this.gem.position.set(0, ROCK_Y, 0.1);
    this.gemSize = 0.5 + res.rarity * 0.055 + (res.gold ? 0.08 : 0);
    this.gemGlow.visible = true;
    this.gemGlow.material.color.set(rar.glow);
    this.rays.visible = res.rarity >= 2 || res.gold;
    this.rays.material.color.set(res.gold ? 0xffd34d : rar.glow);
    this.gemLight.color.set(rar.glow);
    this._chips(new THREE.Vector3(0, ROCK_Y + 0.4, 0.3), this.lowFx ? 8 : 22, 2.4);
    this._sparks(new THREE.Vector3(0, ROCK_Y + 0.3, 0.4), 10 + res.rarity * 3, rar.glow, 0.3);
    this.shake = Math.max(this.shake, 0.06 + res.rarity * 0.025);
    this.squash.v = 0;
    this.squash.s = 0;
  }

  skipHold() {
    if (this.rockState === 'open' && this.rockT > 0.45) {
      this.rockT = Math.max(this.rockT, 0.5 + this.hold);
    }
  }

  // screen point (0..1) -> world point at a given distance in front of the camera
  _screenToWorld(nx, ny, dist, out) {
    out.set(nx * 2 - 1, -(ny * 2 - 1), 0.5).unproject(this.camera);
    out.sub(this.camera.position).normalize().multiplyScalar(dist).add(this.camera.position);
    return out;
  }

  toScreen(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.viewW, y: (-p.y * 0.5 + 0.5) * this.viewH };
  }

  rockTopScreen() {
    const y = this.rockGroup ? this.rockGroup.position.y : ROCK_Y;
    const x = this.rockGroup ? this.rockGroup.position.x : 0;
    return this.toScreen(new THREE.Vector3(x, y + 1.25, 0));
  }

  gemScreen() {
    return this.toScreen(this.gem.position);
  }

  resize(w, h, topPad = 0, bottomPad = 0) {
    this.viewW = w;
    this.viewH = h;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // keep ~2.9 units of half-width visible (rock + hammer + robot)
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const needW = 2.95 / (half * aspect);
    const needH = 2.25 / half;
    const dist = Math.max(6.4, needW, needH * 0.92);
    this.camBase.set(0, 2.45 * (dist / 6.4) * 0.92, dist);
    // shift the picture so the rock sits in the free area between HUD bars
    const free = (topPad + (h - bottomPad)) / 2;
    const dy = Math.round(h / 2 - free);
    if (dy !== 0) this.camera.setViewOffset(w, h, 0, dy, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  // ---------- per frame ----------
  update(dt, robotPhase) {
    this.time += dt;
    const t = this.time;

    // camera
    this.camera.position.copy(this.camBase);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 0.6);
    }
    this.camera.lookAt(this.camLook);

    // rock
    if (this.rockGroup) this._updateRock(dt);

    // hammer
    this.hammerT = Math.min(1, this.hammerT + dt * 4.5);
    const ht = this.hammerT;
    let ang;
    if (ht < 0.62) ang = 1.25;
    else ang = 1.25 - easeOut((ht - 0.62) / 0.38) * 1.05;
    if (ht < 0.55) ang = 0.2 + ((ht) / 0.55) * 1.05;
    const pivot = new THREE.Vector3(HAMMER_HIT.x + 1.32, HAMMER_HIT.y - 0.15, HAMMER_HIT.z);
    const bob = Math.sin(t * 2.2) * 0.04 * (1 - Math.min(1, ang / 1.25));
    this.hammer.position.set(pivot.x, pivot.y + bob, pivot.z);
    this.hammer.rotation.set(0, 0, ang);
    this.hammer.visible = this.rockState !== 'none';
    this.hammerGlow.material.opacity = (this.hammerGlowBase || 0) * (0.7 + 0.3 * Math.sin(t * 4));

    // robot
    if (this.robot.visible) {
      const p = robotPhase;
      let k;
      if (p < 0.12) k = 1 - p / 0.12;
      else if (p < 0.85) k = easeInOut((p - 0.12) / 0.73);
      else k = 1 - easeOut((p - 0.85) / 0.15) * 0.15;
      if (p >= 0.85) k = 1 - easeOut((p - 0.85) / 0.15);
      const T = new THREE.Vector2().lerpVectors(ROBOT_HIT, ROBOT_UP, k);
      this._poseRobot(T);
    }

    // chips
    const m = this._m4;
    for (let i = 0; i < this.chipMax; i++) {
      const c = this.chips[i];
      if (c.life > 0) {
        c.life -= dt;
        c.v.y -= 9.8 * dt;
        c.p.addScaledVector(c.v, dt);
        const floor = Math.hypot(c.p.x, c.p.z) < 2.25 ? 0.02 : -0.6;
        if (c.p.y < floor) {
          c.p.y = floor;
          c.v.y *= -0.3;
          c.v.x *= 0.6;
          c.v.z *= 0.6;
          c.w.multiplyScalar(0.6);
        }
        c.r.x += c.w.x * dt;
        c.r.y += c.w.y * dt;
        c.r.z += c.w.z * dt;
        const s = c.s * Math.min(1, c.life * 3);
        this._q.setFromEuler(c.r);
        this._s.setScalar(Math.max(0.0001, s));
        m.compose(c.p, this._q, this._s);
      } else {
        this._s.setScalar(0);
        m.compose(c.p, this._q, this._s);
      }
      this.chipMesh.setMatrixAt(i, m);
    }
    this.chipMesh.instanceMatrix.needsUpdate = true;

    // sparks
    for (const sp of this.sparks) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      sp.v.y -= 1.5 * dt;
      sp.s.position.addScaledVector(sp.v, dt);
      const k = sp.life / sp.max;
      sp.s.material.opacity = Math.min(1, k * 2);
      sp.s.scale.setScalar(sp.size * (0.5 + k));
      if (sp.life <= 0) sp.s.visible = false;
    }

    // ambient particles
    if (this.ambient) {
      const pos = this.ambient.geometry.attributes.position;
      const kind = this.ambient.userData.kind;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (kind === 'frost') { y -= dt * 0.6; x += Math.sin(t + i) * dt * 0.2; }
        else if (kind === 'lava') { y += dt * (0.5 + (i % 5) * 0.12); x += Math.sin(t * 2 + i) * dt * 0.15; }
        else if (kind === 'canyon') { x += dt * 0.5; y += Math.sin(t + i) * dt * 0.05; }
        else if (kind === 'river') { y += dt * 0.15; x += Math.sin(t * 0.7 + i) * dt * 0.12; }
        if (y > 8.5) y = -0.4;
        if (y < -0.5) y = 8.4;
        if (x > 11) x = -11;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      if (kind === 'star') this.ambient.material.opacity = 0.75 + Math.sin(t * 3) * 0.25;
    }

    this.renderer.render(this.scene, this.camera);
  }

  _updateRock(dt) {
    const g = this.rockGroup;
    const info = this.rockInfo;
    this.rockT += dt;
    const T = this.rockT;

    // squash spring
    const sq = this.squash;
    const acc = -320 * sq.s - 16 * sq.v;
    sq.v += acc * dt;
    sq.s += sq.v * dt;
    const s = Math.max(-0.25, Math.min(0.25, sq.s * 0.06));
    this.wobble = Math.max(0, this.wobble - dt * 2.5);

    if (info.flash > 0) {
      info.flash = Math.max(0, info.flash - dt * 2.2);
      info.shellMat.emissive.setRGB(info.flash, info.flash * 0.95, info.flash * 0.85);
    }

    if (this.rockState === 'enter') {
      const k = clamp01(T / 0.55);
      const e = easeBack(k);
      g.position.x = 5.5 * (1 - e);
      g.rotation.z = (1 - e) * 4.2;
      g.position.y = ROCK_Y;
      this.shadowMesh.position.x = g.position.x;
      if (k >= 1) {
        this.rockState = 'idle';
        g.rotation.z = 0;
        this.rockT = 0;
      }
    } else if (this.rockState === 'idle') {
      g.position.x = 0;
      g.position.y = ROCK_Y + Math.sin(this.time * 2) * 0.008;
      g.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
      g.rotation.z = Math.sin(this.time * 40) * 0.03 * this.wobble;
      g.rotation.y = Math.sin(this.time * 0.6) * 0.12;
      if (info.rock.lucky && Math.random() < dt * 6) {
        this._sparks(new THREE.Vector3((Math.random() - 0.5) * 1.6, ROCK_Y + Math.random() * 1.1, 0.6), 1, 0xffd6ff, 0.22, 0.25);
      }
      if (info.rock.gold && Math.random() < dt * 5) {
        this._sparks(new THREE.Vector3((Math.random() - 0.5) * 1.6, ROCK_Y + Math.random() * 1.1, 0.6), 1, 0xfff0a0, 0.22, 0.25);
      }
    } else if (this.rockState === 'open') {
      g.scale.set(1, 1, 1);
      g.rotation.z = 0;
      g.rotation.y += (0 - g.rotation.y) * Math.min(1, dt * 10);
      const k = easeBack(clamp01(T / 0.42));
      const [L, Rh] = info.halves;
      L.position.set(-0.78 * k, -0.02 * k, 0.12 * k);
      L.rotation.set(0.18 * k, -0.95 * k, -0.08 * k);
      Rh.position.set(0.78 * k, -0.02 * k, 0.12 * k);
      Rh.rotation.set(0.18 * k, 0.95 * k, 0.08 * k);
      // gem rises
      const gk = easeBack(clamp01((T - 0.08) / 0.5));
      const size = this.gemSize * gk;
      this.gem.scale.setScalar(Math.max(0.01, size));
      this.gem.position.set(0, ROCK_Y + 0.1 + gk * 0.8, 0.7 * gk);
      this.gem.rotation.y += dt * 2.6;
      this.gem.rotation.z = Math.sin(this.time * 2) * 0.12;
      this.gemGlow.position.copy(this.gem.position);
      this.gemGlow.scale.setScalar((1.5 + this.crackRes.rarity * 0.35) * gk * (1 + Math.sin(this.time * 5) * 0.05));
      this.gemGlow.material.opacity = 0.75 * gk;
      if (this.rays.visible) {
        this.rays.position.copy(this.gem.position).add(new THREE.Vector3(0, 0, -0.3));
        this.rays.quaternion.copy(this.camera.quaternion);
        this.rays.rotateZ(this.time * 0.6);
        this.rays.scale.setScalar((2.6 + this.crackRes.rarity * 0.45) * gk);
        this.rays.material.opacity = 0.55 * gk;
      }
      this.gemLight.position.copy(this.gem.position);
      this.gemLight.intensity = (2 + this.crackRes.rarity * 1.2) * gk;
      if (Math.random() < dt * (4 + this.crackRes.rarity * 2)) {
        const p = this.gem.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 0.2));
        this._sparks(p, 1, RARITIES[this.crackRes.rarity].glow, 0.25, 0.3);
      }
      if (T > 0.5 + this.hold) {
        this.rockState = 'fly';
        this.rockT = 0;
        this.flyFrom = this.gem.position.clone();
        this.flyTo = this._screenToWorld(this.coinTarget.x, this.coinTarget.y, 4.2, new THREE.Vector3());
      }
    } else if (this.rockState === 'fly') {
      const k = clamp01(T / 0.42);
      const e = easeInOut(k);
      this.gem.position.lerpVectors(this.flyFrom, this.flyTo, e);
      this.gem.position.y += Math.sin(k * Math.PI) * 0.5;
      this.gem.scale.setScalar(Math.max(0.01, this.gemSize * (1 - e * 0.75)));
      this.gem.rotation.y += dt * 8;
      this.gemGlow.position.copy(this.gem.position);
      this.gemGlow.material.opacity = 0.75 * (1 - e);
      this.rays.material.opacity = 0.55 * (1 - Math.min(1, k * 3));
      this.gemLight.intensity *= 0.9;
      // halves sink
      const hk = easeOut(k);
      for (const h of info.halves) {
        h.scale.setScalar(1 - hk * 0.95);
        h.position.y = -0.02 - hk * 0.4;
      }
      this.shadowMesh.scale.setScalar(1 - hk * 0.8);
      if (k >= 1) {
        this.gem.visible = false;
        this.gemGlow.visible = false;
        this.rays.visible = false;
        this.gemLight.intensity = 0;
        this._disposeRock();
        this.shadowMesh.scale.setScalar(1);
        this.shadowMesh.position.x = 0;
        this.rockState = 'empty';
        if (this.onCoinArrive) this.onCoinArrive(this.crackRes);
        if (this.onEmpty) this.onEmpty();
      }
    }
  }
}
