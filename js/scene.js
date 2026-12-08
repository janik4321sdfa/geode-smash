// Geode Smash Tycoon - 3D stage (three.js). Vibrant stylized visuals, bloom, outlines & game juice.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RARITIES } from './data.js';

const TAU = Math.PI * 2;
const ROCK_Y = 0.62;
const INK_COLOR = 0x2b1a4a;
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
    gr.addColorStop(0.24, 'rgba(255,255,255,0.72)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.2)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
  const rays = canvasTex(256, (g, s) => {
    g.translate(s / 2, s / 2);
    const n = 16;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate((i / n) * TAU);
      const gr = g.createLinearGradient(0, 0, s / 2, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.4)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(s / 2, -s * 0.048);
      g.lineTo(s / 2, s * 0.048);
      g.closePath();
      g.fill();
      g.restore();
    }
  });
  const star = canvasTex(64, (g, s) => {
    const c = s / 2;
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.2, 'rgba(255,255,255,0.85)');
    gr.addColorStop(0.48, 'rgba(255,255,255,0.16)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,255,255,1)';
    g.beginPath();
    g.moveTo(c, 2); g.lineTo(c + 4, c - 4); g.lineTo(s - 2, c); g.lineTo(c + 4, c + 4);
    g.lineTo(c, s - 2); g.lineTo(c - 4, c + 4); g.lineTo(2, c); g.lineTo(c - 4, c - 4);
    g.closePath();
    g.fill();
  });
  const shadow = canvasTex(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(30,14,56,0.58)');
    gr.addColorStop(0.58, 'rgba(30,14,56,0.24)');
    gr.addColorStop(1, 'rgba(30,14,56,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
  const trail = canvasTex(128, (g, s) => {
    const gr = g.createLinearGradient(0, 0, s, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    gr.addColorStop(0.88, 'rgba(255,255,255,0.95)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
  const ring = canvasTex(128, (g, s) => {
    const c = s / 2;
    const gr = g.createRadialGradient(c, c, c * 0.56, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    gr.addColorStop(0.65, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
  return { glow, rays, star, shadow, trail, ring };
}

function gradientTex(top, mid, bottom) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top);
  if (bottom) {
    gr.addColorStop(0.52, mid);
    gr.addColorStop(1, bottom);
  } else {
    gr.addColorStop(1, mid);
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function std(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: o.r ?? 0.78,
    metalness: o.m ?? 0,
    flatShading: o.flat ?? true,
    emissive: o.e ?? 0x000000,
    emissiveIntensity: o.ei ?? 1,
    transparent: !!o.t,
    opacity: o.o ?? 1,
    envMapIntensity: o.env ?? 0.75,
    vertexColors: !!o.vc,
  });
}

function makeFresnelMat(color = 0xffffff, intensity = 1.35) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
      uPower: { value: 2.3 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
        float f = pow(1.0 - ndotv, uPower) * uIntensity;
        gl_FragColor = vec4(uColor * (0.8 + f * 0.9), clamp(f, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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
  const geo = new THREE.SphereGeometry(1, 28, 20, sign > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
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
  const N = 52;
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
    new THREE.Vector2(0.0, -0.66),
    new THREE.Vector2(0.55, -0.02),
    new THREE.Vector2(0.55, 0.08),
    new THREE.Vector2(0.35, 0.34),
    new THREE.Vector2(0.0, 0.34),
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
    c.setHSL((i / n + Math.random() * 0.12) % 1, 0.95, 0.6);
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
  const d = new THREE.Vector3(r() - 0.5, 0.28 + r() * 0.72, 0.38 + r() * 0.62).normalize();
  const pts = [];
  const p = new THREE.Vector3();
  const step = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.16);
  for (let i = 0; i < len; i++) {
    shapePoint(d, R, p);
    pts.push(p.clone().multiplyScalar(1.016));
    step.add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.12)).setLength(0.16);
    d.add(step).normalize();
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, len * 4, 0.028, 5, false);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
  mat.color.multiplyScalar(1.65); // blooms brightly!
  return new THREE.Mesh(g, mat);
}

function seamTube(R, color) {
  const pts = [];
  const d = new THREE.Vector3();
  const o = new THREE.Vector3();
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * TAU;
    d.set(0, Math.cos(a), Math.sin(a));
    shapePoint(d, R, o);
    pts.push(o.clone().multiplyScalar(1.015));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const g = new THREE.TubeGeometry(curve, 96, 0.03, 5, true);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
  mat.color.multiplyScalar(1.8);
  return new THREE.Mesh(g, mat);
}

function buildCrown() {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd23f,
    roughness: 0.18,
    metalness: 0.85,
    emissive: 0xff9d00,
    emissiveIntensity: 0.45,
    flatShading: true,
    envMapIntensity: 1.6,
  });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.22, 8), goldMat);
  g.add(band);
  const gemMat = new THREE.MeshBasicMaterial({ color: 0xff3b7a });
  gemMat.color.multiplyScalar(1.5);
  const spikeGeo = new THREE.ConeGeometry(0.11, 0.28, 4);
  const orbGeo = new THREE.SphereGeometry(0.055, 6, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sp = new THREE.Mesh(spikeGeo, goldMat);
    sp.position.set(Math.cos(a) * 0.34, 0.22, Math.sin(a) * 0.34);
    g.add(sp);
    const orb = new THREE.Mesh(orbGeo, gemMat);
    orb.position.set(Math.cos(a) * 0.34, 0.37, Math.sin(a) * 0.34);
    g.add(orb);
  }
  return g;
}

// ---------- the stage ----------
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.maxDpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 130);
    this.camBase = new THREE.Vector3(0, 2.45, 6.4);
    this.camLook = new THREE.Vector3(0, 0.95, 0);
    this.camZoom = 0;
    this.camZoomTarget = 0;
    this.shake = 0;
    this.hitStop = 0;
    this.tex = makeTextures();

    // shared cartoon outline material
    this.outlineMat = new THREE.MeshBasicMaterial({ color: INK_COLOR, side: THREE.BackSide });
    this.outlines = [];
    this.outlinesOn = true;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3-point vibrant lighting + dynamic gem & fever lights
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x6b5a8e, 1.15);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff6e5, 2.2);
    this.sun.position.set(3.2, 6.5, 4.5);
    this.scene.add(this.sun);

    this.rim = new THREE.DirectionalLight(0x8ae8ff, 1.35);
    this.rim.position.set(-4.2, 4.0, -4.5);
    this.scene.add(this.rim);

    this.gemLight = new THREE.PointLight(0xffffff, 0, 8, 1.4);
    this.gemLight.position.set(0, 1.6, 0.9);
    this.scene.add(this.gemLight);

    this.feverLight = new THREE.PointLight(0xffb830, 0, 9, 1.3);
    this.feverLight.position.set(0, 2.6, 1.4);
    this.scene.add(this.feverLight);

    // Post-processing: EffectComposer + UnrealBloomPass (HDR threshold > 1.0 keeps bright skies crisp!)
    this.useBloom = false;
    this.composer = null;
    this.bloomPass = null;
    this.bloomBase = 0.55;
    this.bloomBoost = 0;
    // UnrealBloomPass disabled: measured it washes every world out (Frost sat 28.7 -> 12.2, r6 reveal 28 -> 11).
    // Glow comes from additive gemGlow/rays/sparks + Fresnel shader instead (also ~saves a full-screen pass).
    const ENABLE_BLOOM = false;
    if (ENABLE_BLOOM) try {
      const composer = new EffectComposer(this.renderer);
      composer.setPixelRatio(this.maxDpr);
      const renderPass = new RenderPass(this.scene, this.camera);
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), this.bloomBase, 0.5, 2.2); // HDR threshold: only emissive gems/sparks glow (1.04 washed the whole scene out, sat 31 vs 59)
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
      this.composer = composer;
      this.bloomPass = bloomPass;
      this.useBloom = true;
    } catch (_) {
      this.useBloom = false;
    }

    this.decor = new THREE.Group();
    this.scene.add(this.decor);
    this.animDecor = [];
    this.ambient = null;

    // table + reactive aura ring
    this.table = new THREE.Group();
    this.scene.add(this.table);
    this._buildAuraRing();

    // blob shadow under rock
    this.shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 2.1),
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
    this.rockBaseScale = 1;
    this.squash = { s: 0, v: 0 };
    this.wobble = 0;
    this.damageFrac = 0;
    this.hammerT = 1;
    this.hammerTier = 0;
    this.robotPhase = 0;
    this.robotLevel = 0;
    this.time = 0;
    this.onCoinArrive = null;
    this.onEmpty = null;
    this.coinTarget = { x: 0.14, y: 0.06 };
    this.viewW = 1;
    this.viewH = 1;

    // Game-feel & retention states
    this.combo = 0;
    this.feverOn = false;
    this.feverFrac = 0;
    this.bossOn = false;

    // Auto-quality monitor (downgrades gracefully below 40 FPS on weak devices)
    this.quality = 2; // 2 = full bloom+outlines, 1 = dpr 1 + lowFx, 0 = no bloom + no outlines
    this._lowFx = false;
    this._fpsAccumDt = 0;
    this._fpsFrames = 0;
    this._fpsRenderMs = 0;
    this._lowFpsStreak = 0;
  }

  get lowFx() {
    return this._lowFx;
  }

  set lowFx(v) {
    this._lowFx = !!v;
    if (this._lowFx) {
      this.renderer.setPixelRatio(1);
      if (this.composer) this.composer.setPixelRatio(1);
      this.useBloom = false;
      this.outlinesOn = false;
      for (const o of this.outlines) o.visible = false;
      if (this.rockInfo && this.rockInfo.rockOutlines) {
        for (const o of this.rockInfo.rockOutlines) o.visible = false;
      }
      this.quality = Math.min(this.quality, 0);
    }
  }

  _addOutline(parent, mesh, scale = 1.06) {
    const out = new THREE.Mesh(mesh.geometry, this.outlineMat);
    out.position.copy(mesh.position);
    out.rotation.copy(mesh.rotation);
    out.scale.copy(mesh.scale).multiplyScalar(scale);
    out.visible = this.outlinesOn;
    parent.add(out);
    this.outlines.push(out);
    return out;
  }

  _buildAuraRing() {
    this.auraMat = new THREE.MeshBasicMaterial({
      map: this.tex.ring,
      color: 0xffd23f,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.auraRing = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 5.1), this.auraMat);
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.02;
    this.auraRing.visible = false;
    this.scene.add(this.auraRing);
  }

  // ---------- setup ----------
  _buildHammer() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 1.38, 8), std(0xb36f34, { r: 0.65 }));
    handle.position.y = 0.66;
    g.add(handle);
    this._addOutline(g, handle, 1.14);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 8), std(0xff4757, { r: 0.5 }));
    grip.position.y = 0.2;
    g.add(grip);

    this.hammerHeadMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      roughness: 0.26,
      metalness: 0.65,
      flatShading: true,
      envMapIntensity: 1.3,
    });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.36, 0.36), this.hammerHeadMat);
    head.position.y = 1.32;
    g.add(head);
    this._addOutline(g, head, 1.07);

    this.hammerTrimMat = std(0xffc93c, { r: 0.3, m: 0.7, env: 1.3 });
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.4), this.hammerTrimMat);
    collar.position.set(0, 1.32, 0);
    g.add(collar);

    const face = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.4, 0.4), std(0x5b6472, { r: 0.25, m: 0.8, env: 1.2 }));
    face.position.set(-0.33, 1.32, 0);
    g.add(face);

    this.hammerGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.tex.glow, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.hammerGlow.position.set(-0.1, 1.32, 0);
    this.hammerGlow.scale.setScalar(1.5);
    g.add(this.hammerGlow);

    // Swing arc trail attached in scene space near pivot
    this.swingTrailMat = new THREE.MeshBasicMaterial({
      map: this.tex.trail,
      color: 0xfff0a0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const trailGeo = new THREE.RingGeometry(0.95, 1.62, 18, 1, Math.PI * 0.45, Math.PI * 0.62);
    this.swingTrail = new THREE.Mesh(trailGeo, this.swingTrailMat);
    this.swingTrail.visible = false;
    this.swingTrailLife = 0;
    this.scene.add(this.swingTrail);

    this.hammer = g;
    this.scene.add(g);
  }

  setHammerTier(tier) {
    this.hammerTier = tier;
    const tiers = [
      { c: 0xa2adb8, trim: 0xffe066, m: 0.65, glow: 0.05 },
      { c: 0x55b8ff, trim: 0xdff6ff, m: 0.75, glow: 0.22 },
      { c: 0xffc83d, trim: 0xfff5b8, m: 0.9,  glow: 0.45 },
      { c: 0x3ef0ff, trim: 0xffffff, m: 0.45, glow: 0.65 },
      { c: 0xff3b7a, trim: 0xffd23f, m: 0.55, glow: 0.85 },
      { c: 0xc95cff, trim: 0x6cf6ff, m: 0.6,  glow: 1.05 },
    ];
    const t = tiers[Math.min(tier, tiers.length - 1)];
    this.hammerHeadMat.color.setHex(t.c);
    this.hammerHeadMat.metalness = t.m;
    this.hammerHeadMat.emissive.setHex(t.c);
    this.hammerHeadMat.emissiveIntensity = t.glow * 0.75;
    this.hammerTrimMat.color.setHex(t.trim);
    this.hammerTrimMat.emissive.setHex(t.trim);
    this.hammerTrimMat.emissiveIntensity = t.glow * 0.35;
    this.hammerGlow.material.color.setHex(t.c);
    this.hammerGlowBase = Math.min(0.8, t.glow * 0.7);
    this.hammerColorHex = t.c;
  }

  _buildRobot() {
    const g = new THREE.Group();
    this.robotMat = std(0x6bb8ff, { r: 0.32, m: 0.65, env: 1.2 });
    this.robotAccent = std(0xffc83d, { r: 0.4, m: 0.3, e: 0xff8800, ei: 0.18 });
    const dark = std(0x2e3545, { r: 0.45, m: 0.65 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.44, 0.32, 10), dark);
    base.position.set(ROBOT_BASE.x, 0.16, ROBOT_Z);
    g.add(base);
    this._addOutline(g, base, 1.08);
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 10), this.robotAccent);
    baseRing.position.set(ROBOT_BASE.x, 0.27, ROBOT_Z);
    g.add(baseRing);

    this.rSeg1 = new THREE.Mesh(new THREE.BoxGeometry(L1, 0.22, 0.24), this.robotMat);
    this.rSeg2 = new THREE.Mesh(new THREE.BoxGeometry(L2, 0.19, 0.21), this.robotMat);
    this.rJ0 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), this.robotAccent);
    this.rJ1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), this.robotAccent);
    this.rHead = new THREE.Group();
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.32, 10), dark);
    piston.position.y = 0.13;
    this.rHead.add(piston);
    this._addOutline(this.rHead, piston, 1.09);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 10), this.robotAccent);
    band.position.y = 0.21;
    this.rHead.add(band);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x6cf6ff });
    eyeMat.color.multiplyScalar(1.6);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeMat);
    eye.position.set(0.14, 0.15, 0.2);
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
    const tiers = [0x6bb8ff, 0x3ef095, 0xffc83d, 0xc95cff, 0xff477e];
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
    // 1. Stone/crystal chips (InstancedMesh)
    this.chipMax = 180;
    const chipGeo = new THREE.DodecahedronGeometry(1, 0);
    this.chipMesh = new THREE.InstancedMesh(chipGeo, std(0xffffff, { r: 0.7 }), this.chipMax);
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

    // 2. 3D Gold Coin Shower (InstancedMesh flying in arcs to HUD coin pill)
    this.coinMax = 44;
    const coinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.045, 10);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xffd633,
      roughness: 0.16,
      metalness: 0.88,
      emissive: 0xffa800,
      emissiveIntensity: 0.65,
      envMapIntensity: 1.7,
    });
    this.coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, this.coinMax);
    this.coinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coinMesh.frustumCulled = false;
    this.coins = [];
    for (let i = 0; i < this.coinMax; i++) {
      this.coins.push({
        active: false,
        t: 0,
        dur: 0.7,
        burstDur: 0.24,
        p0: new THREE.Vector3(),
        pMid: new THREE.Vector3(),
        pEnd: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        spin: 12,
        scale: 1,
      });
      this._s.setScalar(0);
      this._m4.compose(new THREE.Vector3(0, -20, 0), this._q, this._s);
      this.coinMesh.setMatrixAt(i, this._m4);
    }
    this.coinIdx = 0;
    this.scene.add(this.coinMesh);

    // 3. Shockwave rings pool
    this.waves = [];
    const waveGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        waveGeo,
        new THREE.MeshBasicMaterial({
          map: this.tex.ring,
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.scene.add(m);
      this.waves.push({ m, t: 0, dur: 0.4, maxScale: 3.5 });
    }
    this.waveIdx = 0;

    // 4. Dual-layer sparkles (star bursts + soft glowing motes)
    this.sparks = [];
    for (let i = 0; i < 96; i++) {
      const isStar = i < 64;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: isStar ? this.tex.star : this.tex.glow,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      s.visible = false;
      this.scene.add(s);
      this.sparks.push({ s, life: 0, max: 1, v: new THREE.Vector3(), size: 0.2, grav: 1.5 });
    }
    this.sparkIdx = 0;

    // 5. Gem + Fresnel rim overlay + glow + dual counter-rotating god-rays
    this.gemGeo = gemGeometry();
    this.gemMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      iridescence: 0.35,
      iridescenceIOR: 1.5,
      flatShading: true,
      envMapIntensity: 2.0,
    });
    this.gem = new THREE.Mesh(this.gemGeo, this.gemMat);
    this.gem.visible = false;

    // Fresnel glow shell child on the gem
    this.gemFresnelMat = makeFresnelMat(0xffffff, 1.5);
    this.gemFresnel = new THREE.Mesh(this.gemGeo, this.gemFresnelMat);
    this.gemFresnel.scale.setScalar(1.035);
    this.gem.add(this.gemFresnel);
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

    this.rays2 = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.tex.rays, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.rays2.visible = false;
    this.scene.add(this.rays2);
  }

  // ---------- public retention & juice API ----------
  setCombo(n) {
    this.combo = Math.max(0, Math.floor(n || 0));
  }

  setFever(on, frac = 1) {
    const next = !!on;
    if (next && !this.feverOn) {
      // Fever activation pop!
      this._spawnShockwave(0xffd23f, 5.2, 0.06, 0.55);
      this._sparks(new THREE.Vector3(0, ROCK_Y + 0.5, 0.3), this.lowFx ? 12 : 28, 0xffd23f, 0.42, 1.6);
      this.shake = Math.max(this.shake, 0.14);
      this.bloomBoost = Math.max(this.bloomBoost, 0.35);
    }
    this.feverOn = next;
    this.feverFrac = clamp01(frac);
  }

  setBoss(on) {
    this.bossOn = !!on;
    if (this.bossOn) {
      this._spawnShockwave(0xff3b5f, 4.8, 0.05, 0.55);
      this.shake = Math.max(this.shake, 0.12);
    }
  }

  coinBurst(n = 12, rarity = 0) {
    const count = Math.min(this.lowFx ? 10 : 32, Math.max(4, Math.floor(n || 10)));
    const target = this._screenToWorld(this.coinTarget.x, this.coinTarget.y, 4.2, new THREE.Vector3());
    const origin = new THREE.Vector3(0, ROCK_Y + 0.35, 0.2);

    for (let i = 0; i < count; i++) {
      const c = this.coins[this.coinIdx];
      this.coinIdx = (this.coinIdx + 1) % this.coinMax;
      c.active = true;
      c.t = -i * 0.022; // staggered fountain launch
      c.burstDur = 0.22 + Math.random() * 0.12;
      c.dur = 0.58 + Math.random() * 0.28;
      c.p0.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.45, Math.random() * 0.25, (Math.random() - 0.5) * 0.3));
      const spread = 1.5 + Math.min(1.2, rarity * 0.18);
      c.pMid.set(
        origin.x + (Math.random() - 0.5) * 2.4 * spread,
        origin.y + 1.1 + Math.random() * 1.4,
        origin.z + (Math.random() - 0.3) * 1.1
      );
      c.pEnd.copy(target);
      c.rot.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU);
      c.spin = 10 + Math.random() * 10;
      c.scale = 0.85 + Math.random() * 0.4 + Math.min(0.3, rarity * 0.05);
    }
  }

  celebrate(rarity = 4) {
    const rar = RARITIES[Math.min(RARITIES.length - 1, Math.max(0, rarity || 0))];
    const col = rar.css === 'rainbow' ? 0xff7bf0 : rar.glow;
    const center = this.gem.visible ? this.gem.position.clone() : new THREE.Vector3(0, ROCK_Y + 0.7, 0.3);
    const n = this.lowFx ? 12 : 24 + Math.min(20, rarity * 3);
    this._sparks(center, n, col, 0.45, 1.85);
    this._sparks(center, Math.floor(n * 0.5), 0xfff078, 0.35, 1.5);
    this._spawnShockwave(col, 4.4 + rarity * 0.35, 0.08, 0.55);
    this.bloomBoost = Math.max(this.bloomBoost, 0.35 + rarity * 0.04);
    this.shake = Math.max(this.shake, 0.1 + rarity * 0.015);
  }

  bonusBurst(screenX, screenY) {
    let nx = 0.5, ny = 0.4;
    if (typeof screenX === 'number' && typeof screenY === 'number') {
      nx = screenX > 1 ? screenX / Math.max(1, this.viewW) : screenX;
      ny = screenY > 1 ? screenY / Math.max(1, this.viewH) : screenY;
    }
    const worldPos = this._screenToWorld(nx, ny, 4.5, new THREE.Vector3());
    this._sparks(worldPos, this.lowFx ? 10 : 22, 0xffd23f, 0.4, 1.4);
    this._sparks(worldPos, this.lowFx ? 6 : 14, 0xff6bff, 0.32, 1.2);
    this.bloomBoost = Math.max(this.bloomBoost, 0.3);
    this.shake = Math.max(this.shake, 0.08);
  }

  _spawnShockwave(color, maxScale = 3.2, y = 0.05, dur = 0.38) {
    const w = this.waves[this.waveIdx];
    this.waveIdx = (this.waveIdx + 1) % this.waves.length;
    w.t = 0;
    w.dur = dur;
    w.maxScale = maxScale;
    w.m.visible = true;
    w.m.position.set(0, y, 0);
    w.m.scale.setScalar(0.35);
    w.m.material.color.set(color);
    w.m.material.color.multiplyScalar(1.45);
    w.m.material.opacity = 0.95;
  }

  // ---------- world ----------
  setWorld(w) {
    this.world = w;
    // Richer 3-stop vibrant skies
    const skyMid = new THREE.Color(w.sky[0]).lerp(new THREE.Color(w.sky[1]), 0.5).offsetHSL(0, 0.08, 0.03);
    this.scene.background = gradientTex(w.sky[0], '#' + skyMid.getHexString(), w.sky[1]);
    // Push fog further back so lava/star/canyon look punchy, never washed out
    this.scene.fog = new THREE.Fog(w.fog, 19, 52);

    const lightCfg = {
      river:  { hemi: 0xffffff, sun: 0xfff5d6, sunI: 2.3, rim: 0x70f0ff, rimI: 1.35, hemiI: 1.2 },
      canyon: { hemi: 0xfff0d0, sun: 0xffd68a, sunI: 2.4, rim: 0xff7040, rimI: 1.5,  hemiI: 1.15 },
      frost:  { hemi: 0xe6f8ff, sun: 0xe8fbff, sunI: 2.2, rim: 0x62d4ff, rimI: 1.7,  hemiI: 1.25 },
      lava:   { hemi: 0xffb38a, sun: 0xff9852, sunI: 1.9, rim: 0xff4518, rimI: 2.2,  hemiI: 0.9 },
      star:   { hemi: 0xd9c2ff, sun: 0xc2b0ff, sunI: 1.9, rim: 0x52f2ff, rimI: 2.1,  hemiI: 0.95 },
    }[w.decor] || { hemi: 0xffffff, sun: 0xfff5d6, sunI: 2.2, rim: 0x80e8ff, rimI: 1.4, hemiI: 1.15 };

    this.hemi.color.setHex(lightCfg.hemi);
    this.hemi.groundColor.set(w.tableDark);
    this.hemi.intensity = lightCfg.hemiI;
    this.sun.color.setHex(lightCfg.sun);
    this.sun.intensity = lightCfg.sunI;
    if (w.accent) this.rim.color.set(w.accent);
    else this.rim.color.setHex(lightCfg.rim);
    this.rim.intensity = lightCfg.rimI;

    // rebuild table + decor
    this.animDecor = [];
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
    const top = std(w.table, { r: 0.62, env: 0.9 });
    const side = std(w.tableDark, { r: 0.78 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.28, 2.46, 0.66, 16), [side, top, side]);
    body.position.y = -0.33;
    this.table.add(body);

    // Decorative top target rings + vibrant outer rim
    const ringMat = std(new THREE.Color(w.tableDark).lerp(new THREE.Color(w.table), 0.35), { r: 0.65 });
    for (const r of [1.58, 0.96]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 5, 44), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.005;
      this.table.add(ring);
    }

    const trimColors = {
      river: 0xffd23f, canyon: 0xff9e3d, frost: 0x70ecff, lava: 0xff6a1a, star: 0xa46bff,
    };
    const trimCol = w.accent || trimColors[w.decor] || 0xffd23f;
    const isGlowTrim = w.decor === 'lava' || w.decor === 'star' || w.decor === 'frost';
    const trimMat = isGlowTrim
      ? new THREE.MeshBasicMaterial({ color: trimCol })
      : std(trimCol, { r: 0.32, m: 0.5, env: 1.2 });
    if (isGlowTrim) trimMat.color.multiplyScalar(1.45);
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.065, 6, 48), trimMat);
    outerRim.rotation.x = -Math.PI / 2;
    outerRim.position.y = -0.02;
    this.table.add(outerRim);
    if (isGlowTrim) {
      this.animDecor.push({ kind: 'pulse', mesh: outerRim, base: 1.45, col: new THREE.Color(trimCol), speed: 2.8 });
    }

    // Vibrant ground
    const groundCol = {
      river: 0x56cc52, canyon: 0xf29f4b, frost: 0xdff5ff, lava: 0x2a181c, star: 0x23174a,
    }[w.decor] || 0x56cc52;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(65, 40), std(groundCol, { r: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.66;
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

    const spots = [];
    for (let i = 0; i < 48; i++) {
      const a = -Math.PI * 0.05 + r() * Math.PI * 1.1;
      const dist = 5 + r() * 14;
      const x = Math.cos(a) * dist * 1.38;
      const z = -Math.sin(a) * dist + 1.5;
      if (z > 1.2 && Math.abs(x) < 5) continue;
      spots.push([x, z, r()]);
    }
    const G = -0.66;

    // Fluffy clouds helper for sunny worlds
    const addClouds = (col, count = 6) => {
      const cloudMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92 });
      const puffGeo = new THREE.IcosahedronGeometry(1, 1);
      for (let i = 0; i < count; i++) {
        const cg = new THREE.Group();
        const x = -22 + i * 9 + (r() - 0.5) * 4;
        const y = 7.5 + r() * 4.5;
        const z = -22 - r() * 14;
        for (let p = 0; p < 3; p++) {
          const m = new THREE.Mesh(puffGeo, cloudMat);
          m.position.set((p - 1) * 1.15, p === 1 ? 0.35 : 0, 0);
          m.scale.set(1.25 - Math.abs(p - 1) * 0.2, 0.78 + (p === 1 ? 0.25 : 0), 0.75);
          cg.add(m);
        }
        cg.position.set(x, y, z);
        this.decor.add(cg);
        this.animDecor.push({ kind: 'cloud', mesh: cg, speed: 0.35 + r() * 0.35, span: 28 });
      }
    };

    if (w.decor === 'river') {
      const leaf = [std(0x2fd14f, { r: 0.7 }), std(0x1eb84d, { r: 0.7 }), std(0x63e85a, { r: 0.7 })];
      const trunk = std(0x8c5228);
      const rock = std(0x9ca6b8);
      const flower = [std(0xff5d8f, { e: 0xff5d8f, ei: 0.2 }), std(0xffd23f, { e: 0xffd23f, ei: 0.2 })];
      const water = new THREE.Mesh(new THREE.PlaneGeometry(96, 3.8), std(0x25b6ff, { r: 0.14, m: 0.15, env: 1.5, e: 0x0b6fb8, ei: 0.18 }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, G + 0.02, -9);
      this.decor.add(water);
      addClouds(0xffffff, 6);
      spots.forEach(([x, z, k], i) => {
        if (Math.abs(z + 9) < 2.3) return;
        if (k < 0.55) {
          const s = 0.8 + k;
          const tree = new THREE.Group();
          tree.position.set(x, G, z);
          const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.25, 6), trunk);
          tr.position.y = 0.62 * s; tr.scale.setScalar(s); tree.add(tr);
          const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.85, 7), leaf[i % 3]);
          c1.position.y = 1.9 * s; c1.scale.setScalar(s); c1.rotation.y = k * 6; tree.add(c1);
          const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.45, 7), leaf[(i + 1) % 3]);
          c2.position.y = 2.65 * s; c2.scale.setScalar(s); c2.rotation.y = k * 3; tree.add(c2);
          this.decor.add(tree);
          this.animDecor.push({ kind: 'sway', mesh: tree, phase: i * 0.9, amp: 0.035 });
        } else if (k < 0.8) {
          const bush = add(new THREE.IcosahedronGeometry(0.72, 0), leaf[i % 3], x, G + 0.42, z, 0.72 + k * 0.55, k * 5);
          if (i % 2 === 0) {
            add(new THREE.OctahedronGeometry(0.18, 0), flower[i % 2], x + 0.3, G + 0.72, z + 0.2, 1);
          }
          this.animDecor.push({ kind: 'sway', mesh: bush, phase: i * 1.1, amp: 0.04 });
        } else {
          add(new THREE.DodecahedronGeometry(0.62, 0), rock, x, G + 0.25, z, 0.6 + k * 0.6, k * 4);
        }
      });
    } else if (w.decor === 'canyon') {
      const mesa = [std(0xeb6734, { r: 0.82 }), std(0xd94e2a, { r: 0.82 }), std(0xff9242, { r: 0.82 })];
      const cactus = std(0x28c76f, { r: 0.65 });
      const bloom = std(0xff4d8d, { e: 0xff4d8d, ei: 0.35 });
      const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe478 }));
      sunOrb.material.color.multiplyScalar(1.3);
      sunOrb.position.set(16, 10.5, -42);
      this.decor.add(sunOrb);
      addClouds(0xfff1cf, 5);
      spots.forEach(([x, z, k], i) => {
        if (k < 0.4 && Math.hypot(x, z) > 9) {
          const h = 2.4 + k * 9.5;
          add(new THREE.CylinderGeometry(1.6 + k * 2, 2.3 + k * 2, h, 7), mesa[i % 3], x, G + h / 2, z, 1, k * 9);
        } else if (k < 0.72) {
          const s = 0.72 + k * 0.6;
          const cg = new THREE.Group();
          cg.position.set(x, G, z);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 1.65, 7), cactus);
          stem.position.y = 0.82 * s; stem.scale.setScalar(s); cg.add(stem);
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.65, 6), cactus);
          arm.position.set(0.28 * s, 1.05 * s, 0); arm.scale.setScalar(s); arm.rotation.z = -0.9; cg.add(arm);
          if (i % 2 === 0) {
            const fl = new THREE.Mesh(new THREE.SphereGeometry(0.13 * s, 6, 6), bloom);
            fl.position.y = 1.68 * s; cg.add(fl);
          }
          this.decor.add(cg);
          this.animDecor.push({ kind: 'sway', mesh: cg, phase: i * 0.7, amp: 0.025 });
        } else {
          add(new THREE.DodecahedronGeometry(0.62, 0), mesa[(i + 1) % 3], x, G + 0.22, z, 0.55 + k * 0.7, k * 3);
        }
      });
    } else if (w.decor === 'frost') {
      const ice = std(0x6be8ff, { r: 0.1, m: 0.15, env: 1.7, e: 0x26a8ff, ei: 0.55 });
      const pine = std(0x1f856b, { r: 0.75 });
      const snow = std(0xf4fbff, { r: 0.65 });
      spots.forEach(([x, z, k], i) => {
        if (k < 0.48) {
          const h = 1.4 + k * 4.4;
          const sp = add(new THREE.ConeGeometry(0.38 + k * 0.42, h, 5), ice, x, G + h / 2, z, 1, k * 7);
          sp.rotation.z = (k - 0.24) * 0.55;
        } else if (k < 0.85) {
          const s = 0.8 + k * 0.7;
          const tree = new THREE.Group();
          tree.position.set(x, G, z);
          const t1 = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.85, 7), pine);
          t1.position.y = 1.0 * s; t1.scale.setScalar(s); tree.add(t1);
          const t2 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 7), snow);
          t2.position.y = 1.8 * s; t2.scale.setScalar(s); tree.add(t2);
          this.decor.add(tree);
          this.animDecor.push({ kind: 'sway', mesh: tree, phase: i * 0.8, amp: 0.028 });
        } else {
          add(new THREE.IcosahedronGeometry(0.62, 0), snow, x, G + 0.22, z, 0.6 + k, k * 4);
        }
      });
    } else if (w.decor === 'lava') {
      const rock = std(0x2d1e24, { r: 0.88 });
      const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff6218 });
      lavaMat.color.multiplyScalar(1.45);
      spots.forEach(([x, z, k], i) => {
        if (k < 0.34) {
          const pool = new THREE.Mesh(new THREE.CircleGeometry(1.1 + k * 4.2, 10), lavaMat);
          pool.rotation.x = -Math.PI / 2;
          pool.position.set(x, G + 0.03, z);
          this.decor.add(pool);
        } else {
          const h = 1.0 + k * 5.2;
          const sp = add(new THREE.ConeGeometry(0.52 + k, h, 5), rock, x, G + h / 2, z, 1, k * 8);
          sp.rotation.z = (k - 0.6) * 0.38;
        }
      });
      const volcano = add(new THREE.CylinderGeometry(2.6, 11.5, 9.6, 9, 1, true), rock, 4, G + 4.8, -26);
      volcano.rotation.y = 0.3;
      const crater = new THREE.Mesh(new THREE.SphereGeometry(2.65, 12, 6), lavaMat);
      crater.position.set(4, G + 9.4, -26);
      crater.scale.y = 0.28;
      this.decor.add(crater);
      this.animDecor.push({ kind: 'pulse', mesh: crater, base: 1.45, col: new THREE.Color(0xff6218), speed: 2.2 });
    } else if (w.decor === 'star') {
      const crys = [
        std(0x4bf8ff, { r: 0.08, env: 1.6, e: 0x26d4ff, ei: 1.05 }),
        std(0xff5ef2, { r: 0.08, env: 1.6, e: 0xe629ff, ei: 1.05 }),
      ];
      const rock = std(0x453573, { r: 0.8 });
      spots.forEach(([x, z, k], i) => {
        if (k < 0.54) {
          const h = 1.1 + k * 4.2;
          const sp = add(new THREE.OctahedronGeometry(0.52, 0), crys[i % 2], x, G + h * 0.52, z, 1, k * 6);
          sp.scale.set(0.62 + k, h, 0.62 + k);
          if (i % 3 === 0) {
            this.animDecor.push({ kind: 'float', mesh: sp, baseY: sp.position.y, phase: i * 0.85 });
          }
        } else {
          add(new THREE.DodecahedronGeometry(0.7, 0), rock, x, G + 0.22, z, 0.5 + k, k * 4);
        }
      });
      const planet = new THREE.Mesh(new THREE.SphereGeometry(5.2, 24, 16), std(0x9a6bff, { r: 0.5, e: 0x5522c9, ei: 0.75 }));
      planet.position.set(-14, 9.2, -38);
      this.decor.add(planet);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffa6f8, transparent: true, opacity: 0.85 });
      ringMat.color.multiplyScalar(1.3);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.55, 5, 48), ringMat);
      ring.position.copy(planet.position);
      ring.rotation.set(1.2, 0.3, 0.2);
      this.decor.add(ring);
      this.animDecor.push({ kind: 'spin', mesh: ring, speed: 0.25 });
    }
  }

  _buildAmbient(w) {
    const n = 150;
    const pos = new Float32Array(n * 3);
    const r = rng(99 + w.id);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * 24;
      pos[i * 3 + 1] = r() * 9.5 - 0.5;
      pos[i * 3 + 2] = -r() * 17 + 3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const cfg = {
      river:  { c: 0xfff6a0, s: 0.14, add: true,  o: 0.85 },
      canyon: { c: 0xffe08a, s: 0.12, add: true,  o: 0.75 },
      frost:  { c: 0xe6faff, s: 0.16, add: true,  o: 0.95 },
      lava:   { c: 0xff8a2a, s: 0.17, add: true,  o: 1.0  },
      star:   { c: 0xe2d4ff, s: 0.15, add: true,  o: 1.0  },
    }[w.decor] || { c: 0xffffff, s: 0.14, add: true, o: 0.85 };
    const mat = new THREE.PointsMaterial({
      color: cfg.c,
      size: cfg.s,
      map: this.tex.star,
      transparent: true,
      opacity: cfg.o,
      depthWrite: false,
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
    const isBoss = !!(rock.boss || this.bossOn);
    this.bossOn = isBoss;

    let palette = w.shell;
    let shellOpts = { r: 0.82, m: 0.05, env: 0.7 };
    if (isBoss) {
      palette = ['#5c287a', '#35144d', '#ffd23f'];
      shellOpts = { r: 0.34, m: 0.65, env: 1.45, e: 0x6b2299, ei: 0.32 };
    } else if (rock.gold) {
      palette = ['#ffd43b', '#e09a0b', '#fff5b0'];
      shellOpts = { r: 0.24, m: 0.9, env: 1.5, e: 0xffa600, ei: 0.24 };
    } else if (rock.lucky) {
      palette = ['#c07cff', '#8e4cff', '#ff9cf0'];
      shellOpts = { r: 0.36, m: 0.3, env: 1.2, e: 0x9b4dff, ei: 0.28 };
    }

    const shellMat = std(0xffffff, { ...shellOpts, vc: true });
    const faceMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.7, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 0.5,
    });
    const crystalColor = new THREE.Color(rar.color);
    const cavityCol = crystalColor.clone().multiplyScalar(0.32);
    const cavityMat = std(cavityCol, { r: 0.5, e: crystalColor, ei: 0.25 });
    cavityMat.side = THREE.BackSide;
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.1,
      flatShading: true,
      emissive: crystalColor,
      emissiveIntensity: 0.72,
      envMapIntensity: 1.8,
    });

    const group = new THREE.Group();
    const halves = [];
    const rockOutlines = [];
    const coneGeo = new THREE.ConeGeometry(1, 1, 5);
    coneGeo.translate(0, 0.5, 0);
    const r = rng(seed + 1);

    for (const sign of [-1, 1]) {
      const half = new THREE.Group();
      const sGeo = shellHalf(sign, R, palette, seed);
      half.add(new THREE.Mesh(sGeo, shellMat));

      // Inverted-hull cartoon outline on shell half
      const outMesh = new THREE.Mesh(sGeo, this.outlineMat);
      outMesh.scale.setScalar(1.045);
      outMesh.visible = this.outlinesOn;
      half.add(outMesh);
      rockOutlines.push(outMesh);

      half.add(new THREE.Mesh(cutFace(R, palette[1], w.band, sign), faceMat));
      const cav = new THREE.Mesh(shellHalf(sign, R, ['#ffffff', '#ffffff', '#ffffff'], seed, 0.7), cavityMat);
      cav.scale.x = 0.85;
      half.add(cav);

      // crystals on the cavity pointing to the center
      const count = this.lowFx ? 18 : 30;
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
        const wdt = 0.055 + r() * 0.07;
        sc.set(wdt, 0.17 + r() * 0.27, wdt);
        m.compose(p, q, sc);
        inst.setMatrixAt(i, m);
        if (rock.rarity === 7) col.setHSL(r(), 0.95, 0.62);
        else col.copy(crystalColor).offsetHSL((r() - 0.5) * 0.04, 0.06, (r() - 0.5) * 0.16);
        inst.setColorAt(i, col);
      }
      half.add(inst);
      halves.push(half);
      group.add(half);
    }

    // cracks + seam glow (hint of inner gem)
    const glowCol = new THREE.Color(isBoss ? 0xffd23f : rar.glow);
    const cracks = [];
    for (let i = 0; i < 3; i++) {
      const t = surfaceTube(R, seed + i * 3.7, glowCol, 6 + i);
      t.visible = false;
      group.add(t);
      cracks.push(t);
    }
    const seam = seamTube(R, glowCol);
    group.add(seam);

    // Boss crown floating above boss geode
    let crown = null;
    if (isBoss) {
      crown = buildCrown();
      crown.position.set(0, 1.18, 0);
      group.add(crown);
    }

    this.rockBaseScale = isBoss ? 1.26 : 1.0;
    group.scale.setScalar(this.rockBaseScale);
    group.position.set(5.5, ROCK_Y * (isBoss ? 1.16 : 1), 0);
    this.scene.add(group);
    this.rockGroup = group;
    this.rockInfo = {
      rock,
      boss: isBoss,
      crown,
      halves,
      rockOutlines,
      cracks,
      seam,
      shellMat,
      baseEmissive: shellMat.emissive.clone(),
      baseEmissiveI: shellMat.emissiveIntensity,
      mats: [shellMat, faceMat, cavityMat, crystalMat],
      coneGeo,
      rarity: rock.rarity,
      flash: 0,
    };
    this.rockState = 'enter';
    this.rockT = 0;
    this.damageFrac = 0;
    this.squash.s = 0;
    this.squash.v = 0;
    this.chipColor = new THREE.Color(palette[0]);
    this.chipColor2 = new THREE.Color(palette[2] || palette[1]);
  }

  _disposeRock() {
    if (!this.rockGroup) return;
    const sharedGeos = new Set();
    this.scene.remove(this.rockGroup);
    this.rockGroup.traverse((o) => {
      if (o.geometry && o.geometry !== this.rockInfo.coneGeo && !sharedGeos.has(o.geometry)) {
        sharedGeos.add(o.geometry);
        o.geometry.dispose();
      }
      if (o.isMesh && o.material && o.material !== this.outlineMat) {
        if (!this.rockInfo.mats.includes(o.material) && o.material.dispose) {
          o.material.dispose();
        }
      }
    });
    this.rockInfo.coneGeo.dispose();
    this.rockInfo.mats.forEach((m) => m.dispose());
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
    this.damageFrac = clamp01(frac || 0);
    const bs = this.rockBaseScale;
    const at = kind === 'robot'
      ? new THREE.Vector3(ROBOT_HIT.x + 0.05, ROBOT_HIT.y - 0.02, 0.1)
      : HAMMER_HIT.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.14, (bs - 1) * 0.4, (Math.random() - 0.5) * 0.14));

    if (kind === 'robot') {
      this.robotKick = 1;
    } else {
      this.hammerT = 0.55;
      // Trigger hammer swing arc trail!
      this.swingTrail.visible = true;
      this.swingTrailLife = 0.16;
      const trailCol = this.feverOn ? 0xffd23f : crit ? 0xfff59d : (this.hammerColorHex || 0xffffff);
      this.swingTrailMat.color.setHex(trailCol);
      this.swingTrailMat.color.multiplyScalar(1.5);
    }

    const power = kind === 'robot' ? 0.65 : crit ? 2.4 : (this.feverOn ? 1.5 : 1);
    this.squash.v -= (kind === 'robot' ? 2.4 : 4.8) * (crit ? 1.65 : 1);
    this.wobble = Math.min(1.2, this.wobble + (crit ? 0.72 : 0.35));
    info.flash = crit ? 0.72 : 0.32;

    const comboBonus = Math.min(6, Math.floor(this.combo / 5));
    const n = this.lowFx ? 3 : kind === 'robot' ? 4 : (crit ? 15 : 7) + comboBonus;
    this._chips(at, n, power);

    // Sparks on every tap (stronger on crit / fever / high combo)
    if (crit) {
      this.hitStop = Math.max(this.hitStop, 0.032);
      this.shake = Math.max(this.shake, 0.14);
      this._sparks(at, this.lowFx ? 4 : 11, this.feverOn ? 0xff6bff : 0xfff280, 0.4, 1.35);
      this._spawnShockwave(this.feverOn ? 0xff7bf0 : 0xffd23f, 2.8, 0.05, 0.28);
      this.bloomBoost = Math.max(this.bloomBoost, 0.2);
    } else if (kind !== 'robot') {
      const sparkCol = this.feverOn ? 0xffb830 : (this.combo >= 10 ? 0x70f0ff : 0xfff4c2);
      this._sparks(at, this.lowFx ? 1 : (this.feverOn ? 5 : 3), sparkCol, 0.24, 0.9);
      this.shake = Math.max(this.shake, 0.025);
    }

    // damage visuals
    info.seam.material.opacity = Math.min(1.0, this.damageFrac * 1.25);
    const show = this.damageFrac > 0.72 ? 3 : this.damageFrac > 0.46 ? 2 : this.damageFrac > 0.2 ? 1 : 0;
    info.cracks.forEach((c, i) => { c.visible = i < show; });
  }

  _chips(at, n, power) {
    for (let k = 0; k < n; k++) {
      const c = this.chips[this.chipIdx];
      const i = this.chipIdx;
      this.chipIdx = (this.chipIdx + 1) % this.chipMax;
      c.life = 0.85 + Math.random() * 0.55;
      c.p.copy(at);
      c.v.set((Math.random() - 0.3) * 3.4, 1.8 + Math.random() * 3.0, (Math.random() - 0.2) * 2.8).multiplyScalar(0.8 + power * 0.26);
      c.w.set(Math.random() * 11, Math.random() * 11, Math.random() * 11);
      c.s = 0.038 + Math.random() * 0.052 * (0.8 + power * 0.3);
      this.chipMesh.setColorAt(i, Math.random() < 0.6 ? this.chipColor : this.chipColor2);
    }
    if (this.chipMesh.instanceColor) this.chipMesh.instanceColor.needsUpdate = true;
  }

  _sparks(at, n, color, size = 0.26, spread = 1, grav = 1.4) {
    for (let k = 0; k < n; k++) {
      const sp = this.sparks[this.sparkIdx];
      this.sparkIdx = (this.sparkIdx + 1) % this.sparks.length;
      sp.life = sp.max = 0.45 + Math.random() * 0.6;
      sp.s.visible = true;
      sp.s.position.copy(at);
      sp.v.set((Math.random() - 0.5) * 3.2 * spread, (Math.random() * 2.4 + 0.5) * spread, (Math.random() - 0.5) * 2.2 * spread);
      sp.size = size * (0.65 + Math.random() * 0.85);
      sp.grav = grav;
      sp.s.material.color.set(color);
      sp.s.material.color.multiplyScalar(1.35);
    }
  }

  // start the crack open animation
  crack(res) {
    if (!this.rockGroup) return;
    this.rockState = 'open';
    this.rockT = 0;
    const isBoss = !!(res.boss || this.rockInfo.boss);
    this.hold = [0.25, 0.32, 0.58, 0.88, 1.15, 1.4, 1.65, 2.05][res.rarity] + (res.isNew ? 0.38 : 0) + (isBoss ? 0.3 : 0);
    this.crackRes = res;
    const info = this.rockInfo;
    info.cracks.forEach((c) => { c.visible = false; });
    info.seam.visible = false;
    if (info.crown) info.crown.visible = false;

    const rar = RARITIES[res.rarity];
    const col = new THREE.Color(rar.color);
    // gem physical material + Fresnel glow (HDR emissive > 1.0 triggers clean selective bloom!)
    if (res.rarity === 7) {
      if (!this.gemGeo.attributes.color) rainbowColors(this.gemGeo);
      this.gemMat.vertexColors = true;
      this.gemMat.color.set(0xffffff);
      this.gemMat.emissive.set(0x9a40c8);
      this.gemMat.emissiveIntensity = 1.45;
      this.gemMat.iridescence = 1.0;
      this.gemFresnelMat.uniforms.uColor.value.set(0xff80ff);
    } else {
      this.gemMat.vertexColors = false;
      this.gemMat.color.copy(col);
      this.gemMat.emissive.copy(col);
      this.gemMat.emissiveIntensity = 0.65 + res.rarity * 0.2;
      this.gemMat.iridescence = res.rarity >= 4 ? 0.85 : 0.35;
      this.gemFresnelMat.uniforms.uColor.value.set(rar.glow);
    }
    this.gemFresnelMat.uniforms.uIntensity.value = 1.45 + res.rarity * 0.22;
    this.gemMat.needsUpdate = true;

    this.gem.visible = true;
    this.gem.scale.setScalar(0.01);
    this.gem.position.set(0, ROCK_Y, 0.1);
    this.gemSize = 0.54 + res.rarity * 0.06 + (res.gold ? 0.08 : 0) + (isBoss ? 0.12 : 0);

    this.gemGlow.visible = true;
    this.gemGlow.material.color.set(rar.glow);
    this.gemGlow.material.color.multiplyScalar(1.3);

    const showRays = res.rarity >= 1 || res.gold || isBoss;
    this.rays.visible = showRays;
    this.rays.material.color.set(res.gold || isBoss ? 0xffd34d : rar.glow);
    this.rays.material.color.multiplyScalar(1.3);

    this.rays2.visible = res.rarity >= 3 || isBoss;
    this.rays2.material.color.set(res.rarity === 7 ? 0x6cf6ff : 0xffffff);

    this.gemLight.color.set(rar.glow);

    // Hit-stop + dramatic shockwave + camera zoom for Epic+ / Boss!
    this.hitStop = isBoss ? 0.07 : res.rarity >= 4 ? 0.055 : 0.04;
    this.camZoomTarget = isBoss ? 0.55 : res.rarity >= 5 ? 0.6 : res.rarity >= 3 ? 0.35 : 0;
    this.bloomBoost = Math.max(this.bloomBoost, 0.25 + res.rarity * 0.06 + (isBoss ? 0.25 : 0));

    const chipCount = this.lowFx ? 10 : (isBoss ? 36 : 24 + res.rarity * 2);
    this._chips(new THREE.Vector3(0, ROCK_Y + 0.4, 0.3), chipCount, isBoss ? 3.2 : 2.5);
    const sparkCount = this.lowFx ? 8 : (14 + res.rarity * 4 + (isBoss ? 16 : 0));
    this._sparks(new THREE.Vector3(0, ROCK_Y + 0.35, 0.4), sparkCount, rar.glow, 0.34 + res.rarity * 0.025, 1.35);
    if (res.gold || isBoss) {
      this._sparks(new THREE.Vector3(0, ROCK_Y + 0.4, 0.4), this.lowFx ? 6 : 16, 0xffe46b, 0.38, 1.6);
    }

    this._spawnShockwave(isBoss ? 0xffd23f : rar.glow, 3.4 + res.rarity * 0.35 + (isBoss ? 1.4 : 0), 0.06, 0.45);
    if (res.rarity >= 3 || isBoss) {
      this._spawnShockwave(0xffffff, 2.6 + res.rarity * 0.25, 0.12, 0.32);
    }

    this.shake = Math.max(this.shake, 0.08 + res.rarity * 0.03 + (isBoss ? 0.14 : 0));
    this.squash.v = 0;
    this.squash.s = 0;
    this.bossOn = false;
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
    const offset = this.rockInfo && this.rockInfo.boss ? 1.72 : 1.28;
    return this.toScreen(new THREE.Vector3(x, y + offset, 0));
  }

  gemScreen() {
    return this.toScreen(this.gem.position);
  }

  resize(w, h, topPad = 0, bottomPad = 0) {
    this.viewW = Math.max(1, w);
    this.viewH = Math.max(1, h);
    this.renderer.setSize(this.viewW, this.viewH, false);
    if (this.composer) {
      this.composer.setSize(this.viewW, this.viewH);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(this.viewW, this.viewH);
    }
    const aspect = this.viewW / this.viewH;
    this.camera.aspect = aspect;
    // keep ~2.95 units of half-width visible (rock + hammer + robot)
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const needW = 2.95 / (half * aspect);
    const needH = 2.25 / half;
    const dist = Math.max(6.4, needW, needH * 0.92);
    this.camBase.set(0, 2.45 * (dist / 6.4) * 0.92, dist);
    // shift the picture so the rock sits in the free area between HUD bars
    const free = (topPad + (this.viewH - bottomPad)) / 2;
    const dy = Math.round(this.viewH / 2 - free);
    if (dy !== 0) this.camera.setViewOffset(this.viewW, this.viewH, 0, dy, this.viewW, this.viewH);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  _setQuality(level) {
    if (level === this.quality) return;
    this.quality = level;
    if (level <= 1) {
      this._lowFx = true;
      this.renderer.setPixelRatio(1);
      if (this.composer) this.composer.setPixelRatio(1);
    }
    if (level <= 0) {
      this.useBloom = false;
      this.outlinesOn = false;
      for (const o of this.outlines) o.visible = false;
      if (this.rockInfo && this.rockInfo.rockOutlines) {
        for (const o of this.rockInfo.rockOutlines) o.visible = false;
      }
    }
  }

  _monitorFps(dt, renderMs) {
    // Only sample real interactive frames (skip background throttling or headless manual ticks)
    if (this.quality <= 0 || dt <= 0.004 || dt >= 0.11 || (typeof document !== 'undefined' && document.hidden)) return;
    this._fpsAccumDt += dt;
    this._fpsFrames += 1;
    this._fpsRenderMs += renderMs;
    if (this._fpsAccumDt >= 1.2) {
      const fps = this._fpsFrames / this._fpsAccumDt;
      const avgMs = this._fpsRenderMs / this._fpsFrames;
      if (fps < 40 && avgMs > 8) {
        this._lowFpsStreak += 1;
        if (this._lowFpsStreak >= 2) {
          this._setQuality(this.quality - 1);
          this._lowFpsStreak = 0;
        }
      } else {
        this._lowFpsStreak = 0;
      }
      this._fpsAccumDt = 0;
      this._fpsFrames = 0;
      this._fpsRenderMs = 0;
    }
  }

  // ---------- per frame ----------
  update(dt, robotPhase) {
    const t0 = performance.now();

    // Hit-stop freeze frame (brief dramatic pause on crits & cracks)
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      if (this.shake > 0) {
        this.camera.position.copy(this.camBase);
        this.camera.position.x += (Math.random() - 0.5) * this.shake * 1.2;
        this.camera.position.y += (Math.random() - 0.5) * this.shake * 1.2;
        this.camera.lookAt(this.camLook);
      }
      this._renderFrame();
      return;
    }

    this.time += dt;
    const t = this.time;

    // Smooth camera zoom + shake
    this.camZoom += (this.camZoomTarget - this.camZoom) * Math.min(1, dt * 6);
    this.camera.position.copy(this.camBase);
    if (this.camZoom > 0.001) {
      const dir = this.camLook.clone().sub(this.camBase).normalize();
      this.camera.position.addScaledVector(dir, this.camZoom);
    }
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 0.65);
    }
    this.camera.lookAt(this.camLook);

    // Fever & Boss table aura ring + fever light
    const isBossActive = !!(this.rockInfo && this.rockInfo.boss && this.rockState === 'idle');
    if (this.feverOn) {
      this.auraRing.visible = true;
      const hue = (t * 0.45) % 1;
      this.auraMat.color.setHSL(hue, 0.95, 0.58).multiplyScalar(1.5);
      this.auraMat.opacity = 0.65 + 0.25 * Math.sin(t * 9);
      this.auraRing.rotation.z = t * 1.2;
      this.auraRing.scale.setScalar(1 + 0.05 * Math.sin(t * 8));
      this.feverLight.color.setHSL(hue, 0.9, 0.6);
      this.feverLight.intensity = 2.4 + 0.8 * Math.sin(t * 10);
      if (!this.lowFx && Math.random() < dt * 14) {
        const ang = Math.random() * TAU;
        const rad = 1.4 + Math.random() * 0.9;
        this._sparks(new THREE.Vector3(Math.cos(ang) * rad, 0.1, Math.sin(ang) * rad), 1, new THREE.Color().setHSL(Math.random(), 0.95, 0.6), 0.28, 0.6, -1.8);
      }
    } else if (isBossActive) {
      this.auraRing.visible = true;
      this.auraMat.color.setHex(0xffb820).multiplyScalar(1.4);
      this.auraMat.opacity = 0.48 + 0.2 * Math.sin(t * 5);
      this.auraRing.rotation.z = -t * 0.55;
      this.auraRing.scale.setScalar(1.06 + 0.03 * Math.sin(t * 5));
      this.feverLight.color.setHex(0xffaa22);
      this.feverLight.intensity = 1.6;
    } else {
      this.auraRing.visible = false;
      this.feverLight.intensity = Math.max(0, this.feverLight.intensity - dt * 5);
    }

    // Dynamic bloom strength
    this.bloomBoost = Math.max(0, this.bloomBoost - dt * 0.85);
    if (this.bloomPass) {
      this.bloomPass.strength = this.bloomBase + (this.feverOn ? 0.2 : 0) + this.bloomBoost;
    }

    // Rock
    if (this.rockGroup) this._updateRock(dt);

    // Hammer + swing trail
    this.hammerT = Math.min(1, this.hammerT + dt * (this.feverOn ? 5.6 : 4.6));
    const ht = this.hammerT;
    let ang;
    if (ht < 0.62) ang = 1.28;
    else ang = 1.28 - easeOut((ht - 0.62) / 0.38) * 1.08;
    if (ht < 0.55) ang = 0.2 + (ht / 0.55) * 1.08;
    const pivot = new THREE.Vector3(HAMMER_HIT.x + 1.32, HAMMER_HIT.y - 0.15, HAMMER_HIT.z);
    const bob = Math.sin(t * 2.4) * 0.045 * (1 - Math.min(1, ang / 1.28));
    this.hammer.position.set(pivot.x, pivot.y + bob, pivot.z);
    this.hammer.rotation.set(0, 0, ang);
    this.hammer.visible = this.rockState !== 'none';

    const feverGlow = this.feverOn ? 0.65 : this.combo >= 10 ? 0.3 : 0;
    this.hammerGlow.material.opacity = Math.min(1, (this.hammerGlowBase || 0) + feverGlow) * (0.72 + 0.28 * Math.sin(t * (this.feverOn ? 10 : 4)));
    if (this.feverOn) {
      this.hammerGlow.material.color.setHSL((t * 0.7) % 1, 0.95, 0.6);
    }

    if (this.swingTrailLife > 0) {
      this.swingTrailLife = Math.max(0, this.swingTrailLife - dt);
      const k = this.swingTrailLife / 0.16;
      this.swingTrail.position.set(pivot.x, pivot.y, pivot.z + 0.06);
      this.swingTrail.rotation.z = -0.35;
      this.swingTrailMat.opacity = k * 0.85;
      if (this.swingTrailLife <= 0) this.swingTrail.visible = false;
    }

    // Robot
    if (this.robot.visible) {
      const p = robotPhase;
      let k;
      if (p < 0.12) k = 1 - p / 0.12;
      else if (p < 0.85) k = easeInOut((p - 0.12) / 0.73);
      else k = 1 - easeOut((p - 0.85) / 0.15);
      const T = new THREE.Vector2().lerpVectors(ROBOT_HIT, ROBOT_UP, k);
      this._poseRobot(T);
    }

    // Animated world decor
    for (const d of this.animDecor) {
      if (d.kind === 'sway') {
        d.mesh.rotation.z = Math.sin(t * 1.4 + d.phase) * d.amp;
      } else if (d.kind === 'cloud') {
        d.mesh.position.x += dt * d.speed;
        if (d.mesh.position.x > d.span) d.mesh.position.x = -d.span;
      } else if (d.kind === 'float') {
        d.mesh.position.y = d.baseY + Math.sin(t * 1.8 + d.phase) * 0.18;
        d.mesh.rotation.y += dt * 0.35;
      } else if (d.kind === 'spin') {
        d.mesh.rotation.z += dt * d.speed;
      } else if (d.kind === 'pulse') {
        const s = d.base * (0.85 + 0.25 * Math.sin(t * d.speed));
        d.mesh.material.color.copy(d.col).multiplyScalar(s);
      }
    }

    // Shockwave rings
    for (const w of this.waves) {
      if (!w.m.visible) continue;
      w.t += dt;
      const k = clamp01(w.t / w.dur);
      const e = easeOut(k);
      w.m.scale.setScalar(0.35 + e * w.maxScale);
      w.m.material.opacity = (1 - k) * 0.9;
      if (k >= 1) w.m.visible = false;
    }

    // 3D Gold Coin Shower
    const m = this._m4;
    const pTmp = new THREE.Vector3();
    for (let i = 0; i < this.coinMax; i++) {
      const c = this.coins[i];
      if (!c.active) continue;
      c.t += dt;
      if (c.t < 0) {
        this._s.setScalar(0);
        m.compose(c.p0, this._q, this._s);
      } else if (c.t < c.burstDur + c.dur) {
        const total = c.burstDur + c.dur;
        const k = clamp01(c.t / total);
        // Quadratic Bezier arc: p0 -> pMid -> pEnd
        const u = 1 - k;
        pTmp.set(
          u * u * c.p0.x + 2 * u * k * c.pMid.x + k * k * c.pEnd.x,
          u * u * c.p0.y + 2 * u * k * c.pMid.y + k * k * c.pEnd.y,
          u * u * c.p0.z + 2 * u * k * c.pMid.z + k * k * c.pEnd.z
        );
        c.rot.y += c.spin * dt;
        c.rot.x += c.spin * 0.45 * dt;
        const sc = c.scale * (k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.72) / 0.28) * 0.65);
        this._q.setFromEuler(c.rot);
        this._s.setScalar(Math.max(0.001, sc));
        m.compose(pTmp, this._q, this._s);
      } else {
        c.active = false;
        this._s.setScalar(0);
        m.compose(c.pEnd, this._q, this._s);
      }
      this.coinMesh.setMatrixAt(i, m);
    }
    this.coinMesh.instanceMatrix.needsUpdate = true;

    // Chips
    for (let i = 0; i < this.chipMax; i++) {
      const c = this.chips[i];
      if (c.life > 0) {
        c.life -= dt;
        c.v.y -= 9.8 * dt;
        c.p.addScaledVector(c.v, dt);
        const floor = Math.hypot(c.p.x, c.p.z) < 2.28 ? 0.02 : -0.64;
        if (c.p.y < floor) {
          c.p.y = floor;
          c.v.y *= -0.32;
          c.v.x *= 0.62;
          c.v.z *= 0.62;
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

    // Sparks
    for (const sp of this.sparks) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      sp.v.y -= sp.grav * dt;
      sp.s.position.addScaledVector(sp.v, dt);
      const k = clamp01(sp.life / sp.max);
      sp.s.material.opacity = Math.min(1, k * 2.2);
      sp.s.scale.setScalar(sp.size * (0.45 + k * 0.9));
      if (sp.life <= 0) sp.s.visible = false;
    }

    // Ambient particles (brighter & faster during Fever)
    if (this.ambient) {
      const pos = this.ambient.geometry.attributes.position;
      const kind = this.ambient.userData.kind;
      const spd = this.feverOn ? 1.8 : 1.0;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (kind === 'frost') { y -= dt * 0.65 * spd; x += Math.sin(t + i) * dt * 0.22; }
        else if (kind === 'lava') { y += dt * (0.55 + (i % 5) * 0.14) * spd; x += Math.sin(t * 2 + i) * dt * 0.18; }
        else if (kind === 'canyon') { x += dt * 0.55 * spd; y += Math.sin(t + i) * dt * 0.08; }
        else if (kind === 'river') { y += dt * 0.18 * spd; x += Math.sin(t * 0.8 + i) * dt * 0.15; }
        else if (kind === 'star') { y += dt * 0.08 * spd; }
        if (y > 9.0) y = -0.4;
        if (y < -0.5) y = 8.9;
        if (x > 12) x = -12;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      this.ambient.material.opacity = (kind === 'star' ? 0.72 : 0.78) + Math.sin(t * (this.feverOn ? 6 : 3)) * 0.22;
    }

    this._renderFrame();
    this._monitorFps(dt, performance.now() - t0);
  }

  _renderFrame() {
    if (this.useBloom && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _updateRock(dt) {
    const g = this.rockGroup;
    const info = this.rockInfo;
    this.rockT += dt;
    const T = this.rockT;
    const bs = this.rockBaseScale;
    const baseY = ROCK_Y * (info.boss ? 1.16 : 1);

    // squash spring
    const sq = this.squash;
    const acc = -340 * sq.s - 15 * sq.v;
    sq.v += acc * dt;
    sq.s += sq.v * dt;
    const s = Math.max(-0.28, Math.min(0.28, sq.s * 0.065));
    this.wobble = Math.max(0, this.wobble - dt * 2.5);

    // Hit flash + anticipation glow when close to cracking (> 70% damage)
    if (info.flash > 0) {
      info.flash = Math.max(0, info.flash - dt * 2.6);
    }
    const nearBreak = this.rockState === 'idle' && this.damageFrac > 0.7 ? (this.damageFrac - 0.7) / 0.3 : 0;
    const antiPulse = nearBreak > 0 ? (0.5 + 0.5 * Math.sin(this.time * (16 + nearBreak * 18))) * nearBreak * 0.5 : 0;
    if (info.flash > 0 || antiPulse > 0) {
      const rarCol = new THREE.Color(RARITIES[info.rarity].glow);
      info.shellMat.emissive.copy(info.baseEmissive)
        .lerp(rarCol, Math.min(1, antiPulse * 1.4))
        .addScalar(info.flash * 0.75);
      info.shellMat.emissiveIntensity = Math.max(info.baseEmissiveI, 0.35 + info.flash * 1.2 + antiPulse * 1.3);
    } else {
      info.shellMat.emissive.copy(info.baseEmissive);
      info.shellMat.emissiveIntensity = info.baseEmissiveI;
    }

    if (info.crown && info.crown.visible) {
      info.crown.rotation.y += dt * 1.6;
      info.crown.position.y = 1.16 + Math.sin(this.time * 3.5) * 0.07;
    }

    if (this.rockState === 'enter') {
      const k = clamp01(T / 0.52);
      const e = easeBack(k);
      g.position.x = 5.5 * (1 - e);
      g.rotation.z = (1 - e) * 4.2;
      g.position.y = baseY;
      this.shadowMesh.position.x = g.position.x;
      this.shadowMesh.scale.setScalar(bs);
      if (k >= 1) {
        this.rockState = 'idle';
        g.rotation.z = 0;
        this.rockT = 0;
      }
    } else if (this.rockState === 'idle') {
      g.position.x = 0;
      g.position.y = baseY + Math.sin(this.time * 2.2) * 0.01;
      const swell = 1 + antiPulse * 0.06;
      g.scale.set(bs * (1 - s * 0.55) * swell, bs * (1 + s) * swell, bs * (1 - s * 0.55) * swell);
      const shakeZ = Math.sin(this.time * 42) * (0.032 * this.wobble + nearBreak * 0.038);
      g.rotation.z = shakeZ;
      g.rotation.y = Math.sin(this.time * 0.65) * 0.13;

      if (nearBreak > 0.15 && Math.random() < dt * (5 + nearBreak * 10)) {
        this._sparks(
          new THREE.Vector3((Math.random() - 0.5) * 1.3 * bs, baseY + Math.random() * 0.9, 0.7),
          1,
          RARITIES[info.rarity].glow,
          0.22,
          0.35
        );
      }
      if (info.rock.lucky && Math.random() < dt * 7) {
        this._sparks(new THREE.Vector3((Math.random() - 0.5) * 1.6, baseY + Math.random() * 1.1, 0.6), 1, 0xffa6ff, 0.25, 0.3);
      }
      if ((info.rock.gold || info.boss) && Math.random() < dt * 7) {
        this._sparks(new THREE.Vector3((Math.random() - 0.5) * 1.8, baseY + Math.random() * 1.3, 0.65), 1, 0xffe46b, 0.28, 0.35);
      }
    } else if (this.rockState === 'open') {
      g.scale.setScalar(bs);
      g.rotation.z = 0;
      g.rotation.y += (0 - g.rotation.y) * Math.min(1, dt * 10);
      const openDur = this.crackRes.rarity >= 4 ? 0.52 : 0.4;
      const k = easeBack(clamp01(T / openDur));
      const [L, Rh] = info.halves;
      L.position.set(-0.82 * k, -0.02 * k, 0.14 * k);
      L.rotation.set(0.18 * k, -0.98 * k, -0.1 * k);
      Rh.position.set(0.82 * k, -0.02 * k, 0.14 * k);
      Rh.rotation.set(0.18 * k, 0.98 * k, 0.1 * k);

      // Gem rises dramatically
      const gk = easeBack(clamp01((T - 0.06) / (this.crackRes.rarity >= 4 ? 0.58 : 0.48)));
      const size = this.gemSize * gk;
      this.gem.scale.setScalar(Math.max(0.01, size));
      this.gem.position.set(0, ROCK_Y + 0.12 + gk * 0.85, 0.75 * gk);
      this.gem.rotation.y += dt * (this.crackRes.rarity >= 4 ? 2.1 : 2.8);
      this.gem.rotation.z = Math.sin(this.time * 2.4) * 0.14;

      // Rainbow hue cycle for Prismatic (Secret) gem
      if (this.crackRes.rarity === 7) {
        const h = (this.time * 0.55) % 1;
        this.gemFresnelMat.uniforms.uColor.value.setHSL(h, 0.95, 0.65);
        this.gemGlow.material.color.setHSL((h + 0.2) % 1, 0.95, 0.65).multiplyScalar(1.3);
        this.gemLight.color.setHSL(h, 0.9, 0.65);
      }

      this.gemGlow.position.copy(this.gem.position);
      this.gemGlow.scale.setScalar((1.65 + this.crackRes.rarity * 0.4) * gk * (1 + Math.sin(this.time * 6) * 0.06));
      this.gemGlow.material.opacity = 0.82 * gk;

      if (this.rays.visible) {
        this.rays.position.copy(this.gem.position).add(new THREE.Vector3(0, 0, -0.32));
        this.rays.quaternion.copy(this.camera.quaternion);
        this.rays.rotateZ(this.time * 0.65);
        this.rays.scale.setScalar((2.8 + this.crackRes.rarity * 0.52) * gk);
        this.rays.material.opacity = 0.62 * gk;
      }
      if (this.rays2.visible) {
        this.rays2.position.copy(this.gem.position).add(new THREE.Vector3(0, 0, -0.35));
        this.rays2.quaternion.copy(this.camera.quaternion);
        this.rays2.rotateZ(-this.time * 0.42);
        this.rays2.scale.setScalar((2.3 + this.crackRes.rarity * 0.48) * gk);
        this.rays2.material.opacity = 0.42 * gk;
      }

      this.gemLight.position.copy(this.gem.position);
      this.gemLight.intensity = (2.6 + this.crackRes.rarity * 1.4) * gk;

      if (Math.random() < dt * (6 + this.crackRes.rarity * 2.5)) {
        const p = this.gem.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 0.2));
        this._sparks(p, 1, RARITIES[this.crackRes.rarity].glow, 0.28, 0.35);
      }

      if (T > 0.5 + this.hold) {
        this.rockState = 'fly';
        this.rockT = 0;
        this.camZoomTarget = 0;
        this.flyFrom = this.gem.position.clone();
        this.flyTo = this._screenToWorld(this.coinTarget.x, this.coinTarget.y, 4.2, new THREE.Vector3());
      }
    } else if (this.rockState === 'fly') {
      const k = clamp01(T / 0.4);
      const e = easeInOut(k);
      this.gem.position.lerpVectors(this.flyFrom, this.flyTo, e);
      this.gem.position.y += Math.sin(k * Math.PI) * 0.55;
      this.gem.scale.setScalar(Math.max(0.01, this.gemSize * (1 - e * 0.78)));
      this.gem.rotation.y += dt * 9;
      this.gemGlow.position.copy(this.gem.position);
      this.gemGlow.material.opacity = 0.8 * (1 - e);
      this.rays.material.opacity = 0.62 * (1 - Math.min(1, k * 3));
      this.rays2.material.opacity = 0.42 * (1 - Math.min(1, k * 3));
      this.gemLight.intensity *= 0.88;

      // halves sink smoothly
      const hk = easeOut(k);
      for (const h of info.halves) {
        h.scale.setScalar(1 - hk * 0.95);
        h.position.y = -0.02 - hk * 0.42;
      }
      this.shadowMesh.scale.setScalar(bs * (1 - hk * 0.82));

      if (k >= 1) {
        this.gem.visible = false;
        this.gemGlow.visible = false;
        this.rays.visible = false;
        this.rays2.visible = false;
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
