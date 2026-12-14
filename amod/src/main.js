// AMOD — a Garry's Mod-style physics sandbox for phones, with realistic fluids.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Fluid, FLUIDS, WATER, LAVA, SLIME, OIL, STONE, RAINBOW } from './fluid.js';
import { sfx, unlockAudio } from './sfx.js';

const $ = (s) => document.querySelector(s);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ---------- settings ----------
const QUALITY = {
  low: { particles: 1800, shadows: false, pixel: 1, substeps: 2 },
  medium: { particles: 3000, shadows: true, pixel: 1.25, substeps: 2 },
  high: { particles: 5000, shadows: true, pixel: 1.75, substeps: 2 },
};
let settings = { quality: 'medium', sens: 1, invert: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem('amod.settings') || '{}')); } catch (e) { }
const saveSettings = () => { try { localStorage.setItem('amod.settings', JSON.stringify(settings)); } catch (e) { } };
let Q = QUALITY[settings.quality] || QUALITY.medium;
let secrets = { rainbow: false };
try { secrets = Object.assign(secrets, JSON.parse(localStorage.getItem('amod.secrets') || '{}')); } catch (e) { }
const saveSecrets = () => { try { localStorage.setItem('amod.secrets', JSON.stringify(secrets)); } catch (e) { } };

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pixel));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = Q.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const skyCol = new THREE.Color(0x8ec5ff);
scene.background = makeSky();
scene.fog = new THREE.Fog(0xb9dcff, 60, 160);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(isTouch ? 80 : 75, innerWidth / innerHeight, 0.05, 400);
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x6b5a45, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
sun.position.set(30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 140;
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

function makeSky() {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#2f6fd6'); gr.addColorStop(0.55, '#8ec5ff'); gr.addColorStop(1, '#e9f3ff');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- textures ----------
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const TEX = {
  dev: (rep) => canvasTex(256, (g, s) => {
    g.fillStyle = '#8a8f94'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#7e8388'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
    g.strokeStyle = '#d9dde0'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, s - 3, s - 3);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 0); g.lineTo(i * s / 4, s); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); }
  }, rep),
  orange: (rep) => canvasTex(256, (g, s) => {
    g.fillStyle = '#e0862f'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#cf7726'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
    g.strokeStyle = '#ffd7a8'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, s - 3, s - 3);
  }, rep),
  grass: (rep) => canvasTex(256, (g, s) => {
    g.fillStyle = '#5a8f3a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const v = Math.random();
      g.fillStyle = `rgba(${40 + v * 60},${100 + v * 70},${30 + v * 30},.55)`;
      g.fillRect(Math.random() * s, Math.random() * s, 2, 3 + Math.random() * 4);
    }
  }, rep),
  tile: (rep) => canvasTex(256, (g, s) => {
    g.fillStyle = '#9fd3e6'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#e9f7fb'; g.lineWidth = 4;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * s / 8, 0); g.lineTo(i * s / 8, s); g.moveTo(0, i * s / 8); g.lineTo(s, i * s / 8); g.stroke(); }
  }, rep),
  rock: (rep) => canvasTex(256, (g, s) => {
    g.fillStyle = '#3a2f2a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 500; i++) { const v = Math.random() * 40; g.fillStyle = `rgb(${50 + v},${40 + v * .8},${36 + v * .6})`; g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 2 + Math.random() * 7, 0, 7); g.fill(); }
  }, rep),
  concrete: (rep) => canvasTex(256, (g, s) => {
    g.fillStyle = '#b5b2ab'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 3000; i++) { const v = Math.random() * 50 - 25; g.fillStyle = `rgba(${150 + v},${148 + v},${140 + v},.4)`; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  }, rep),
  wood: () => canvasTex(256, (g, s) => {
    g.fillStyle = '#b07a43'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(90,55,25,${.15 + Math.random() * .25})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * s; g.moveTo(0, y); g.bezierCurveTo(s * .3, y + 6, s * .6, y - 6, s, y + Math.random() * 4); g.stroke(); }
    g.strokeStyle = '#6b4320'; g.lineWidth = 14; g.strokeRect(7, 7, s - 14, s - 14);
    g.beginPath(); g.moveTo(10, 10); g.lineTo(s - 10, s - 10); g.stroke();
  }),
  plank: () => canvasTex(128, (g, s) => {
    g.fillStyle = '#c08a52'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 20; i++) { g.strokeStyle = `rgba(110,65,30,${.2 + Math.random() * .3})`; g.beginPath(); const y = Math.random() * s; g.moveTo(0, y); g.lineTo(s, y + Math.random() * 6 - 3); g.stroke(); }
  }),
  missing: () => canvasTex(64, (g, s) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#000' : '#ff00dc'; g.fillRect(x * 8, y * 8, 8, 8); }
  }),
  error: () => canvasTex(256, (g, s) => {
    g.fillStyle = '#d10000'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#fff'; g.font = 'bold 74px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ERROR', s / 2, s / 2);
  }),
  hazard: () => canvasTex(128, (g, s) => {
    g.fillStyle = '#c8241c'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#ffd400'; g.fillRect(0, s * .38, s, s * .24);
    g.fillStyle = '#111'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('!', s / 2, s * .58);
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 6; i++) g.fillRect(0, i * s / 6, s, 3);
  }),
  drum: () => canvasTex(128, (g, s) => {
    g.fillStyle = '#2d5d8a'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, s * .3, s, 4); g.fillRect(0, s * .68, s, 4);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(140,70,30,${Math.random() * .4})`; g.fillRect(Math.random() * s, Math.random() * s, 3 + Math.random() * 6, 2 + Math.random() * 3); }
  }),
  melon: () => canvasTex(128, (g, s) => {
    g.fillStyle = '#2f7d2a'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#9bd36a';
    for (let i = 0; i < 8; i++) { g.beginPath(); for (let y = 0; y <= s; y += 4) g.lineTo(i * s / 8 + Math.sin(y * .15) * 4, y); g.lineTo(i * s / 8 + 6, s); g.lineTo(i * s / 8 + 6, 0); g.fill(); }
  }),
};

// ---------- physics ----------
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);
world.allowSleep = true;
world.solver.iterations = 12;
world.defaultContactMaterial.friction = 0.45;
world.defaultContactMaterial.restitution = 0.12;
const MAT = { bouncy: new CANNON.Material('bouncy'), player: new CANNON.Material('player'), def: world.defaultMaterial };
world.addContactMaterial(new CANNON.ContactMaterial(MAT.bouncy, MAT.def, { restitution: 0.8, friction: 0.3 }));
world.addContactMaterial(new CANNON.ContactMaterial(MAT.bouncy, MAT.bouncy, { restitution: 0.85, friction: 0.3 }));
world.addContactMaterial(new CANNON.ContactMaterial(MAT.player, MAT.def, { restitution: 0, friction: 0 }));
world.addContactMaterial(new CANNON.ContactMaterial(MAT.player, MAT.bouncy, { restitution: 0.3, friction: 0 }));
const G_PLAYER = 2, G_PROP = 1, G_WORLD = 4;

const fluid = new Fluid(QUALITY.high.particles, 0.25);
let maxParticles = Q.particles;

// ---------- map: "am_construct" ----------
const statics = [];
const matCache = {};
function mat(kind, rep) {
  const key = kind + rep;
  if (matCache[key]) return matCache[key];
  const opts = { roughness: 0.85 };
  if (kind === 'tile') opts.roughness = 0.35;
  if (kind === 'glass') return (matCache[key] = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.25, depthWrite: false }));
  opts.map = TEX[kind](rep);
  return (matCache[key] = new THREE.MeshStandardMaterial(opts));
}
function addStatic(min, max, kind = 'dev', fluidSolid = true, visible = true) {
  const he = [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2];
  const c = [(max[0] + min[0]) / 2, (max[1] + min[1]) / 2, (max[2] + min[2]) / 2];
  const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, shape: new CANNON.Box(new CANNON.Vec3(...he)), position: new CANNON.Vec3(...c), collisionFilterGroup: G_WORLD });
  body.isWorld = true;
  world.addBody(body);
  if (fluidSolid) fluid.statics.push({ min, max });
  if (visible) {
    const geo = new THREE.BoxGeometry(he[0] * 2, he[1] * 2, he[2] * 2);
    // world-aligned UVs so textures tile at a constant scale
    const uv = geo.attributes.uv, pos = geo.attributes.position, nrm = geo.attributes.normal;
    const tile = kind === 'grass' ? 4 : kind === 'tile' ? 2 : 2;
    for (let i = 0; i < uv.count; i++) {
      const x = pos.getX(i) + c[0], y = pos.getY(i) + c[1], z = pos.getZ(i) + c[2];
      const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i));
      if (ay > 0.5) uv.setXY(i, x / tile, z / tile); else if (ax > 0.5) uv.setXY(i, z / tile, y / tile); else uv.setXY(i, x / tile, y / tile);
    }
    const m = new THREE.Mesh(geo, mat(kind, 1));
    m.position.set(...c);
    m.receiveShadow = true; m.castShadow = he[1] > 0.3 && kind !== 'grass';
    scene.add(m);
  }
  statics.push(body);
  return body;
}
// ground with holes for the pools
function groundWithHoles(outer, holes, top, bottom, kind) {
  const xs = [...new Set([outer[0], outer[2], ...holes.flatMap(h => [h[0], h[2]])])].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const xa = xs[i], xb = xs[i + 1];
    const cover = holes.filter(h => h[0] <= xa && h[2] >= xb).sort((a, b) => a[1] - b[1]);
    let z = outer[1];
    for (const h of cover) { if (h[1] > z) addStatic([xa, bottom, z], [xb, top, h[1]], kind); z = h[3]; }
    if (z < outer[3]) addStatic([xa, bottom, z], [xb, top, outer[3]], kind);
  }
}
const POOL = { x0: -3.25, x1: 3.25, z0: -9.25, z1: -3.25, floor: -1.7 };
const LAVAPIT = { x0: 8.75, x1: 12.25, z0: -9.25, z1: -5.75, floor: -1.2 };
function buildMap() {
  groundWithHoles([-60, -60, 60, 60], [[POOL.x0, POOL.z0, POOL.x1, POOL.z1], [LAVAPIT.x0, LAVAPIT.z0, LAVAPIT.x1, LAVAPIT.z1]], 0, -3, 'grass');
  // pool: tiled floor and walls (walls sit just inside the hole so they don't flicker against the grass)
  const W = 0.25;
  addStatic([POOL.x0, -3, POOL.z0], [POOL.x1, POOL.floor, POOL.z1], 'tile');
  addStatic([POOL.x0, POOL.floor, POOL.z0], [POOL.x0 + W, 0.03, POOL.z1], 'tile');
  addStatic([POOL.x1 - W, POOL.floor, POOL.z0], [POOL.x1, 0.03, POOL.z1], 'tile');
  addStatic([POOL.x0 + W, POOL.floor, POOL.z0], [POOL.x1 - W, 0.03, POOL.z0 + W], 'tile');
  addStatic([POOL.x0 + W, POOL.floor, POOL.z1 - W], [POOL.x1 - W, 0.03, POOL.z1], 'tile');
  // lava pit
  addStatic([LAVAPIT.x0, -3, LAVAPIT.z0], [LAVAPIT.x1, LAVAPIT.floor, LAVAPIT.z1], 'rock');
  addStatic([LAVAPIT.x0, LAVAPIT.floor, LAVAPIT.z0], [LAVAPIT.x0 + W, 0.2, LAVAPIT.z1], 'rock');
  addStatic([LAVAPIT.x1 - W, LAVAPIT.floor, LAVAPIT.z0], [LAVAPIT.x1, 0.2, LAVAPIT.z1], 'rock');
  addStatic([LAVAPIT.x0 + W, LAVAPIT.floor, LAVAPIT.z0], [LAVAPIT.x1 - W, 0.2, LAVAPIT.z0 + W], 'rock');
  addStatic([LAVAPIT.x0 + W, LAVAPIT.floor, LAVAPIT.z1 - W], [LAVAPIT.x1 - W, 0.2, LAVAPIT.z1], 'rock');
  // the construct: a tower with stairs, a water tank on top
  addStatic([-16, 0, -8], [-10, 4, -2], 'dev');
  for (let i = 0; i < 8; i++) addStatic([-10 + 0.0, 0, -2 + i * 0.75], [-7.5, 4 - (i + 1) * 0.5, -2 + (i + 1) * 0.75], 'orange');
  // tank walls on the roof (water spills when you remove... nothing, it's a tank: fill it from the World tab)
  addStatic([-15.8, 4, -7.8], [-15.5, 5.6, -2.2], 'dev');
  addStatic([-10.5, 4, -7.8], [-10.2, 5.6, -2.2], 'dev');
  addStatic([-15.5, 4, -7.8], [-10.5, 5.6, -7.5], 'dev');
  // the front of the tank is a glass wall with a gap: water pours down onto the stairs
  addStatic([-15.5, 4, -2.5], [-13.6, 5.6, -2.2], 'dev');
  addStatic([-12.4, 4, -2.5], [-10.5, 5.6, -2.2], 'dev');
  addStatic([-13.6, 4.9, -2.5], [-12.4, 5.6, -2.2], 'dev');
  // a channel from the tank to the pool down the stairs is just the stairs themselves
  // walls and blocks around the edge
  addStatic([-60, 0, -60], [60, 6, -58], 'dev');
  addStatic([-60, 0, 58], [60, 6, 60], 'dev');
  addStatic([-60, 0, -58], [-58, 6, 58], 'dev');
  addStatic([58, 0, -58], [60, 6, 58], 'dev');
  addStatic([14, 0, 4], [20, 2, 10], 'orange');
  addStatic([20, 0, 4], [24, 1, 10], 'orange');
  addStatic([6, 0, 14], [7, 3, 24], 'concrete');
  addStatic([-6, 0, 18], [-3, 1.2, 21], 'concrete');
  // sky bounds for fluid
  fluid.statics.push({ min: [-61, -4, -61], max: [61, -3, 61] });
}
buildMap();

function fillPools() {
  fluid.curBatch = -1;
  const w = 0.25, area = (POOL.x1 - POOL.x0 - 2 * w) * (POOL.z1 - POOL.z0 - 2 * w);
  const pw = Math.min(-0.35, POOL.floor + (maxParticles * 0.55) * fluid.s ** 3 / area);
  fluid.fillBox([POOL.x0 + w, POOL.floor, POOL.z0 + w], [POOL.x1 - w, pw, POOL.z1 - w], WATER);
  fluid.fillBox([LAVAPIT.x0 + w, LAVAPIT.floor, LAVAPIT.z0 + w], [LAVAPIT.x1 - w, -0.55, LAVAPIT.z1 - w], LAVA);
}
fillPools();

// ---------- fluid rendering ----------
const fluidMeshes = [];
const sphereGeo = new THREE.IcosahedronGeometry(1, 1);
{
  const mats = [
    new THREE.MeshPhysicalMaterial({ color: 0x1a6fc0, roughness: 0.05, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6, sheen: 0.4, sheenColor: 0x9fe8ff }),
    new THREE.MeshStandardMaterial({ color: 0x8a1800, emissive: 0xff3a00, emissiveIntensity: 1.3, roughness: 0.7 }),
    new THREE.MeshPhysicalMaterial({ color: 0x66e050, roughness: 0.15, transparent: true, opacity: 0.85, clearcoat: 0.6, emissive: 0x0b3a05 }),
    new THREE.MeshStandardMaterial({ color: 0x1a1008, roughness: 0.3, metalness: 0, envMapIntensity: 0.35 }),
    new THREE.MeshStandardMaterial({ color: 0x5c5550, roughness: 0.95, emissive: 0xff2a00, emissiveIntensity: 0 }),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.85, clearcoat: 1, emissive: 0x222222 }),
  ];
  // bend each ball's normal toward "up" so the shading reads as one liquid surface, not a pile of beads
  const flat = [0.88, 0.5, 0.6, 0.8, 0, 0.85];
  mats.forEach((m, t) => {
    if (!flat[t]) return;
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), ${flat[t].toFixed(2)}));`);
    };
  });
  for (let t = 0; t < FLUIDS.length; t++) {
    const m = new THREE.InstancedMesh(sphereGeo, mats[t], QUALITY.high.particles);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(QUALITY.high.particles * 3), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.frustumCulled = false;
    m.castShadow = false; m.receiveShadow = false;
    scene.add(m);
    fluidMeshes.push(m);
  }
}
const lavaLight = new THREE.PointLight(0xff5a1a, 30, 14, 1.6);
lavaLight.position.set((LAVAPIT.x0 + LAVAPIT.x1) / 2, 0.6, (LAVAPIT.z0 + LAVAPIT.z1) / 2);
scene.add(lavaLight);

