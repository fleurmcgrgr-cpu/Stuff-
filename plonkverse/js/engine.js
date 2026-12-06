// Plonkverse engine: turns game JSON into a live 3D world with part behaviours.
import * as THREE from './three.module.min.js';

export const DEG = Math.PI / 180;
export const SHAPES = ['box', 'wedge', 'cyl', 'sphere'];
export const MATERIALS = ['plastic', 'neon', 'metal', 'glass', 'wood', 'ice'];
export const BEHAVIOURS = {
  none: 'Normal', spawn: 'Spawn point', kill: 'Kill brick', bounce: 'Bounce pad', checkpoint: 'Checkpoint',
  coin: 'Coin', win: 'Win pad', spin: 'Spinner', move: 'Mover', speed: 'Speed pad', ghost: 'No collide',
};
export const PALETTE = ['#f2f2f2', '#a3a2a5', '#4b4b55', '#1b1b22', '#e8433a', '#ff7a3d', '#f8c537', '#59e08a',
  '#2e9e5b', '#5ce1e6', '#3b7df0', '#7b4dff', '#ff5fb6', '#8b5a2b', '#d9b382', '#6fb8ff'];

let wedgeGeo = null;
function makeWedge() {
  if (wedgeGeo) return wedgeGeo;
  const w = .5, h = .5, d = .5;
  const A = [-w, -h, -d], B = [w, -h, -d], C = [w, -h, d], D = [-w, -h, d], E = [-w, h, -d], F = [w, h, -d];
  const tris = [A, B, C, A, C, D, A, E, F, A, F, B, D, C, F, D, F, E, A, D, E, B, F, C];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(tris.flatMap(v => [v[0] + .5, v[2] + .5 + v[1]]), 2));
  g.computeVertexNormals();
  return (wedgeGeo = g);
}
const geos = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(.5, .5, 1, 28),
  sphere: new THREE.SphereGeometry(.5, 28, 18),
};
const boxCache = new Map();
// boxes get their own UVs scaled to size so the tile texture stays crisp on big baseplates
export function geometryFor(t, s) {
  if (t === 'wedge') return makeWedge();
  if (t !== 'box' && geos[t]) return geos[t];
  if (!s) return geos.box;
  const key = s.join(',');
  if (boxCache.has(key)) return boxCache.get(key);
  const g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv;
  const dims = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]]; // per face: which size axes map to u,v
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * s[dims[f][0]] / 4, uv.getY(i) * s[dims[f][1]] / 4); }
  if (boxCache.size > 500) boxCache.clear();
  boxCache.set(key, g); return g;
}

const matCache = new Map();
export function materialFor(color, kind, behaviour) {
  const key = color + kind + (behaviour === 'kill' ? 'k' : '') + (behaviour === 'coin' ? 'c' : '');
  if (matCache.has(key)) return matCache.get(key);
  const c = new THREE.Color(color);
  let m;
  switch (kind) {
    case 'neon': m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.1, roughness: .4 }); break;
    case 'metal': m = new THREE.MeshStandardMaterial({ color: c, metalness: .85, roughness: .28 }); break;
    case 'glass': m = new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: .38, roughness: .05, metalness: .1, depthWrite: false }); break;
    case 'wood': m = new THREE.MeshStandardMaterial({ color: c, roughness: .9, map: woodTex() }); break;
    case 'ice': m = new THREE.MeshStandardMaterial({ color: c, roughness: .08, metalness: .15, transparent: true, opacity: .85 }); break;
    default: m = new THREE.MeshStandardMaterial({ color: c, roughness: .55, map: plasticTex() });
  }
  if (behaviour === 'kill') { m = m.clone(); m.emissive = new THREE.Color('#ff2a2a'); m.emissiveIntensity = .55; }
  if (behaviour === 'coin') { m = m.clone(); m.emissive = c.clone(); m.emissiveIntensity = .5; m.metalness = .6; }
  matCache.set(key, m);
  return m;
}