const counts = new Int32Array(FLUIDS.length);
const tmpCol = new THREE.Color();
function drawFluid(time) {
  counts.fill(0);
  const R = fluid.s * 1.0;
  for (let i = 0; i < fluid.n; i++) {
    const t = fluid.t[i];
    const m = fluidMeshes[t], k = counts[t]++;
    const o = i * 3, arr = m.instanceMatrix.array, a = k * 16;
    const vx = fluid.v[o], vy = fluid.v[o + 1], vz = fluid.v[o + 2];
    const sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
    // stretch along velocity a little: looks like flowing liquid instead of balls
    // lone droplets are drawn small; the bulk overlaps into one surface
    const dens = fluid.rho[i] / fluid.rho0;
    let r = R * Math.min(1.2, 0.35 + dens * 0.85);
    if (t === STONE) r = fluid.s * 0.62;
    arr[a] = r; arr[a + 1] = 0; arr[a + 2] = 0; arr[a + 3] = 0;
    arr[a + 4] = 0; arr[a + 5] = r * (1 + Math.min(sp * 0.06, 0.6)); arr[a + 6] = 0; arr[a + 7] = 0;
    arr[a + 8] = 0; arr[a + 9] = 0; arr[a + 10] = r; arr[a + 11] = 0;
    arr[a + 12] = fluid.x[o]; arr[a + 13] = fluid.x[o + 1]; arr[a + 14] = fluid.x[o + 2]; arr[a + 15] = 1;
    const c = m.instanceColor.array, b = k * 3;
    if (t === WATER) { const foam = Math.min(1, Math.max(0, sp - 2.2) * 0.22); c[b] = 0.55 + foam * 1.2; c[b + 1] = 0.8 + foam; c[b + 2] = 1 + foam * 0.5; }
    else if (t === LAVA) { const fl = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.7); c[b] = 1; c[b + 1] = 0.3 + 0.5 * fl; c[b + 2] = 0.1; }
    else if (t === STONE) { const h = Math.max(0, fluid.heat[i]); c[b] = 0.8 + h * 1.5; c[b + 1] = 0.8 + h * 0.3; c[b + 2] = 0.8; }
    else if (t === OIL) { const h = fluid.heat[i] > 0 ? 1 : 0; c[b] = 1 + h * 3; c[b + 1] = 1 + h * 1.2; c[b + 2] = 1; }
    else if (t === RAINBOW) { tmpCol.setHSL((fluid.x[o] * 0.08 + fluid.x[o + 2] * 0.05 + time * 0.25) % 1, 0.95, 0.6); c[b] = tmpCol.r; c[b + 1] = tmpCol.g; c[b + 2] = tmpCol.b; }
    else { c[b] = 1; c[b + 1] = 1; c[b + 2] = 1; }
  }
  for (let t = 0; t < FLUIDS.length; t++) {
    const m = fluidMeshes[t];
    m.count = counts[t];
    if (counts[t]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  // stones glow while hot
  fluidMeshes[STONE].material.emissiveIntensity = 0;
}

// ---------- effects (fire, smoke, steam, sparks) ----------
class Puffs {
  constructor(max, size, blending, tex) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.col = new Float32Array(max * 3); this.baseCol = new Float32Array(max * 3); this.grav = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending, sizeAttenuation: true });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false;
    scene.add(this.points);
  }
  emit(x, y, z, vx, vy, vz, life, r, g, b, grav = 0) {
    let i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
    const o = i * 3;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
    this.vel[o] = vx; this.vel[o + 1] = vy; this.vel[o + 2] = vz;
    this.life[i] = this.maxLife[i] = life; this.grav[i] = grav;
    this.baseCol[o] = r; this.baseCol[o + 1] = g; this.baseCol[o + 2] = b;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        const l = --this.n, o = i * 3, lo = l * 3;
        for (let a = 0; a < 3; a++) { this.pos[o + a] = this.pos[lo + a]; this.vel[o + a] = this.vel[lo + a]; this.baseCol[o + a] = this.baseCol[lo + a]; }
        this.life[i] = this.life[l]; this.maxLife[i] = this.maxLife[l]; this.grav[i] = this.grav[l];
        i--; continue;
      }
      const o = i * 3, f = this.life[i] / this.maxLife[i];
      this.vel[o + 1] += this.grav[i] * dt;
      this.pos[o] += this.vel[o] * dt; this.pos[o + 1] += this.vel[o + 1] * dt; this.pos[o + 2] += this.vel[o + 2] * dt;
      this.col[o] = this.baseCol[o] * f; this.col[o + 1] = this.baseCol[o + 1] * f; this.col[o + 2] = this.baseCol[o + 2] * f;
    }
    this.points.geometry.setDrawRange(0, this.n);
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
const puffTex = canvasTex(64, (g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
});
puffTex.colorSpace = THREE.NoColorSpace;
const fire = new Puffs(900, 0.7, THREE.AdditiveBlending, puffTex);
const smoke = new Puffs(500, 1.6, THREE.NormalBlending, puffTex);
smoke.mat.opacity = 0.55;
const R = (a) => (Math.random() - 0.5) * a;
const fx = {
  fire(x, y, z, n = 1) { for (let i = 0; i < n; i++) fire.emit(x + R(.3), y + R(.2), z + R(.3), R(.6), 1.5 + Math.random() * 1.5, R(.6), 0.5 + Math.random() * 0.5, 1, 0.45 + Math.random() * .2, 0.08); },
  smoke(x, y, z, n = 1, c = 0.35) { for (let i = 0; i < n; i++) smoke.emit(x + R(.4), y + R(.3), z + R(.4), R(.8), 1 + Math.random(), R(.8), 1.5 + Math.random() * 1.5, c, c, c); },
  steam(x, y, z) { smoke.emit(x + R(.3), y, z + R(.3), R(.6), 2 + Math.random() * 1.5, R(.6), 1.2 + Math.random(), 0.95, 0.95, 1); },
  sparks(x, y, z, n = 12, r = 1, g = 0.7, b = 0.2) { for (let i = 0; i < n; i++) fire.emit(x, y, z, R(8), Math.random() * 6, R(8), 0.4 + Math.random() * 0.4, r, g, b, -12); },
  explosion(x, y, z, s = 1) {
    for (let i = 0; i < 70 * s; i++) { const a = Math.random() * 6.28, e = Math.random() * 1.4, sp = (4 + Math.random() * 9) * s; fire.emit(x, y, z, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, 0.35 + Math.random() * 0.5, 1, 0.55 + Math.random() * .3, 0.15, -3); }
    for (let i = 0; i < 25 * s; i++) smoke.emit(x + R(2), y + R(1), z + R(2), R(3), 1 + Math.random() * 2.5, R(3), 2 + Math.random() * 2, 0.22, 0.2, 0.18);
  },
};

// ---------- props ----------
const props = [];
const constraintsOf = new Map(); // body -> [constraint]
const undoStack = [];
const geoCache = {};
const stdMat = (o) => new THREE.MeshStandardMaterial(o);
let duckCouncil = false;

function partMesh(def) { return def; }

// shape helpers produce both a cannon shape and a fluid collider description
function boxPart(he, mass, material, opts = {}) {
  const geo = new THREE.BoxGeometry(he[0] * 2, he[1] * 2, he[2] * 2);
  const mesh = new THREE.Mesh(geo, material);
  return { shapes: [{ cannon: new CANNON.Box(new CANNON.Vec3(...he)), fluid: { kind: 'box', he } }], mesh, mass, ...opts };
}
function spherePart(r, mass, material, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), material);
  return { shapes: [{ cannon: new CANNON.Sphere(r), fluid: { kind: 'sphere', r } }], mesh, mass, ...opts };
}
function cylPart(r, hh, mass, material, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh * 2, 20), material);
  return { shapes: [{ cannon: new CANNON.Cylinder(r, r, hh * 2, 12), fluid: { kind: 'cyl', r, hh } }], mesh, mass, ...opts };
}

const PROPS = [
  { id: 'crate', name: 'Crate', icon: '📦', make: () => boxPart([0.5, 0.5, 0.5], 35, stdMat({ map: TEX.wood(), roughness: 0.8 }), { flammable: true }) },
  { id: 'smallcrate', name: 'Small Crate', icon: '📦', make: () => boxPart([0.3, 0.3, 0.3], 10, stdMat({ map: TEX.wood(), roughness: 0.8 }), { flammable: true }) },
  { id: 'plank', name: 'Plank', icon: '🪵', make: () => boxPart([1.2, 0.06, 0.2], 14, stdMat({ map: TEX.plank(), roughness: 0.8 }), { flammable: true }) },
  { id: 'concrete', name: 'Concrete Block', icon: '🧱', make: () => boxPart([0.45, 0.3, 0.3], 190, stdMat({ map: TEX.concrete(1), roughness: 0.95 })) },
  { id: 'drum', name: 'Oil Drum', icon: '🛢️', make: () => cylPart(0.3, 0.45, 22, stdMat({ map: TEX.drum(), roughness: 0.5, metalness: 0.5 })) },
  { id: 'barrel', name: 'Explosive Barrel', icon: '💥', make: () => cylPart(0.3, 0.45, 30, stdMat({ map: TEX.hazard(), roughness: 0.45, metalness: 0.4 }), { explosive: true }) },
  { id: 'beachball', name: 'Beach Ball', icon: '🏐', make: () => spherePart(0.35, 0.6, stdMat({ map: canvasTex(128, (g, s) => { const c = ['#ff3b30', '#fff', '#ffcc00', '#fff', '#007aff', '#fff']; for (let i = 0; i < 6; i++) { g.fillStyle = c[i]; g.fillRect(i * s / 6, 0, s / 6 + 1, s); } }), roughness: 0.3 }), { bouncy: true }) },
  { id: 'bowling', name: 'Bowling Ball', icon: '🎳', make: () => spherePart(0.12, 7, stdMat({ color: 0x1a1a40, roughness: 0.1, metalness: 0.3 })) },
  { id: 'melon', name: 'Melon', icon: '🍉', make: () => { const p = spherePart(0.2, 4, stdMat({ map: TEX.melon(), roughness: 0.4 })); p.mesh.scale.set(1, 0.85, 1); p.melon = true; return p; } },
  { id: 'wrecking', name: 'Wrecking Ball', icon: '⚫', make: () => spherePart(0.6, 3500, stdMat({ color: 0x333333, roughness: 0.35, metalness: 0.9 })) },
  { id: 'duck', name: 'Rubber Duck', icon: '🦆', make: makeDuck },
  { id: 'boat', name: 'Rowboat', icon: '🚣', make: makeBoat },
  { id: 'ragdoll', name: 'Dummy Ragdoll', icon: '🧍', ragdoll: true },
  { id: 'dynamite', name: 'Dynamite', icon: '🧨', make: () => cylPart(0.05, 0.22, 1, stdMat({ color: 0xc81e1e, roughness: 0.6 }), { dynamite: true }) },
  { id: 'fountain', name: 'Fountain', icon: '⛲', make: () => { const p = cylPart(0.25, 0.15, 50, stdMat({ color: 0x9aa4ad, metalness: 0.6, roughness: 0.3 })); p.emitter = WATER; return p; } },
  { id: 'lavaspout', name: 'Lava Spout', icon: '🌋', make: () => { const p = cylPart(0.25, 0.15, 50, stdMat({ color: 0x3a2a22, metalness: 0.3, roughness: 0.6, emissive: 0x531000 })); p.emitter = LAVA; return p; } },
  { id: 'error', name: '?', icon: '❓', secret: true, make: () => { const p = boxPart([1.1, 0.4, 0.12], 40, [stdMat({ map: TEX.missing() }), stdMat({ map: TEX.missing() }), stdMat({ map: TEX.missing() }), stdMat({ map: TEX.missing() }), stdMat({ map: TEX.error(), emissive: 0x330000 }), stdMat({ map: TEX.error(), emissive: 0x330000 })]); p.error = true; return p; } },
];

function makeDuck() {
  const yellow = stdMat({ color: 0xffd21f, roughness: 0.35 });
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), yellow); body.scale.set(1.25, 0.85, 1); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12), yellow); head.position.set(0.2, 0.25, 0); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 10), stdMat({ color: 0xff7a00, roughness: 0.4 })); beak.rotation.z = -Math.PI / 2; beak.position.set(0.38, 0.23, 0); g.add(beak);
  const eyeM = stdMat({ color: 0x111111, roughness: 0.2 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeM); e.position.set(0.3, 0.32, s * 0.08); g.add(e); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 10), yellow); tail.rotation.z = Math.PI / 2 + 0.6; tail.position.set(-0.33, 0.12, 0); g.add(tail);
  return {
    mesh: g, mass: 1.5, duck: true,
    shapes: [
      { cannon: new CANNON.Sphere(0.26), off: [0, 0, 0], fluid: { kind: 'sphere', r: 0.26 } },
      { cannon: new CANNON.Sphere(0.16), off: [0.2, 0.25, 0], fluid: { kind: 'sphere', r: 0.16, off: [0.2, 0.25, 0] } },
    ],
  };
}

function makeBoat() {
  const wood = stdMat({ map: TEX.plank(), roughness: 0.8, color: 0xd8b088 });
  const paint = stdMat({ color: 0xf2f2f2, roughness: 0.6 });
  const g = new THREE.Group();
  const L = 1.3, W = 0.6, H = 0.3, T = 0.05;
  const parts = [
    { he: [L, T, W], off: [0, -H, 0], m: wood },
    { he: [L, H, T], off: [0, 0, W - T], m: paint },
    { he: [L, H, T], off: [0, 0, -W + T], m: paint },
    { he: [T, H, W], off: [L - T, 0, 0], m: paint },
    { he: [T, H, W], off: [-L + T, 0, 0], m: paint },
    { he: [0.12, 0.03, W - 0.05], off: [0.2, 0.05, 0], m: wood }, // seat
  ];
  const shapes = [];
  for (const p of parts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.he[0] * 2, p.he[1] * 2, p.he[2] * 2), p.m);
    m.position.set(...p.off); m.castShadow = true; g.add(m);
    if (p.m === wood && p.off[1] > 0) continue;
    shapes.push({ cannon: new CANNON.Box(new CANNON.Vec3(...p.he)), off: p.off, fluid: { kind: 'box', he: p.he, off: p.off } });
  }
  // the hull displaces water like a solid block (that's how boats float)
  return { mesh: g, mass: 70, shapes, displace: [{ kind: 'box', he: [L, H * 0.9, W], off: [0, -0.02, 0] }], flammable: true };
}

function addPart(prop, partDef, pos, quat) {
  const body = new CANNON.Body({ mass: partDef.mass, material: partDef.bouncy ? MAT.bouncy : MAT.def, collisionFilterGroup: G_PROP, collisionFilterMask: G_PROP | G_PLAYER | G_WORLD, linearDamping: 0.01, angularDamping: 0.03, sleepSpeedLimit: 0.15, sleepTimeLimit: 1.5 });
  for (const s of partDef.shapes) body.addShape(s.cannon, s.off ? new CANNON.Vec3(...s.off) : undefined, s.q ? new CANNON.Quaternion(...s.q) : undefined);
  body.position.copy(pos); body.quaternion.copy(quat);
  world.addBody(body);
  const mesh = partDef.mesh;
  mesh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(mesh);
  const part = { body, mesh, def: partDef, origMass: partDef.mass };
  body.amod = { prop, part };
  part.collider = fluid.addCollider(body, partDef.shapes.map(s => s.fluid), {
    displace: partDef.displace,
    onHot: (n) => heatProp(prop, n),
  });
  body.addEventListener('collide', (e) => onCollide(prop, part, e));
  prop.parts.push(part);
  return part;
}

function spawnProp(id, pos, yaw = 0) {
  const def = PROPS.find(p => p.id === id);
  if (!def) return null;
  const prop = { id, def, parts: [], constraints: [], balloons: [], thrusters: [], burning: 0, charred: 0, alive: true, age: 0 };
  if (def.ragdoll) { buildRagdoll(prop, pos, yaw); }
  else {
    const pd = def.make();
    Object.assign(prop, { explosive: pd.explosive, melon: pd.melon, duck: pd.duck, flammable: pd.flammable, dynamite: pd.dynamite, emitter: pd.emitter, error: pd.error });
    const q = new CANNON.Quaternion(); q.setFromEuler(0, yaw, 0);
    addPart(prop, pd, pos, q);
    if (pd.emitter !== undefined) { freezeProp(prop, true); }
    if (pd.dynamite) prop.fuse = 3.5;
  }
  props.push(prop);
  undoStack.push({ kind: 'prop', prop });
  if (prop.duck) checkDucks();
  return prop;
}