// subtle procedural textures (no image files needed)
let _plastic, _wood;
function plasticTex() {
  if (_plastic) return _plastic;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .05})`; g.fillRect(Math.random() * 64, Math.random() * 64, 2, 2); }
  g.strokeStyle = 'rgba(0,0,0,.10)'; g.lineWidth = 2; g.strokeRect(1, 1, 62, 62);
  _plastic = new THREE.CanvasTexture(cv); _plastic.colorSpace = THREE.SRGBColorSpace; _plastic.wrapS = _plastic.wrapT = THREE.RepeatWrapping;
  return _plastic;
}
function woodTex() {
  if (_wood) return _wood;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 3) { g.fillStyle = `rgba(80,40,0,${.05 + Math.random() * .12})`; g.fillRect(0, y + Math.sin(y) * 2, 128, 1 + Math.random() * 2); }
  _wood = new THREE.CanvasTexture(cv); _wood.colorSpace = THREE.SRGBColorSpace; _wood.wrapS = _wood.wrapT = THREE.RepeatWrapping;
  return _wood;
}

let uid = 1;
export function newId() { return 'p' + Date.now().toString(36) + (uid++).toString(36); }

export function defaultPart(over = {}) {
  return Object.assign({ id: newId(), t: 'box', p: [0, 2, 0], s: [4, 1, 4], ry: 0, c: '#a3a2a5', m: 'plastic', b: 'none', a: {} }, over);
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.parts = [];
    this.time = 0;
    this.game = null;
  }
  clear() {
    this.root.clear();
    this.parts = [];
    this.time = 0;
  }
  load(game, { editing = false } = {}) {
    this.clear();
    this.game = game;
    this.editing = editing;
    for (const d of game.parts) this.addPart(d);
    this.applySky(game.sky || '#8fd3ff');
  }
  applySky(sky) {
    const c = new THREE.Color(sky);
    this.scene.background = c;
    this.scene.fog = new THREE.Fog(c, 160, 520);
  }
  addPart(d) {
    const mesh = new THREE.Mesh(geometryFor(d.t, d.s), materialFor(d.c, d.m, d.b));
    mesh.castShadow = d.m !== 'glass';
    mesh.receiveShadow = true;
    mesh.userData.part = d;
    this.root.add(mesh);
    const P = { d, mesh, pos: new THREE.Vector3(...d.p), ry: (d.ry || 0) * DEG, prevPos: new THREE.Vector3(...d.p), prevRy: (d.ry || 0) * DEG, alive: true };
    this.syncMesh(P);
    this.parts.push(P);
    return P;
  }
  removePart(d) {
    const i = this.parts.findIndex(P => P.d === d);
    if (i >= 0) { this.root.remove(this.parts[i].mesh); this.parts.splice(i, 1); }
  }
  refreshPart(d) {
    const P = this.parts.find(P => P.d === d);
    if (!P) return;
    P.mesh.geometry = geometryFor(d.t, d.s);
    P.mesh.material = materialFor(d.c, d.m, d.b);
    P.pos.set(...d.p); P.ry = (d.ry || 0) * DEG;
    this.syncMesh(P);
  }
  syncMesh(P) {
    P.mesh.position.copy(P.pos);
    P.mesh.scale.set(...P.d.s);
    P.mesh.rotation.set(0, P.ry, 0);
    P.mesh.visible = P.alive;
  }
  reset() {
    this.time = 0;
    for (const P of this.parts) { P.alive = true; P.pos.set(...P.d.p); P.ry = (P.d.ry || 0) * DEG; this.syncMesh(P); }
  }
  // animate movers / spinners / coins
  update(dt) {
    this.time += dt;
    const t = this.time;
    for (const P of this.parts) {
      P.prevPos.copy(P.pos); P.prevRy = P.ry;
      const d = P.d, a = d.a || {};
      if (d.b === 'spin') P.ry = (d.ry || 0) * DEG + t * (a.speed ?? 1) * 1.6;
      else if (d.b === 'move') {
        const k = Math.sin(t * (a.speed ?? 1) * 1.2) * (a.dist ?? 8) * .5;
        P.pos.set(...d.p);
        P.pos[a.axis || 'x'] += k;
      } else if (d.b === 'coin') {
        P.ry = t * 2.5; P.mesh.position.y = d.p[1] + Math.sin(t * 3 + d.p[0]) * .25;
        P.mesh.rotation.y = P.ry; P.mesh.visible = P.alive; continue;
      } else continue;
      this.syncMesh(P);
    }
  }
  spawnPoint() {
    const sp = this.parts.find(P => P.d.b === 'spawn');
    if (sp) return new THREE.Vector3(sp.pos.x, sp.pos.y + sp.d.s[1] / 2 + .05, sp.pos.z);
    return new THREE.Vector3(0, 12, 0);
  }
}

// Lighting rig shared by every scene
export function makeLights(scene) {
  const hemi = new THREE.HemisphereLight('#dff3ff', '#5a4a6a', 1.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.1);
  sun.position.set(60, 120, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = sun.shadow.camera; s.left = s.bottom = -90; s.right = s.top = 90; s.near = 1; s.far = 400;
  sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);
  return { hemi, sun };
}

// Render a small thumbnail of a scene from a camera, returns a data URL
export function renderThumb(renderer, scene, cam, w = 320, h = 180) {
  const rt = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace });
  const oldAspect = cam.aspect; cam.aspect = w / h; cam.updateProjectionMatrix();
  renderer.setRenderTarget(rt); renderer.render(scene, cam);
  const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
  renderer.setRenderTarget(null); rt.dispose();
  cam.aspect = oldAspect; cam.updateProjectionMatrix();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  g.putImageData(img, 0, 0);
  return cv.toDataURL('image/jpeg', .7);
}