function buildRagdoll(prop, pos, yaw) {
  prop.flammable = true; prop.ragdoll = true;
  const skin = stdMat({ color: 0xd9a066, roughness: 0.7 });
  const shirt = stdMat({ color: 0x3b6fb5, roughness: 0.8 });
  const pants = stdMat({ color: 0x2b2b35, roughness: 0.8 });
  const q = new CANNON.Quaternion(); q.setFromEuler(0, yaw, 0);
  const at = (x, y, z) => { const v = q.vmult(new CANNON.Vec3(x, y, z)); return v.vadd(pos); };
  const P = {};
  const mk = (name, he, off, m, mass) => {
    const pd = boxPart(he, mass, m);
    if (name === 'head') { pd.mesh.geometry = new THREE.SphereGeometry(he[0] * 1.15, 16, 12); }
    P[name] = addPart(prop, pd, at(...off), q);
  };
  mk('torso', [0.22, 0.32, 0.12], [0, 1.15, 0], shirt, 30);
  mk('head', [0.13, 0.13, 0.13], [0, 1.65, 0], skin, 5);
  mk('lArm', [0.06, 0.3, 0.06], [-0.32, 1.15, 0], shirt, 4);
  mk('rArm', [0.06, 0.3, 0.06], [0.32, 1.15, 0], shirt, 4);
  mk('lLeg', [0.08, 0.4, 0.08], [-0.12, 0.42, 0], pants, 10);
  mk('rLeg', [0.08, 0.4, 0.08], [0.12, 0.42, 0], pants, 10);
  // face on the head
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: canvasTex(64, (g) => { g.fillStyle = '#111'; g.fillRect(16, 20, 8, 10); g.fillRect(40, 20, 8, 10); g.fillRect(18, 44, 28, 5); }), transparent: true }));
  face.position.set(0, 0, 0.152); P.head.mesh.add(face);
  const joint = (a, b, pa, pb) => {
    const c = new CANNON.ConeTwistConstraint(P[a].body, P[b].body, { pivotA: new CANNON.Vec3(...pa), pivotB: new CANNON.Vec3(...pb), axisA: new CANNON.Vec3(0, 1, 0), axisB: new CANNON.Vec3(0, 1, 0), angle: Math.PI / 3, twistAngle: Math.PI / 4, collideConnected: false });
    world.addConstraint(c); prop.constraints.push(c);
  };
  joint('torso', 'head', [0, 0.32, 0], [0, -0.17, 0]);
  joint('torso', 'lArm', [-0.27, 0.28, 0], [0, 0.28, 0]);
  joint('torso', 'rArm', [0.27, 0.28, 0], [0, 0.28, 0]);
  joint('torso', 'lLeg', [-0.12, -0.33, 0], [0, 0.4, 0]);
  joint('torso', 'rLeg', [0.12, -0.33, 0], [0, 0.4, 0]);
  // ragdoll parts don't collide with each other
  for (const p of prop.parts) { p.body.collisionFilterGroup = 8; p.body.collisionFilterMask = G_PROP | G_PLAYER | G_WORLD; }
}

function removeProp(prop, silent) {
  if (!prop.alive) return;
  prop.alive = false;
  for (const c of prop.constraints) world.removeConstraint(c);
  for (const b of prop.balloons) { scene.remove(b.mesh, b.line); }
  for (const t of prop.thrusters) { t.part.mesh.remove(t.mesh); }
  // welds that reference this prop live on other props too
  for (const other of props) if (other !== prop && other.alive) {
    other.constraints = other.constraints.filter(c => {
      const bodies = [c.bodyA, c.bodyB];
      if (prop.parts.some(p => bodies.includes(p.body))) { world.removeConstraint(c); return false; }
      return true;
    });
  }
  for (const p of prop.parts) {
    world.removeBody(p.body); scene.remove(p.mesh); fluid.removeCollider(p.body);
    if (held && held.body === p.body) held = null;
    if (gravHeld && gravHeld.body === p.body) gravHeld = null;
  }
  const i = props.indexOf(prop); if (i >= 0) props.splice(i, 1);
  if (!silent) fx.sparks(prop.parts[0].body.position.x, prop.parts[0].body.position.y, prop.parts[0].body.position.z, 10, 0.5, 0.8, 1);
}

function freezeProp(prop, on) {
  prop.frozen = on;
  for (const p of prop.parts) {
    const b = p.body;
    if (on) { b.mass = 0; b.type = CANNON.Body.STATIC; b.velocity.setZero(); b.angularVelocity.setZero(); }
    else { b.mass = p.origMass; b.type = CANNON.Body.DYNAMIC; b.wakeUp(); }
    b.updateMassProperties();
    b.aabbNeedsUpdate = true;
  }
}

function heatProp(prop, n) {
  if (!prop.alive) return;
  if (prop.flammable || prop.explosive || prop.melon || prop.duck || prop.dynamite) prop.burning = Math.max(prop.burning, 0.5);
  if (prop.explosive && !prop.boomAt) prop.boomAt = 0.8 + Math.random() * 0.6;
  if (prop.dynamite && prop.fuse === undefined) prop.fuse = 0.3;
}

function onCollide(prop, part, e) {
  if (!prop.alive) return;
  let v = 0;
  try { v = Math.abs(e.contact.getImpactVelocityAlongNormal()); } catch (er) { }
  if (prop.explosive && v > 11 && !prop.boomAt) prop.boomAt = 0.05;
  if (prop.melon && v > 9 && !prop.smashed) { prop.smashed = true; setTimeout(() => smashMelon(prop), 0); }
}

function smashMelon(prop) {
  if (!prop.alive) return;
  const p = prop.parts[0].body.position.clone();
  removeProp(prop, true);
  sfx.squelch();
  const red = stdMat({ color: 0xe8424a, roughness: 0.5 }), rind = stdMat({ map: TEX.melon(), roughness: 0.5 });
  for (let i = 0; i < 6; i++) {
    const chunk = { id: 'gib', def: { name: 'Melon chunk' }, parts: [], constraints: [], balloons: [], thrusters: [], alive: true, age: 0, gib: true };
    const pd = boxPart([0.08 + Math.random() * 0.04, 0.05, 0.07], 0.5, Math.random() < 0.5 ? red : rind);
    const part = addPart(chunk, pd, new CANNON.Vec3(p.x + R(.3), p.y + 0.1 + Math.random() * .2, p.z + R(.3)), new CANNON.Quaternion().setFromEuler(R(3), R(3), R(3)));
    part.body.velocity.set(R(5), 2 + Math.random() * 3, R(5));
    props.push(chunk);
  }
  // melon juice
  fluid.curBatch = -1;
  for (let i = 0; i < 14; i++) fluid.add(p.x + R(.3), p.y + .1, p.z + R(.3), R(3), 2 + Math.random() * 2, R(3), WATER);
  toast('🍉 Melon down');
}

function explode(pos, radius = 6, power = 1) {
  sfx.boom(power);
  fx.explosion(pos.x, pos.y, pos.z, power);
  fluid.blast(pos.x, pos.y, pos.z, radius * 0.8, 45 * power);
  fluid.ignite(pos.x, pos.y, pos.z, radius * 0.7);
  shake = Math.max(shake, 0.6 * power / Math.max(1, camera.position.distanceTo(new THREE.Vector3(pos.x, pos.y, pos.z)) / 6));
  for (const prop of props.slice()) {
    for (const p of prop.parts) {
      const b = p.body;
      const d = b.position.vsub(pos), dist = d.length();
      if (dist > radius || dist < 1e-3) continue;
      if (prop.frozen && dist < radius * 0.5) freezeProp(prop, false);
      if (b.type !== CANNON.Body.DYNAMIC) continue;
      const f = (1 - dist / radius) * 900 * power;
      d.normalize();
      b.applyImpulse(new CANNON.Vec3(d.x * f, d.y * f + f * 0.5, d.z * f), new CANNON.Vec3(R(.2), R(.2), R(.2)));
      if (prop.explosive && !prop.boomAt) prop.boomAt = 0.12 + Math.random() * 0.2;
      if (prop.flammable || prop.ragdoll) prop.burning = Math.max(prop.burning, 3);
      if (prop.melon && !prop.smashed) { prop.smashed = true; setTimeout(() => smashMelon(prop), 0); }
    }
  }
  // the player gets knocked too
  const d = player.position.vsub(pos), dist = d.length();
  if (dist < radius) { d.normalize(); const f = (1 - dist / radius) * 14 * power; player.velocity.x += d.x * f; player.velocity.y += 4 * (1 - dist / radius) * power + d.y * f * 0.5; player.velocity.z += d.z * f; }
}

// ---------- player ----------
const player = new CANNON.Body({ mass: 70, shape: new CANNON.Sphere(0.35), material: MAT.player, fixedRotation: true, linearDamping: 0, collisionFilterGroup: G_PLAYER, collisionFilterMask: G_PROP | G_WORLD | 8 });
player.addShape(new CANNON.Sphere(0.3), new CANNON.Vec3(0, 0.75, 0));
player.allowSleep = false;
const SPAWN = new CANNON.Vec3(0, 1.2, 9);
player.position.copy(SPAWN);
world.addBody(player);
const playerCol = fluid.addCollider(player, [{ kind: 'sphere', r: 0.35 }, { kind: 'sphere', r: 0.3, off: [0, 0.75, 0] }], { isPlayer: true });
playerCol.samples = []; // buoyancy for the player is handled by swimming
let yaw = 0, pitch = -0.12, noclip = false, grounded = false, swimLevel = 0, shake = 0;
const input = { mx: 0, mz: 0, jump: false, fire: false, alt: false, up: false, down: false, thrust: false, firePressed: false, altPressed: false };

function playerUpdate(dt) {
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  // fluid around the player
  const L = playerCol.level;
  swimLevel = 0;
  if (L && L.top > player.position.y - 0.3) swimLevel = Math.min(1, (L.top - (player.position.y - 0.35)) / 1.4);
  const inLava = L && L.rho > 2000 && swimLevel > 0.2;
  if (noclip) {
    player.type = CANNON.Body.KINEMATIC; player.collisionResponse = false;
    const look = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const sp = 9;
    const v = look.multiplyScalar(-input.mz * sp).add(right.clone().multiplyScalar(input.mx * sp));
    v.y += (input.up || input.jump ? sp : 0) - (input.down ? sp : 0);
    player.velocity.set(v.x, v.y, v.z);
    return;
  }
  player.type = CANNON.Body.DYNAMIC; player.collisionResponse = true;
  // ground check
  const from = player.position.clone(), to = from.vadd(new CANNON.Vec3(0, -0.5, 0));
  const res = new CANNON.RaycastResult();
  world.raycastClosest(from, to, { collisionFilterMask: G_PROP | G_WORLD | 8, skipBackfaces: true }, res);
  grounded = res.hasHit;
  const speed = swimLevel > 0.5 ? 3.2 : 6;
  const want = fwd.multiplyScalar(-input.mz * speed).add(right.multiplyScalar(input.mx * speed));
  const ctrl = grounded ? 14 : swimLevel > 0.3 ? 4 : 2.5;
  player.velocity.x += (want.x - player.velocity.x) * Math.min(1, ctrl * dt);
  player.velocity.z += (want.z - player.velocity.z) * Math.min(1, ctrl * dt);
  if (swimLevel > 0.3) {
    // buoyant, slowed by the fluid, and the jump button swims up
    const visc = L.rho > 1050 ? 3 : 1;
    player.velocity.y += (9.81 * Math.min(1.08, swimLevel * 1.12) * (L.rho / 1000) * (inLava ? 0.45 : 1)) * dt;
    player.velocity.y *= Math.exp(-2.5 * visc * dt);
    if (input.jump) player.velocity.y = Math.min(player.velocity.y + 18 * dt, 3.5);
    if (input.down) player.velocity.y -= 10 * dt;
  } else if (input.jump && grounded && player.velocity.y < 1) { player.velocity.y = 5.2; }
  if (inLava) {
    hurt += dt * 0.9;
    if (Math.random() < dt * 20) fx.fire(player.position.x, player.position.y + 0.5, player.position.z, 1);
  }
  if (player.position.y < -20) respawn('You fell out of the world');
}
let hurt = 0;
function respawn(msg) {
  player.position.copy(SPAWN); player.velocity.setZero(); hurt = 0;
  toast(msg);
}

// ---------- tools ----------
const TOOLS = [
  { id: 'physgun', name: 'Physics Gun', color: 0x3fb7ff, hint: 'Hold FIRE to grab · ALT freezes · tap FIRE on frozen to unfreeze' },
  { id: 'gravgun', name: 'Gravity Gun', color: 0xff9a1f, hint: 'Hold ALT to pull things in · tap ALT to drop · FIRE punts' },
  { id: 'toolgun', name: 'Tool Gun', color: 0xdddddd, hint: '' },
  { id: 'hose', name: 'Fluid Hose', color: 0x40a0ff, hint: 'FIRE sprays · ALT sucks fluid up' },
];
const TOOLMODES = [
  { id: 'remover', name: 'Remover', icon: '🗑️', hint: 'FIRE removes a prop' },
  { id: 'weld', name: 'Weld', icon: '🔩', hint: 'FIRE on two props to weld (or a prop to the world)' },
  { id: 'balloon', name: 'Balloon', icon: '🎈', hint: 'FIRE attaches a balloon · ALT: big balloon' },
  { id: 'thruster', name: 'Thruster', icon: '🚀', hint: 'FIRE attaches a thruster · hold THRUST to fire them' },
  { id: 'ignite', name: 'Ignite', icon: '🔥', hint: 'FIRE sets things (and oil) on fire' },
  { id: 'explode', name: 'Boom', icon: '💣', hint: 'FIRE makes an explosion where you aim' },
  { id: 'unweld', name: 'No-Collide/Unweld', icon: '✂️', hint: 'FIRE removes welds, balloons and thrusters from a prop' },
];
let toolIdx = 0, modeIdx = 0, hoseFluid = WATER;
let held = null, heldDist = 4, heldOffset = null, heldRot = null;
let gravHeld = null;
let weldFirst = null;
let hoseBatch = 0;
const viewmodel = buildViewmodel();

function buildViewmodel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.42), new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: 0.7, roughness: 0.35 }));
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0x3fb7ff, emissive: 0x3fb7ff, emissiveIntensity: 1.5 }));
  tip.rotation.x = Math.PI / 2; tip.position.z = -0.26;
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.3), tip.material);
  glow.position.y = 0.06;
  g.add(body, tip, glow);
  g.position.set(0.22, -0.22, -0.45); g.scale.setScalar(0.75);
  g.userData = { tip, glow };
  camera.add(g);
  return g;
}
const beam = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x3fb7ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
beam.frustumCulled = false; beam.visible = false; scene.add(beam);

function setTool(i) {
  toolIdx = (i + TOOLS.length) % TOOLS.length;
  const t = TOOLS[toolIdx];
  viewmodel.userData.tip.material.color.setHex(t.color);
  viewmodel.userData.tip.material.emissive.setHex(t.color);
  beam.material.color.setHex(t.color);
  if (held) releaseHeld();
  if (gravHeld) gravHeld = null;
  weldFirst = null;
  updateHud();
  sfx.click();
}

function aimRay(maxDist = 80) {
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const from = camera.getWorldPosition(new THREE.Vector3());
  const res = new CANNON.RaycastResult();
  world.raycastClosest(new CANNON.Vec3(from.x, from.y, from.z), new CANNON.Vec3(from.x + dir.x * maxDist, from.y + dir.y * maxDist, from.z + dir.z * maxDist), { collisionFilterMask: G_PROP | G_WORLD | 8, skipBackfaces: true }, res);
  // fluid surface hit (for the hose/boom): march along the ray
  return { res, from, dir };
}
function aimPoint(maxDist = 40) {
  const { res, from, dir } = aimRay(maxDist);
  if (res.hasHit) return { point: new THREE.Vector3(res.hitPointWorld.x, res.hitPointWorld.y, res.hitPointWorld.z), normal: new THREE.Vector3(res.hitNormalWorld.x, res.hitNormalWorld.y, res.hitNormalWorld.z), body: res.body, dist: res.distance };
  return { point: from.clone().addScaledVector(dir, Math.min(maxDist, 8)), normal: new THREE.Vector3(0, 1, 0), body: null, dist: 8 };
}

function releaseHeld() {
  if (!held) return;
  held.body.angularDamping = 0.03; held.body.linearDamping = 0.01;
  held = null;
}

function toolUpdate(dt) {
  const tool = TOOLS[toolIdx].id;
  const camPos = camera.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const tipWorld = viewmodel.userData.tip.getWorldPosition(new THREE.Vector3());
  beam.visible = false;

  if (tool === 'physgun') {
    if (input.firePressed && !held) {
      const a = aimRay(120);
      if (a.res.hasHit && a.res.body.amod) {
        const prop = a.res.body.amod.prop;
        if (prop.frozen) { freezeProp(prop, false); toast('Unfrozen'); sfx.zap(); }
        const b = a.res.body;
        held = { body: b, prop };
        heldDist = a.res.distance;
        const hp = a.res.hitPointWorld;
        // grab offset in body space
        heldOffset = b.quaternion.inverse().vmult(hp.vsub(b.position));
        heldRot = new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        const camQ = camera.getWorldQuaternion(new THREE.Quaternion());
        held.relRot = camQ.clone().invert().multiply(heldRot);
        b.wakeUp(); sfx.zap();
      }
    }
    if (held && !input.fire) releaseHeld();
    if (held) {
      if (input.altPressed) { freezeProp(held.prop, true); toast('Frozen ❄'); sfx.zap(); fx.sparks(held.body.position.x, held.body.position.y, held.body.position.z, 14, 0.4, 0.8, 1); releaseHeld(); }
      else {
        const b = held.body;
        if (input.pull) heldDist = Math.max(1.5, heldDist - 6 * dt);
        if (input.push) heldDist = Math.min(60, heldDist + 6 * dt);
        if (input.rotPressed) { held.relRot.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4)); }
        const target = camPos.clone().addScaledVector(dir, heldDist);
        const off = b.quaternion.vmult(heldOffset);
        const cur = new THREE.Vector3(b.position.x + off.x, b.position.y + off.y, b.position.z + off.z);
        const err = target.sub(cur);
        const k = 12;
        let vx = err.x * k, vy = err.y * k, vz = err.z * k;
        const mag = Math.hypot(vx, vy, vz), lim = 40;
        if (mag > lim) { vx *= lim / mag; vy *= lim / mag; vz *= lim / mag; }
        b.velocity.set(vx, vy, vz);
        // keep its orientation relative to the view
        const camQ = camera.getWorldQuaternion(new THREE.Quaternion());
        const want = camQ.clone().multiply(held.relRot);
        const cq = new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        const dq = want.multiply(cq.invert());
        if (dq.w < 0) { dq.x *= -1; dq.y *= -1; dq.z *= -1; dq.w *= -1; }
        const ang = 2 * Math.acos(Math.min(1, dq.w)), s = Math.sqrt(1 - dq.w * dq.w);
        if (s > 1e-4) b.angularVelocity.set(dq.x / s * ang * 10, dq.y / s * ang * 10, dq.z / s * ang * 10); else b.angularVelocity.setZero();
        b.wakeUp();
        drawBeam(tipWorld, new THREE.Vector3(b.position.x + off.x, b.position.y + off.y, b.position.z + off.z), 0x3fb7ff);
      }
    }
  } else if (tool === 'gravgun') {
    // ALT: tap to drop what you hold; hold to pull things in (they stick once close)
    if (input.altPressed && gravHeld) { gravHeld = null; input.alt = false; sfx.click(); }
    else if (input.alt && !gravHeld) {
      const a = aimRay(14);
      if (a.res.hasHit && a.res.body.amod && a.res.body.type === CANNON.Body.DYNAMIC) {
        const b = a.res.body;
        if (b.mass < 260) {
          const to = new CANNON.Vec3(camPos.x + dir.x * 2.2, camPos.y + dir.y * 2.2, camPos.z + dir.z * 2.2).vsub(b.position);
          const d = to.length();
          if (d < 2.6) { gravHeld = { body: b, prop: b.amod.prop }; sfx.zap(); input.alt = false; }
          else { to.normalize(); b.velocity.vadd(to.scale(Math.min(30, 160 / b.mass + 3) * dt * 6), b.velocity); b.wakeUp(); }
        }
      }
    }
    if (gravHeld) {
      const b = gravHeld.body;
      const t = camPos.clone().addScaledVector(dir, 2.2 + 0.3);
      b.velocity.set((t.x - b.position.x) * 15, (t.y - b.position.y) * 15, (t.z - b.position.z) * 15);
      b.angularVelocity.scale(0.8, b.angularVelocity);
      b.wakeUp();
      drawBeam(tipWorld, new THREE.Vector3(b.position.x, b.position.y, b.position.z), 0xff9a1f);
      if (input.firePressed) {
        const imp = Math.min(b.mass * 35, 3000);
        b.velocity.set(dir.x * imp / b.mass, dir.y * imp / b.mass, dir.z * imp / b.mass);
        if (gravHeld.prop.explosive) gravHeld.prop.armed = true;
        gravHeld = null; sfx.punt(); kick = 0.12;
      }
    } else if (input.firePressed) {
      const a = aimRay(10);
      sfx.punt(); kick = 0.1;
      if (a.res.hasHit && a.res.body.amod && a.res.body.type === CANNON.Body.DYNAMIC) {
        const b = a.res.body, imp = Math.min(1800, b.mass * 25 + 200, b.mass * 30);
        b.applyImpulse(new CANNON.Vec3(dir.x * imp, dir.y * imp, dir.z * imp), a.res.hitPointWorld.vsub(b.position));
        if (b.amod.prop.explosive) b.amod.prop.armed = true;
      }
      // punt the fluid too
      const p = aimPoint(10).point;
      fluid.blast(p.x, p.y, p.z, 1.8, 25);
    }
  } else if (tool === 'toolgun') {
    const mode = TOOLMODES[modeIdx].id;
    if (input.firePressed || (input.altPressed && mode === 'balloon')) {
      const a = aimPoint(80);
      kick = 0.06; sfx.zap();
      drawBeam(tipWorld, a.point, 0xffffff, true);
      fx.sparks(a.point.x, a.point.y, a.point.z, 8, 1, 1, 1);
      const prop = a.body && a.body.amod ? a.body.amod.prop : null;
      const part = a.body && a.body.amod ? a.body.amod.part : null;
      if (mode === 'remover' && prop) { removeProp(prop); sfx.pop(); }
      else if (mode === 'weld') {
        if (!weldFirst) { if (prop) { weldFirst = { body: a.body, prop }; toast('Now FIRE on the second prop (or the world)'); } }
        else {
          if (prop && a.body !== weldFirst.body) {
            const c = new CANNON.LockConstraint(weldFirst.body, a.body, { maxForce: 1e6 });
            world.addConstraint(c); weldFirst.prop.constraints.push(c); prop.constraints.push(c);
            undoStack.push({ kind: 'constraint', c, props: [weldFirst.prop, prop] });
            toast('Welded 🔩');
          } else if (!prop && a.body && a.body.isWorld) { freezeProp(weldFirst.prop, true); toast('Welded to the world'); }
          weldFirst = null;
        }
      } else if (mode === 'balloon' && part) {
        addBalloon(prop, part, a.point, input.altPressed ? 2 : 1);
      } else if (mode === 'balloon' && a.body && a.body.isWorld) {
        toast('Balloons need a prop');
      } else if (mode === 'thruster' && part) {
        addThruster(prop, part, a.point, a.normal);
      } else if (mode === 'ignite') {
        if (prop) { prop.burning = Math.max(prop.burning, 6); if (prop.explosive && !prop.boomAt) prop.boomAt = 1.5; if (prop.dynamite && prop.fuse === undefined) prop.fuse = 3; }
        fluid.ignite(a.point.x, a.point.y, a.point.z, 1.2);
        fx.fire(a.point.x, a.point.y, a.point.z, 12);
      } else if (mode === 'explode') {
        explode(new CANNON.Vec3(a.point.x, a.point.y + 0.2, a.point.z), 6, 1);
      } else if (mode === 'unweld' && prop) {
        for (const c of prop.constraints) world.removeConstraint(c);
        prop.constraints = prop.constraints.filter(c => prop.ragdoll && c instanceof CANNON.ConeTwistConstraint);
        if (prop.ragdoll) prop.constraints.forEach(c => world.addConstraint(c));
        for (const b of prop.balloons) scene.remove(b.mesh, b.line);
        for (const t of prop.thrusters) t.part.mesh.remove(t.mesh);
        prop.balloons = []; prop.thrusters = [];
        toast('Cleared');
      }
    }
  } else if (tool === 'hose') {
    if (input.firePressed) { hoseBatch = ++fluid.curBatch > 0 ? fluid.curBatch : (fluid.curBatch = 1); undoStack.push({ kind: 'fluid', batch: fluid.curBatch }); }
    if (input.fire) {
      fluid.curBatch = hoseBatch;
      const rate = FLUIDS[hoseFluid].sigma > 1 ? 160 : 260; // particles per second
      const nEmit = Math.min(maxParticles - fluid.n, Math.round(rate * dt + Math.random()));
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, dir);
      for (let i = 0; i < nEmit; i++) {
        const a = Math.random() * 6.28, r = Math.random() * 0.12;
        const p = tipWorld.clone().addScaledVector(dir, 0.35).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
        const sp = 11 + Math.random() * 1.5;
        fluid.add(p.x, p.y, p.z, dir.x * sp + player.velocity.x, dir.y * sp + player.velocity.y, dir.z * sp + player.velocity.z, hoseFluid);
      }
      if (fluid.n >= maxParticles && Math.random() < dt * 2) toast('Fluid limit reached — suck some up (ALT) or raise quality in ⚙');
      kick = Math.max(kick, 0.02);
    }
    if (input.alt) {
      const a = aimPoint(14);
      const removed = fluid.removeSphere(a.point.x, a.point.y, a.point.z, 1.0, Math.ceil(400 * dt));
      // pull nearby fluid toward the nozzle a little
      fluid.blast(a.point.x, a.point.y, a.point.z, 2.2, -6);
      drawBeam(tipWorld, a.point, 0x80c0ff);
    }
  }
}
let kick = 0;
function drawBeam(a, b, col, flash) {
  const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -0.15, 0));
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  beam.geometry.dispose();
  beam.geometry = new THREE.TubeGeometry(curve, 16, 0.025, 5, false);
  beam.material.color.setHex(col);
  beam.visible = true;
  if (flash) setTimeout(() => (beam.visible = false), 60);
}

function addBalloon(prop, part, worldPoint, size = 1) {
  const local = part.body.quaternion.inverse().vmult(new CANNON.Vec3(worldPoint.x, worldPoint.y, worldPoint.z).vsub(part.body.position));
  const color = new THREE.Color().setHSL(Math.random(), 0.85, 0.55);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.32 * size, 18, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.1 }));
  mesh.scale.y = 1.2; mesh.castShadow = true;
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff }));
  line.frustumCulled = false;
  const pos = new THREE.Vector3(worldPoint.x, worldPoint.y + 1.5, worldPoint.z);
  mesh.position.copy(pos);
  scene.add(mesh, line);
  const b = { part, local, mesh, line, pos, vel: new THREE.Vector3(), force: 180 * size };
  prop.balloons.push(b);
  undoStack.push({ kind: 'balloon', prop, b });
  sfx.pop();
}
function addThruster(prop, part, worldPoint, normal) {
  const local = part.body.quaternion.inverse().vmult(new CANNON.Vec3(worldPoint.x, worldPoint.y, worldPoint.z).vsub(part.body.position));
  const ln = part.body.quaternion.inverse().vmult(new CANNON.Vec3(normal.x, normal.y, normal.z));
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.25, 12), new THREE.MeshStandardMaterial({ color: 0x777f88, metalness: 0.8, roughness: 0.3 }));
  // place in the part mesh's local space, pointing along the normal
  mesh.position.set(local.x, local.y, local.z);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(ln.x, ln.y, ln.z));
  mesh.translateY(0.1);
  part.mesh.add(mesh);
  const t = { part, local, normal: ln, mesh, force: Math.max(300, part.body.mass * 22) };
  prop.thrusters.push(t);
  undoStack.push({ kind: 'thruster', prop, t });
  toast('Thruster added — hold 🚀 THRUST');
  updateHud();
}

function propsUpdate(dt) {
  let anyThrusters = false;
  for (const prop of props.slice()) {
    if (!prop.alive) continue;
    prop.age += dt;
    // balloons: spring-rope physics, lift on the prop
    for (const b of prop.balloons) {
      const body = b.part.body;
      const anchor = body.position.vadd(body.quaternion.vmult(b.local));
      const a = new THREE.Vector3(anchor.x, anchor.y, anchor.z);
      const ropeLen = 1.6;
      b.vel.y += 6 * dt; b.vel.multiplyScalar(Math.exp(-2 * dt));
      b.pos.addScaledVector(b.vel, dt);
      const d = b.pos.clone().sub(a), dl = d.length();
      if (dl > ropeLen) {
        d.multiplyScalar(1 / dl);
        b.pos.copy(a).addScaledVector(d, ropeLen);
        const vn = b.vel.dot(d); if (vn > 0) b.vel.addScaledVector(d, -vn);
        if (body.type === CANNON.Body.DYNAMIC) {
          body.applyForce(new CANNON.Vec3(d.x * b.force, d.y * b.force, d.z * b.force), body.quaternion.vmult(b.local));
          body.wakeUp();
        }
      }
      b.mesh.position.copy(b.pos);
      b.line.geometry.setFromPoints([a, b.pos.clone().add(new THREE.Vector3(0, -0.3, 0))]);
    }
    for (const t of prop.thrusters) {
      anyThrusters = true;
      if (input.thrust && t.part.body.type === CANNON.Body.DYNAMIC) {
        const body = t.part.body;
        const n = body.quaternion.vmult(t.normal);
        body.applyForce(n.scale(-t.force), body.quaternion.vmult(t.local));
        body.wakeUp();
        const wp = body.position.vadd(body.quaternion.vmult(t.local)).vadd(n.scale(0.3));
        if (Math.random() < 0.7) fire.emit(wp.x, wp.y, wp.z, n.x * 8 + R(1), n.y * 8 + R(1), n.z * 8 + R(1), 0.25, 1, 0.6, 0.25);
      }
    }
    // burning
    if (prop.burning > 0) {
      prop.burning -= dt * (prop.inWater ? 6 : 0.25);
      prop.charred = Math.min(1, prop.charred + dt * 0.05);
      for (const p of prop.parts) {
        if (Math.random() < dt * 25) fx.fire(p.body.position.x, p.body.position.y + 0.2, p.body.position.z, 1);
        if (Math.random() < dt * 4) fx.smoke(p.body.position.x, p.body.position.y + 0.6, p.body.position.z, 1, 0.25);
        p.mesh.traverse(o => { if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.color) { if (!o.userData.base) o.userData.base = o.material.color.clone(); o.material.color.copy(o.userData.base).lerp(new THREE.Color(0x1a1410), prop.charred * 0.85); } });
      }
      if (prop.melon && prop.charred > 0.5 && !prop.roasted) { prop.roasted = true; toast('🍉 Roasted melon achieved'); }
      if (prop.flammable && prop.charred >= 1 && !prop.ragdoll) { fx.smoke(prop.parts[0].body.position.x, prop.parts[0].body.position.y, prop.parts[0].body.position.z, 12, 0.15); removeProp(prop, true); continue; }
      if (prop.burning > 0) fluid.ignite(prop.parts[0].body.position.x, prop.parts[0].body.position.y, prop.parts[0].body.position.z, 0.6);
    }
    // water puts fires out (and makes steam)
    const sub = prop.parts[0].collider.subFrac || 0;
    const lv = prop.parts[0].collider.level;
    prop.inWater = sub > 0.3 && lv && lv.rho < 2000;
    if (prop.inWater && prop.burning > 0 && Math.random() < dt * 10) fx.steam(prop.parts[0].body.position.x, prop.parts[0].body.position.y + 0.3, prop.parts[0].body.position.z);
    // splash when something hits the water fast
    const b0 = prop.parts[0].body;
    if (sub > 0.05 && !prop.wasWet && b0.velocity.y < -4) { sfx.splash(Math.min(3, -b0.velocity.y / 4)); for (let i = 0; i < 10; i++) smoke.emit(b0.position.x + R(.5), b0.position.y + .3, b0.position.z + R(.5), R(2), 2 + Math.random() * 3, R(2), 0.5, 0.8, 0.9, 1, -8); }
    prop.wasWet = sub > 0.05;
    // explosive timers
    if (prop.boomAt !== undefined && prop.boomAt !== null) {
      prop.boomAt -= dt;
      if (Math.random() < dt * 20) fx.fire(b0.position.x, b0.position.y + 0.4, b0.position.z, 1);
      if (prop.boomAt <= 0) { const p = b0.position.clone(); removeProp(prop, true); explode(p, 6.5, 1.1); continue; }
    }
    if (prop.armed && prop.age > 0) { // punted barrels go off on the next hard hit
      if (b0.velocity.length() < 0.5) prop.armed = false;
    }
    if (prop.dynamite && prop.fuse !== undefined) {
      prop.fuse -= dt;
      const tip = b0.position.vadd(b0.quaternion.vmult(new CANNON.Vec3(0, 0.24, 0)));
      if (Math.random() < dt * 40) fire.emit(tip.x, tip.y, tip.z, R(2), Math.random() * 2, R(2), 0.25, 1, 0.8, 0.3, -6);
      if (Math.random() < dt * 6) sfx.fuse();
      if (prop.fuse <= 0) { const p = b0.position.clone(); removeProp(prop, true); explode(p, 5.5, 0.9); continue; }
    }
    // emitters
    if (prop.emitter !== undefined && fluid.n < maxParticles) {
      const p = b0.position;
      const up = b0.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
      fluid.curBatch = prop.batch || (prop.batch = 100000 + Math.floor(Math.random() * 1e6));
      const n = Math.round((prop.emitter === LAVA ? 40 : 70) * dt + Math.random());
      for (let i = 0; i < n; i++) {
        const sp = prop.emitter === LAVA ? 4 : 6.5;
        fluid.add(p.x + up.x * 0.25 + R(.15), p.y + up.y * 0.25, p.z + up.z * 0.25 + R(.15), up.x * sp + R(.8), up.y * sp + R(.8), up.z * sp + R(.8), prop.emitter);
      }
    }
    // gibs fade
    if (prop.gib && prop.age > 25) { removeProp(prop, true); continue; }
    // fell out of the world
    if (b0.position.y < -25) removeProp(prop, true);
  }
  hud.thrust.style.display = anyThrusters ? '' : 'none';
}

function checkDucks() {
  const ducks = props.filter(p => p.duck && p.alive);
  if (!duckCouncil && ducks.length >= 10) {
    duckCouncil = true;
    toast('🦆 The Duck Council has assembled. They are watching.', 4000);
    ducks.forEach((d, i) => setTimeout(() => {
      sfx.quack();
      d.parts[0].mesh.traverse(o => { if (o.isMesh && o.material.color && o.material.color.getHex() === 0xffd21f) { o.material = o.material.clone(); o.material.color.setHex(0xffcf40); o.material.metalness = 1; o.material.roughness = 0.15; o.material.emissive = new THREE.Color(0x553300); } });
    }, i * 160));
  }
}

function syncMeshes() {
  for (const prop of props) for (const p of prop.parts) {
    p.mesh.position.copy(p.body.position);
    p.mesh.quaternion.copy(p.body.quaternion);
  }
}

// fluid events -> effects
function fluidEvents() {
  const ev = fluid.events;
  let steam = 0;
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (e.type === 'steam') { if (steam++ < 12) fx.steam(e.x, e.y, e.z); }
    else if (e.type === 'fire') fx.fire(e.x, e.y, e.z, 1);
  }
  if (steam && Math.random() < 0.2) sfx.hiss();
  ev.length = 0;
  // lava sets things alight is handled per collider; lava glow and smoke
  if (Math.random() < 0.15) { for (let i = 0; i < 2; i++) { const k = Math.floor(Math.random() * fluid.n); if (fluid.t[k] === LAVA) fx.smoke(fluid.x[k * 3], fluid.x[k * 3 + 1] + 0.3, fluid.x[k * 3 + 2], 1, 0.3); } }
}

// ---------- undo ----------
function undo() {
  while (undoStack.length) {
    const u = undoStack.pop();
    if (u.kind === 'prop') { if (!u.prop.alive) continue; removeProp(u.prop, true); }
    else if (u.kind === 'fluid') { if (!fluid.removeBatch(u.batch)) continue; }
    else if (u.kind === 'constraint') { world.removeConstraint(u.c); u.props.forEach(p => p.constraints = p.constraints.filter(c => c !== u.c)); }
    else if (u.kind === 'balloon') { if (!u.prop.alive) continue; scene.remove(u.b.mesh, u.b.line); u.prop.balloons = u.prop.balloons.filter(b => b !== u.b); }
    else if (u.kind === 'thruster') { if (!u.prop.alive) continue; u.t.part.mesh.remove(u.t.mesh); u.prop.thrusters = u.prop.thrusters.filter(t => t !== u.t); }
    sfx.undo(); toast('Undone');
    return;
  }
  toast('Nothing to undo');
}

// ---------- spawning from the menu ----------
function spawnFromMenu(id) {
  const a = aimPoint(18);
  const p = a.point.clone().addScaledVector(a.normal, 0.7);
  if (id === 'ragdoll') p.y = Math.max(p.y, a.point.y + 0.05);
  const prop = spawnProp(id, new CANNON.Vec3(p.x, p.y, p.z), yaw + Math.PI);
  if (prop) { sfx.spawn(); toast(`Spawned ${prop.def.name}`); }
  closeMenu();
}
function spawnFluidBlob(type, size = 1.5) {
  const a = aimPoint(18);
  const c = a.point.clone().addScaledVector(a.normal, size * 0.6 + 0.3);
  fluid.curBatch = ++fluid.curBatch > 0 ? fluid.curBatch : 1;
  const s = size / 2;
  const n = fluid.fillBox([c.x - s, c.y - s, c.z - s], [c.x + s, c.y + s, c.z + s], type, 0.05);
  undoStack.push({ kind: 'fluid', batch: fluid.curBatch });
  if (fluid.n >= maxParticles) fluid.n = Math.min(fluid.n, maxParticles);
  toast(`${FLUIDS[type].name} ×${n}`);
}

// ---------- HUD & menus ----------
const hud = {
  tool: $('#toolname'), hint: $('#hint'), count: $('#count'), toast: $('#toast'), thrust: $('#btn-thrust'),
  menu: $('#menu'), cross: $('#cross'), hurt: $('#hurt'), fps: $('#fps'), fly: $('#flybtns'),
};
function updateHud() {
  const t = TOOLS[toolIdx];
  let name = t.name, hint = t.hint;
  if (t.id === 'toolgun') { name += ` · ${TOOLMODES[modeIdx].icon} ${TOOLMODES[modeIdx].name}`; hint = TOOLMODES[modeIdx].hint; }
  if (t.id === 'hose') name += ` · ${FLUIDS[hoseFluid].name}`;
  hud.tool.textContent = name;
  hud.hint.textContent = isTouch ? hint : hint.replace(/FIRE/g, 'LMB').replace(/ALT/g, 'RMB');
  $('#btn-tool').textContent = ['🔵', '🟠', '🔧', '💧'][toolIdx];
  document.body.classList.toggle('physgun', t.id === 'physgun');
  hud.fly.style.display = noclip ? '' : 'none';
  $('#btn-noclip').classList.toggle('on', noclip);
}
let toastTimer = 0;
function toast(msg, ms = 1800) {
  hud.toast.textContent = msg; hud.toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => hud.toast.classList.remove('show'), ms);
}

let menuOpen = false, menuTab = 'props', waterTaps = 0;
function openMenu(tab) {
  menuOpen = true; if (tab) menuTab = tab;
  if (document.pointerLockElement) document.exitPointerLock();
  renderMenu();
  hud.menu.classList.add('open');
  input.fire = input.alt = false;
}
function closeMenu() { menuOpen = false; hud.menu.classList.remove('open'); }
function renderMenu() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === menuTab));
  const grid = $('#grid'); grid.innerHTML = '';
  const tile = (icon, label, fn, extra = '') => {
    const b = document.createElement('button'); b.className = 'tile ' + extra;
    b.innerHTML = `<span class="ic">${icon}</span><span class="lb">${label}</span>`;
    b.addEventListener('click', (e) => { e.stopPropagation(); unlockAudio(); fn(b); });
    grid.appendChild(b); return b;
  };
  const q = ($('#search').value || '').trim().toLowerCase();
  if (menuTab === 'props') {
    for (const p of PROPS) {
      if (p.secret && !(q && 'error missing ?'.includes(q))) continue;
      if (q && !p.name.toLowerCase().includes(q) && !(p.secret && 'error missing ?'.includes(q))) continue;
      tile(p.icon, p.name, () => spawnFromMenu(p.id), p.secret ? 'secret' : '');
    }
    if (q === 'moon') tile('🌕', 'Moon gravity', () => { setGravity(-1.62); toast('🌕 Moon gravity'); closeMenu(); }, 'secret');
    if (q === 'error' || q === '?') { /* shown above */ }
  } else if (menuTab === 'fluids') {
    FLUIDS.forEach((f, i) => {
      if (i === STONE) return;
      if (f.secret && !secrets.rainbow) return;
      const icons = ['💧', '🌋', '🟢', '🛢️', '🪨', '🌈'];
      tile(icons[i], f.name + (i === hoseFluid ? ' ✓' : ''), (el) => {
        hoseFluid = i; setTool(3);
        if (i === WATER && !secrets.rainbow) { waterTaps++; if (waterTaps >= 7) { secrets.rainbow = true; saveSecrets(); toast('🌈 You found Liquid Rainbow!', 3000); hoseFluid = RAINBOW; renderMenu(); updateHud(); return; } }
        closeMenu(); toast(`Hose: ${f.name}`);
      }, i === hoseFluid ? 'sel' : '');
    });
    const sep = document.createElement('div'); sep.className = 'sep'; sep.textContent = 'Spawn a blob where you aim'; grid.appendChild(sep);
    FLUIDS.forEach((f, i) => { if (i === STONE || (f.secret && !secrets.rainbow)) return; tile('🫧', `${f.name} blob`, () => { spawnFluidBlob(i); closeMenu(); }); });
    const sep2 = document.createElement('div'); sep2.className = 'sep'; sep2.textContent = 'Big stuff'; grid.appendChild(sep2);
    tile('🌊', 'Tsunami', () => { tsunami(); closeMenu(); });
    tile('🚿', 'Fill the roof tank', () => { fluid.curBatch = ++fluid.curBatch; fluid.fillBox([-15.5, 4, -7.5], [-10.5, 5.3, -2.5], hoseFluid === LAVA ? LAVA : WATER); undoStack.push({ kind: 'fluid', batch: fluid.curBatch }); closeMenu(); });
    tile('🏊', 'Refill pools', () => { fluid.removeBatch(-1); fillPools(); closeMenu(); });
    tile('🧽', 'Drain all fluids', () => { fluid.clear(); closeMenu(); toast('Drained'); });
    tile('🪨', 'Clear stone', () => { fluid.clear(STONE); closeMenu(); });
  } else if (menuTab === 'tools') {
    TOOLS.forEach((t, i) => tile(['🔵', '🟠', '🔧', '💧'][i], t.name, () => { setTool(i); closeMenu(); }, i === toolIdx ? 'sel' : ''));
    const sep = document.createElement('div'); sep.className = 'sep'; sep.textContent = 'Tool Gun modes'; grid.appendChild(sep);
    TOOLMODES.forEach((m, i) => tile(m.icon, m.name, () => { modeIdx = i; setTool(2); closeMenu(); }, (i === modeIdx && toolIdx === 2) ? 'sel' : ''));
  } else if (menuTab === 'world') {
    tile('🧹', 'Remove all props', () => { props.slice().forEach(p => removeProp(p, true)); closeMenu(); toast('Cleaned up'); });
    tile(noclip ? '🕊️' : '🚶', noclip ? 'Noclip: ON' : 'Noclip: OFF', () => { toggleNoclip(); renderMenu(); });
    tile('🌍', 'Earth gravity', () => { setGravity(-9.81); toast('Earth gravity'); });
    tile('🪐', 'Low gravity', () => { setGravity(-3); toast('Low gravity'); });
    tile('🐌', slowmo ? 'Slow-mo: ON' : 'Slow-mo: OFF', () => { slowmo = !slowmo; renderMenu(); });
    tile('❄', 'Freeze all props', () => { props.forEach(p => !p.frozen && freezeProp(p, true)); });
    tile('🔥', 'Unfreeze all', () => { props.forEach(p => p.frozen && p.emitter === undefined && freezeProp(p, false)); });
    tile('↩', 'Respawn me', () => { respawn('Respawned'); closeMenu(); });
    const sep = document.createElement('div'); sep.className = 'sep'; sep.textContent = 'Settings'; grid.appendChild(sep);
    for (const k of ['low', 'medium', 'high']) tile(k === 'low' ? '🥔' : k === 'medium' ? '📱' : '🚀', `Quality: ${k}` + (settings.quality === k ? ' ✓' : ''), () => { settings.quality = k; saveSettings(); applyQuality(); renderMenu(); }, settings.quality === k ? 'sel' : '');
    tile('🎚️', `Look speed ×${settings.sens.toFixed(1)}`, () => { settings.sens = settings.sens >= 2 ? 0.5 : +(settings.sens + 0.25).toFixed(2); saveSettings(); renderMenu(); });
    tile('↕', settings.invert ? 'Invert look: ON' : 'Invert look: OFF', () => { settings.invert = !settings.invert; saveSettings(); renderMenu(); });
    const cred = document.createElement('div'); cred.className = 'credits';
    cred.innerHTML = 'AMOD · made by <b id="budget">BudgetCutsModding</b> with Claude · three.js & cannon-es';
    grid.appendChild(cred);
    $('#budget').addEventListener('click', () => { budgetCuts = !budgetCuts; setGravity(budgetCuts ? -4.9 : -9.81); toast(budgetCuts ? '✂️ Budget cuts: gravity is now half price' : 'Gravity budget restored'); });
  }
}
let budgetCuts = false, slowmo = false;
function setGravity(g) { world.gravity.set(0, g, 0); fluid.gravity = g; props.forEach(p => p.parts.forEach(q => q.body.wakeUp())); }
function toggleNoclip() { noclip = !noclip; toast(noclip ? 'Noclip on 🕊️' : 'Noclip off'); if (!noclip) player.velocity.setZero(); updateHud(); }
function applyQuality() {
  Q = QUALITY[settings.quality];
  maxParticles = Q.particles;
  renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pixel));
  renderer.shadowMap.enabled = Q.shadows; sun.castShadow = Q.shadows;
  scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } });
  while (fluid.n > maxParticles) fluid.remove(fluid.n - 1);
  toast(`Quality: ${settings.quality} (${maxParticles} fluid particles)`);
}
function tsunami() {
  fluid.curBatch = ++fluid.curBatch;
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
  const c = new THREE.Vector3(player.position.x, 0, player.position.z).addScaledVector(dir, 9);
  const right = new THREE.Vector3(-dir.z, 0, dir.x);
  const budget = Math.max(0, maxParticles - fluid.n);
  let n = 0;
  for (let y = 0.3; y < 3.5 && n < budget; y += 0.25) for (let w = -4; w < 4 && n < budget; w += 0.25) for (let d = 0; d < 1.2 && n < budget; d += 0.25) {
    const p = c.clone().addScaledVector(right, w).addScaledVector(dir, d + 4); p.y = y;
    fluid.add(p.x, p.y, p.z, -dir.x * 7, 0, -dir.z * 7, WATER); n++;
  }
  undoStack.push({ kind: 'fluid', batch: fluid.curBatch });
  toast('🌊 Incoming!');
}

// ---------- input ----------
const keys = {};
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') closeMenu(); return; }
  keys[e.code] = true;
  if (e.code === 'KeyQ') { menuOpen ? closeMenu() : openMenu(); }
  if (e.code === 'KeyZ') undo();
  if (e.code === 'KeyV') toggleNoclip();
  if (e.code === 'KeyR') input.rotPressed = true;
  if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= 4) setTool(n - 1); }
  if (e.code === 'Escape' && menuOpen) closeMenu();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
const canvas = renderer.domElement;
canvas.addEventListener('mousedown', (e) => {
  if (isTouch || menuOpen) return;
  unlockAudio();
  if (!document.pointerLockElement) { canvas.requestPointerLock(); return; }
  if (e.button === 0) { input.fire = true; input.firePressed = true; }
  if (e.button === 2) { input.alt = true; input.altPressed = true; }
});
addEventListener('mouseup', (e) => { if (e.button === 0) input.fire = false; if (e.button === 2) input.alt = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  look(e.movementX * 0.0022, e.movementY * 0.0022);
});
addEventListener('wheel', (e) => { if (held) heldDist = Math.max(1.5, Math.min(60, heldDist - e.deltaY * 0.01)); }, { passive: true });
function look(dx, dy) {
  yaw -= dx * settings.sens;
  pitch -= dy * settings.sens * (settings.invert ? -1 : 1);
  pitch = Math.max(-1.55, Math.min(1.55, pitch));
}

// touch: left half = joystick, right half = look; buttons handle themselves
const joy = { id: null, ox: 0, oy: 0, el: $('#joy'), knob: $('#knob') };
const lookT = { id: null, x: 0, y: 0 };
function onTouchStart(e) {
  unlockAudio();
  if (menuOpen) return;
  for (const t of e.changedTouches) {
    if (t.target.closest('.btn,#menu,#topbar')) continue;
    if (t.clientX < innerWidth * 0.4 && joy.id === null) {
      joy.id = t.identifier; joy.ox = t.clientX; joy.oy = t.clientY;
      joy.el.style.left = t.clientX + 'px'; joy.el.style.top = t.clientY + 'px'; joy.el.classList.add('on');
    } else if (lookT.id === null) { lookT.id = t.identifier; lookT.x = t.clientX; lookT.y = t.clientY; }
  }
  e.preventDefault();
}
function onTouchMove(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) {
      let dx = t.clientX - joy.ox, dy = t.clientY - joy.oy;
      const m = Math.hypot(dx, dy), max = 55;
      if (m > max) { dx *= max / m; dy *= max / m; }
      joy.knob.style.transform = `translate(${dx}px,${dy}px)`;
      input.mx = dx / max; input.mz = dy / max;
    } else if (t.identifier === lookT.id) {
      look((t.clientX - lookT.x) * 0.0055, (t.clientY - lookT.y) * 0.0055);
      lookT.x = t.clientX; lookT.y = t.clientY;
    }
  }
  e.preventDefault();
}
function onTouchEnd(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) { joy.id = null; input.mx = input.mz = 0; joy.knob.style.transform = ''; joy.el.classList.remove('on'); }
    if (t.identifier === lookT.id) lookT.id = null;
  }
}
const gameEl = $('#game');
gameEl.addEventListener('touchstart', onTouchStart, { passive: false });
gameEl.addEventListener('touchmove', onTouchMove, { passive: false });
gameEl.addEventListener('touchend', onTouchEnd);
gameEl.addEventListener('touchcancel', onTouchEnd);

// on-screen buttons (also allow dragging the look while a button is held: buttons forward moves to look)
function holdButton(id, on, off) {
  const el = $(id);
  const down = (e) => {
    e.preventDefault(); e.stopPropagation(); unlockAudio(); el.classList.add('down'); on && on();
    if (e.changedTouches && e.changedTouches[0]) { const t = e.changedTouches[0]; el._tid = t.identifier; el._x = t.clientX; el._y = t.clientY; }
  };
  const move = (e) => {
    // dragging from FIRE also aims: handy for the physgun
    if (!e.changedTouches || (id !== '#btn-fire' && id !== '#btn-alt')) return;
    for (const t of e.changedTouches) if (t.identifier === el._tid) { look((t.clientX - el._x) * 0.0055, (t.clientY - el._y) * 0.0055); el._x = t.clientX; el._y = t.clientY; }
    e.preventDefault();
  };
  const up = (e) => { e.preventDefault(); el.classList.remove('down'); off && off(); };
  el.addEventListener('touchstart', down, { passive: false });
  el.addEventListener('touchmove', move, { passive: false });
  el.addEventListener('touchend', up, { passive: false });
  el.addEventListener('touchcancel', up, { passive: false });
  el.addEventListener('mousedown', (e) => { if (!isTouch) { down(e); } });
  el.addEventListener('mouseup', (e) => { if (!isTouch) { up(e); } });
}
holdButton('#btn-fire', () => { input.fire = true; input.firePressed = true; }, () => { input.fire = false; });
holdButton('#btn-alt', () => { input.alt = true; input.altPressed = true; }, () => { input.alt = false; });
holdButton('#btn-jump', () => { input.jump = true; }, () => { input.jump = false; });
holdButton('#btn-thrust', () => { input.thrust = input.thrustBtn = true; }, () => { input.thrust = input.thrustBtn = false; });
holdButton('#btn-up', () => { input.up = true; }, () => { input.up = false; });
holdButton('#btn-down', () => { input.down = true; }, () => { input.down = false; });
holdButton('#btn-pull', () => { input.pull = true; }, () => { input.pull = false; });
holdButton('#btn-push', () => { input.push = true; }, () => { input.push = false; });
holdButton('#btn-rot', () => { input.rotPressed = true; }, null);
holdButton('#btn-menu', () => openMenu(), null);
holdButton('#btn-undo', () => undo(), null);
holdButton('#btn-tool', () => setTool(toolIdx + 1), null);
holdButton('#btn-noclip', () => toggleNoclip(), null);
document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => { menuTab = b.dataset.tab; renderMenu(); }));
$('#closemenu').addEventListener('click', closeMenu);
$('#search').addEventListener('input', () => { menuTab = 'props'; renderMenu(); });
hud.menu.addEventListener('click', (e) => { if (e.target === hud.menu) closeMenu(); });

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// Android back button (called from the app)
window.amod = { handleBack() { if (menuOpen) { closeMenu(); return true; } openMenu(); return true; } };

// ---------- starting props ----------
function startScene() {
  spawnProp('crate', new CANNON.Vec3(-1.5, 0.6, -6), 0.3);
  spawnProp('drum', new CANNON.Vec3(1.2, 0.6, -5.5), 0);
  spawnProp('duck', new CANNON.Vec3(0, 0.6, -7), 0.8);
  spawnProp('boat', new CANNON.Vec3(4.5, 0.5, 2), 0.2);
  spawnProp('barrel', new CANNON.Vec3(10.5, 1.2, -3.8), 0);
  spawnProp('barrel', new CANNON.Vec3(-4, 0.5, 4), 0);
  spawnProp('melon', new CANNON.Vec3(-3, 0.3, 5), 0);
  spawnProp('ragdoll', new CANNON.Vec3(3, 0.05, 6), 2.2);
  for (let i = 0; i < 4; i++) spawnProp('smallcrate', new CANNON.Vec3(-6, 0.35 + i * 0.62, 1), i * 0.2);
  spawnProp('beachball', new CANNON.Vec3(1, 1, 3), 0);
  undoStack.length = 0;
}
startScene();
setTool(0);

// ---------- main loop ----------
let last = performance.now(), acc = 0, fpsAcc = 0, fpsN = 0, frameTime = 16, started = false;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { hud.fps.textContent = `${Math.round(fpsN / fpsAcc)} fps`; fpsAcc = 0; fpsN = 0; }
  if (!started) { renderer.render(scene, camera); return; }
  // movement keys
  if (!isTouch) {
    input.mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    input.mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
    input.jump = !!keys.Space; input.down = !!(keys.ControlLeft || keys.KeyC); input.thrust = !!keys.KeyE || input.thrustBtn;
    input.pull = !!keys.KeyF; input.push = !!keys.KeyG;
  }
  const scale = slowmo ? 0.3 : 1;
  acc += dt * scale;
  let steps = 0;
  while (acc >= STEP * scale && steps < 2) {
    const h = STEP;
    playerUpdate(h);
    toolUpdate(h);
    input.firePressed = input.altPressed = input.rotPressed = false;
    fluid.step(h * (slowmo ? 1 : 1), Q.substeps);
    propsUpdate(h);
    world.step(h);
    acc -= STEP * scale; steps++;
  }
  if (steps === 2) acc = 0;
  if (hurt > 1) respawn('🔥 You melted. Lava is hot, who knew.');
  hurt = Math.max(0, hurt - dt * 0.2);
  hud.hurt.style.opacity = Math.min(0.8, hurt);
  fluidEvents();
  syncMeshes();
  fire.update(dt); smoke.update(dt);
  // camera
  const eye = noclip ? 0.75 : 0.75 + 0.05 * Math.sin(now * 0.01) * Math.min(1, Math.hypot(player.velocity.x, player.velocity.z) / 6) * (grounded ? 1 : 0);
  camera.position.set(player.position.x, player.position.y + eye + 0.1, player.position.z);
  shake *= Math.exp(-5 * dt); kick *= Math.exp(-14 * dt);
  camera.rotation.set(pitch + kick + R(shake * 0.05), yaw + R(shake * 0.05), 0, 'YXZ');
  viewmodel.position.set(0.22, -0.22 + Math.sin(now * 0.008) * 0.004, -0.45 + kick * 0.6);
  viewmodel.userData.glow.material.emissiveIntensity = 1.2 + Math.sin(now * 0.006) * 0.4 + (input.fire ? 1 : 0);
  // underwater tint
  const camL = playerCol.level;
  const under = camL && camera.position.y < camL.top - 0.05 && camera.position.y > camL.bot;
  document.body.classList.toggle('under', !!under && camL.rho < 2000);
  document.body.classList.toggle('underlava', !!under && camL.rho >= 2000);
  sun.position.set(player.position.x + 30, 50, player.position.z + 20); sun.target.position.set(player.position.x, 0, player.position.z);
  drawFluid(now / 1000);
  hud.count.textContent = `💧 ${fluid.n}/${maxParticles} · 📦 ${props.length}`;
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

$('#start').addEventListener('click', () => {
  unlockAudio();
  $('#title').classList.add('gone');
  started = true; last = performance.now();
  if (isTouch && document.documentElement.requestFullscreen && !/AmodAndroid/.test(navigator.userAgent)) document.documentElement.requestFullscreen().catch(() => { });
  if (!isTouch) canvas.requestPointerLock();
  toast(isTouch ? 'Left side moves · right side looks · ☰ spawns stuff' : 'WASD move · mouse look · Q spawn menu · 1-4 tools · Z undo', 4000);
});
document.body.classList.toggle('touch', isTouch);
// for automated tests
window.__amod = { fluid, props, world, spawnProp, explode, setTool, input, player, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, get pitch() { return pitch; }, set pitch(v) { pitch = v; }, start: () => $('#start').click(), openMenu, closeMenu };
