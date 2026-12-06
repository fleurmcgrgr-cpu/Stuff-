// The "Plonkling" — Plonkverse's own avatar: round head, chunky body, floating mitten hands.
import * as THREE from './three.module.min.js';

export const AVATAR_OPTIONS = {
  body: ['classic', 'blocky', 'chunky', 'slim', 'tall', 'round', 'tiny'],
  face: ['smile', 'grin', 'happy', 'cool', 'wink', 'tongue', 'shock', 'angry', 'robot', 'sleepy', 'cat', 'derp'],
  hair: ['none', 'short', 'spiky', 'long', 'ponytail', 'bob', 'afro', 'curly', 'buns', 'mohawk'],
  shirtStyle: ['plain', 'stripes', 'logo', 'tie', 'hoodie'],
  jacket: ['none', 'zip', 'puffer', 'parka', 'leather'],
  hat: ['none', 'cap', 'tophat', 'crown', 'antenna', 'halo', 'cone', 'headphones', 'beanie', 'horns', 'party', 'chef', 'viking', 'flower'],
  back: ['none', 'backpack', 'cape', 'jetpack', 'wings'],
  secretHats: ['plonksun', 'pord'],
};
export const SKIN = ['#ffd9b8', '#f1c08f', '#c98d5b', '#8d5a3b', '#5a3825', '#ffe066', '#9cf29c', '#8ad7ff', '#d3a6ff', '#ff9ec7', '#c8c8d0'];
export const HAIR = ['#1b1b22', '#4a2f1d', '#8b5a2b', '#d9a35b', '#f5e07a', '#e8433a', '#ff7a3d', '#ff5fb6', '#7b4dff', '#3b7df0', '#5ce1e6', '#59e08a', '#f2f2f2'];
export const CLOTH = ['#e8433a', '#ff7a3d', '#f8c537', '#59e08a', '#2e9e5b', '#5ce1e6', '#3b7df0', '#7b4dff', '#ff5fb6', '#f2f2f2', '#4b4b55', '#1b1b22', '#8b5a2b'];

export function defaultAvatar() {
  return { name: 'Plonkling', skin: '#ffd9b8', shirt: '#3b7df0', pants: '#4b4b55', shoes: '#1b1b22', body: 'classic', face: 'smile', hat: 'none', hatColor: '#e8433a', back: 'none', hair: 'short', hairColor: '#4a2f1d', shirtStyle: 'plain', jacket: 'none', jacketColor: '#3b7df0', unlocked: [] };
}

const std = (c, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .6 }, extra));

function faceTexture(kind) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  const cx = 128, cy = 128; // front of the sphere sits at u = .25
  const ink = '#1b1b22';
  g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  const eye = (x, y, r = 9) => {
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, r * .8, r * 1.25, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * .25, y - r * .45, r * .28, 0, 7); g.fill(); g.fillStyle = ink;
  };
  const arc = (y, w, d) => { g.beginPath(); g.moveTo(cx - w, y); g.quadraticCurveTo(cx, y + d, cx + w, y); g.stroke(); };
  const brows = (tilt, y = cy - 40) => { g.lineWidth = 6; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 34, y - tilt * 6); g.lineTo(cx + s * 12, y + tilt * 6); g.stroke(); } g.lineWidth = 7; };
  const closed = (x, y) => { g.beginPath(); g.moveTo(x - 10, y + 4); g.quadraticCurveTo(x, y - 10, x + 10, y + 4); g.stroke(); };
  // open D-shaped mouth; teeth and tongue are clipped to it so nothing pokes out
  const openMouth = (w, depth, teeth, tongue) => {
    const y0 = cy + 8;
    g.save(); g.beginPath(); g.moveTo(cx - w, y0); g.quadraticCurveTo(cx, y0 + depth * 2, cx + w, y0); g.closePath();
    g.fillStyle = '#5a1a24'; g.fill(); g.clip();
    if (teeth) { g.fillStyle = '#fff'; g.fillRect(cx - w, y0 - 2, w * 2, 10); }
    if (tongue) { g.fillStyle = '#ff6b8a'; g.beginPath(); g.ellipse(cx, y0 + depth * 1.05, w * .55, depth * .45, 0, 0, 7); g.fill(); }
    g.restore();
    g.lineWidth = 5; g.strokeStyle = ink; g.beginPath(); g.moveTo(cx - w, y0); g.quadraticCurveTo(cx, y0 + depth * 2, cx + w, y0); g.closePath(); g.stroke(); g.lineWidth = 7;
  };
  switch (kind) {
    case 'grin': eye(cx - 22, cy - 14); eye(cx + 22, cy - 14); openMouth(28, 18, true, true); break;
    case 'happy': closed(cx - 22, cy - 12); closed(cx + 22, cy - 12); openMouth(22, 14, false, true); break;
    case 'tongue': eye(cx - 22, cy - 14); closed(cx + 22, cy - 12); arc(cy + 12, 22, 10);
      g.fillStyle = '#ff6b8a'; g.beginPath(); g.ellipse(cx + 6, cy + 28, 11, 14, 0, 0, 7); g.fill(); g.lineWidth = 3; g.stroke(); g.lineWidth = 7; break;
    case 'angry': eye(cx - 22, cy - 12, 8); eye(cx + 22, cy - 12, 8); brows(-1, cy - 34); arc(cy + 22, 18, -10); break;
    case 'cool': g.fillRect(cx - 44, cy - 26, 38, 20); g.fillRect(cx + 6, cy - 26, 38, 20); g.fillRect(cx - 8, cy - 22, 16, 5);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(cx - 38, cy - 22, 10, 5); g.fillRect(cx + 12, cy - 22, 10, 5);
      g.fillStyle = ink; g.beginPath(); g.moveTo(cx - 16, cy + 16); g.quadraticCurveTo(cx + 4, cy + 26, cx + 22, cy + 10); g.stroke(); break;
    case 'wink': eye(cx - 22, cy - 14); g.beginPath(); g.moveTo(cx + 12, cy - 14); g.lineTo(cx + 34, cy - 12); g.stroke(); arc(cy + 12, 24, 20); break;
    case 'shock': eye(cx - 22, cy - 16, 11); eye(cx + 22, cy - 16, 11); brows(1, cy - 44);
      g.fillStyle = '#5a1a24'; g.beginPath(); g.ellipse(cx, cy + 22, 11, 15, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 5; g.stroke(); g.lineWidth = 7; break;
    case 'robot': g.fillStyle = '#5ce1e6'; g.fillRect(cx - 38, cy - 26, 26, 18); g.fillRect(cx + 12, cy - 26, 26, 18);
      g.fillStyle = ink; for (let i = 0; i < 5; i++) g.fillRect(cx - 30 + i * 13, cy + 12, 8, 12); break;
    case 'sleepy': g.beginPath(); g.moveTo(cx - 34, cy - 12); g.lineTo(cx - 12, cy - 12); g.moveTo(cx + 12, cy - 12); g.lineTo(cx + 34, cy - 12); g.stroke();
      g.beginPath(); g.ellipse(cx, cy + 18, 7, 9, 0, 0, Math.PI * 2); g.fill();
      g.font = 'bold 26px sans-serif'; g.fillText('z', cx + 44, cy - 30); break;
    case 'cat': eye(cx - 22, cy - 14); eye(cx + 22, cy - 14);
      g.beginPath(); g.moveTo(cx - 20, cy + 12); g.quadraticCurveTo(cx - 10, cy + 24, cx, cy + 12); g.quadraticCurveTo(cx + 10, cy + 24, cx + 20, cy + 12); g.stroke();
      g.lineWidth = 3; for (const s of [-1, 1]) for (const k of [-6, 4]) { g.beginPath(); g.moveTo(cx + s * 32, cy + 8 + k); g.lineTo(cx + s * 60, cy + 4 + k * 1.6); g.stroke(); } g.lineWidth = 7; break;
    case 'derp': eye(cx - 24, cy - 10, 13); eye(cx + 20, cy - 20, 6); arc(cy + 16, 22, -8); break;
    default: eye(cx - 22, cy - 14); eye(cx + 22, cy - 14); arc(cy + 12, 24, 22);
  }
  if (kind !== 'robot' && kind !== 'cool') { g.fillStyle = 'rgba(255,120,140,.35)'; g.beginPath(); g.ellipse(cx - 46, cy + 8, 12, 7, 0, 0, 7); g.ellipse(cx + 46, cy + 8, 12, 7, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function shirtTexture(style, color, boxy) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 256, 256);
  const dark = 'rgba(0,0,0,.28)', light = 'rgba(255,255,255,.75)';
  // front of a capsule/lathe is at u = 0 (and wraps to u = 1), so front art is drawn at both edges
  const front = f => { if (boxy) f(128); else { f(0); f(256); } };
  if (style === 'stripes') { g.fillStyle = light; for (let y = 20; y < 256; y += 44) g.fillRect(0, y, 256, 16); }
  if (style === 'logo') front(x => {
    g.save(); g.translate(x, 120); g.rotate(.2);
    const gr = g.createLinearGradient(-24, -24, 24, 24); gr.addColorStop(0, '#ff7a3d'); gr.addColorStop(.5, '#5ce1e6'); gr.addColorStop(1, '#b36bff');
    g.fillStyle = gr; g.beginPath(); g.roundRect(-24, -24, 48, 48, 12); g.fill(); g.restore();
  });
  if (style === 'tie') front(x => {
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(x - 30, 40); g.lineTo(x + 30, 40); g.lineTo(x + 14, 230); g.lineTo(x - 14, 230); g.fill();
    g.fillStyle = '#e8433a'; g.beginPath(); g.moveTo(x - 8, 50); g.lineTo(x + 8, 50); g.lineTo(x + 13, 190); g.lineTo(x, 214); g.lineTo(x - 13, 190); g.fill();
  });
  if (style === 'hoodie') {
    front(x => { g.fillStyle = dark; g.beginPath(); g.roundRect(x - 40, 150, 80, 50, 14); g.fill(); g.strokeStyle = light; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 10, 40); g.lineTo(x - 12, 110); g.moveTo(x + 10, 40); g.lineTo(x + 12, 110); g.stroke(); });
    g.fillStyle = dark; g.fillRect(0, 236, 256, 20);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function jacketTexture(kind, color, boxy) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 256, 256);
  const dark = 'rgba(0,0,0,.22)', shine = 'rgba(255,255,255,.14)';
  if (kind === 'leather') {
    const front2 = f => { if (boxy) f(128); else { f(0); f(256); } };
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; g.fillRect(Math.random() * 256, Math.random() * 256, 3, 2); }
    front2(x => {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(x - 40, 0); g.lineTo(x - 4, 0); g.lineTo(x + 30, 90); g.lineTo(x + 6, 90); g.fill(); // lapel
      g.strokeStyle = '#d8d8e0'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 20, 10); g.lineTo(x + 18, 120); g.lineTo(x + 18, 256); g.stroke(); // diagonal zip
      g.fillStyle = '#d8d8e0'; g.fillRect(x - 60, 150, 26, 4); g.fillRect(x + 40, 150, 26, 4); // pocket zips
    });
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 232, 256, 24); // waistband
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  if (kind !== 'zip') for (let y = 0; y < 256; y += kind === 'puffer' ? 42 : 64) { g.fillStyle = dark; g.fillRect(0, y, 256, 5); g.fillStyle = shine; g.fillRect(0, y + 10, 256, 10); }
  const front = f => { if (boxy) f(128); else { f(0); f(256); } };
  front(x => {
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x - 3, 0, 6, 256);           // zip
    g.fillStyle = '#d8d8e0'; g.fillRect(x - 5, 30, 10, 16);                  // zip pull
    g.fillStyle = dark; g.fillRect(x - 70, 160, 46, 8); g.fillRect(x + 24, 160, 46, 8); // pockets
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Hood that covers most of the face, leaving a window for the eyes
function buildHood(color, blocky) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: .9, side: THREE.DoubleSide });
  const fur = new THREE.MeshStandardMaterial({ color: '#efe6d6', roughness: 1 });
  if (blocky) {
    const B = (w, h, d, x, y, z, mat = m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); g.add(o); };
    B(2.0, .22, 2.0, 0, 1.0, 0); B(2.0, 2.2, .22, 0, -.05, -1.0); B(.22, 2.2, 2.0, -1.0, -.05, 0); B(.22, 2.2, 2.0, 1.0, -.05, 0);
    // front plate around an eye window (x ±.5, y 0..+.42) — mouth stays hidden
    B(2.0, .58, .2, 0, .71, .98); B(2.0, 1.15, .2, 0, -.575, .98); B(.5, .42, .2, -.75, .21, .98); B(.5, .42, .2, .75, .21, .98);
    B(1.1, .1, .12, 0, .44, 1.1, fur); B(1.1, .1, .12, 0, -.02, 1.1, fur); B(.1, .56, .12, -.55, .21, 1.1, fur); B(.1, .56, .12, .55, .21, 1.1, fur);
    return g;
  }
  // round head: a sphere with an oval hole cut out via an alpha map (front of sphere is u = .25)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 256);
  c.fillStyle = '#000'; c.beginPath(); c.ellipse(128, 112, 46, 24, 0, 0, Math.PI * 2); c.fill();
  const alpha = new THREE.CanvasTexture(cv);
  const hm = new THREE.MeshStandardMaterial({ color, roughness: .9, side: THREE.DoubleSide, alphaMap: alpha, alphaTest: .5 });
  const hood = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), hm); hood.scale.set(1.16, 1.08, 1.12); hood.position.y = -.04; g.add(hood);
  // fur trim around the window
  const trim = new THREE.Mesh(new THREE.TorusGeometry(.5, .08, 10, 32), fur);
  trim.scale.set(1.0, .55, 1); trim.position.set(0, .14, 1.04); trim.rotation.x = -.15; g.add(trim);
  return g;
}

// Hair sits inside the head group (head centre = origin, radius ~0.95; blocky heads are a 1.5 cube)
function buildHair(style, color, blocky) {
  const g = new THREE.Group();
  if (!style || style === 'none') return g;
  const m = new THREE.MeshStandardMaterial({ color, roughness: .85, side: THREE.DoubleSide });
  const add = (geo, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, 0, rz); g.add(o); return o; };
  if (blocky) {
    const B = (w, h, d, x, y, z) => add(new THREE.BoxGeometry(w, h, d), x, y, z);
    const cap = () => { B(1.62, .34, 1.62, 0, .7, 0); B(1.62, .9, .22, 0, .3, -.72); B(.18, .5, 1.62, -.72, .45, 0); B(.18, .5, 1.62, .72, .45, 0); B(1.62, .2, .3, 0, .62, .68); };
    switch (style) {
      case 'short': cap(); break;
      case 'spiky': cap(); for (let i = 0; i < 6; i++) { const c = add(new THREE.ConeGeometry(.28, .55, 4), -.55 + (i % 3) * .55, 1.05, i < 3 ? .3 : -.35); c.rotation.y = Math.PI / 4; } break;
      case 'long': cap(); B(1.62, 1.9, .26, 0, -.25, -.74); B(.2, 1.5, .7, -.74, -.2, -.35); B(.2, 1.5, .7, .74, -.2, -.35); break;
      case 'ponytail': cap(); B(.45, .45, .45, 0, .45, -1.0); B(.35, 1.1, .35, 0, -.25, -1.05); break;
      case 'bob': cap(); B(1.66, 1.05, 1.0, 0, .1, -.34); B(.22, 1.05, 1.62, -.76, .1, .05); B(.22, 1.05, 1.62, .76, .1, .05); break;
      case 'afro': B(2.2, 1.25, 2.0, 0, .85, -.25); B(2.2, 1.3, .6, 0, .1, -.95); break;
      case 'curly': cap(); for (let i = 0; i < 14; i++) B(.4, .4, .4, -.65 + (i % 5) * .33, .85 + (i % 2) * .1, .55 - Math.floor(i / 5) * .55); break;
      case 'buns': cap(); B(.6, .6, .6, -.55, 1.1, -.1); B(.6, .6, .6, .55, 1.1, -.1); break;
      case 'mohawk': B(.34, .7, 1.7, 0, 1.0, -.05); break;
    }
    return g;
  }
  const capGeo = len => new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, len);
  const cap = (len = Math.PI * .42, tilt = .38, r = 1.02) => { const c = add(capGeo(len), 0, .02, 0, 1.05 * r, .96 * r, 1.03 * r, -tilt); return c; };
  switch (style) {
    case 'short': cap(); break;
    case 'spiky': cap(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = i ? .5 : 0; add(new THREE.ConeGeometry(.2, .6, 8), Math.cos(a) * rr, .98 - rr * .25, Math.sin(a) * rr - .15, 1, 1, 1, -Math.sin(a) * .5 * (rr ? 1 : 0), Math.cos(a) * .5 * (rr ? -1 : 0)); } break;
    case 'long': cap(); add(new THREE.CylinderGeometry(1.0, 1.15, 1.9, 28, 1, true, Math.PI * .38, Math.PI * 1.24), 0, -.75, -.03); break;
    case 'ponytail': cap(); add(new THREE.SphereGeometry(.32, 14, 10), 0, .45, -1.02); add(new THREE.CapsuleGeometry(.22, .9, 6, 12), 0, -.25, -1.18, 1, 1, 1, .25); break;
    case 'bob': cap(Math.PI * .5, .3, 1.04); add(new THREE.CylinderGeometry(1.06, 1.14, 1.05, 28, 1, true, Math.PI * .3, Math.PI * 1.4), 0, -.35, 0); break;
    case 'afro': add(new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * .62), 0, .1, -.12, 1.42, 1.3, 1.35, -.55); break;
    case 'curly': cap(); for (let i = 0; i < 22; i++) { const a = i * 2.4, k = (i / 22) * .9 + .1; const y = Math.cos(k * 1.35), r = Math.sin(k * 1.35); const p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 1.0 - .1); if (p.z > .35 && p.y < .75) continue; add(new THREE.SphereGeometry(.26, 10, 8), p.x * 1.05, p.y * 1.0 + .02, p.z * 1.05); } break;
    case 'buns': cap(); add(new THREE.SphereGeometry(.38, 16, 12), -.6, .82, -.15); add(new THREE.SphereGeometry(.38, 16, 12), .6, .82, -.15); break;
    case 'mohawk': for (let i = 0; i < 6; i++) { const a = -.5 + i * .3; add(new THREE.ConeGeometry(.14, .7, 4), 0, Math.cos(a) * 1.05 + .15, -Math.sin(a) * 1.05 - .1, .6, 1, 2.2, -a); } break;
  }
  return g;
}

function buildHat(kind, color) {
  const g = new THREE.Group();
  const m = std(color);
  switch (kind) {
    case 'cap': {
      const top = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m); top.scale.set(1, .6, 1);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, .07, 24, 1, false, -Math.PI / 2, Math.PI), m);
      brim.position.set(0, 0, .55); brim.scale.set(1, 1, 1.1);
      g.add(top, brim); g.position.y = .35; break;
    }
    case 'tophat': {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, .1, 28), m);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(.7, .75, 1.3, 28), m); tube.position.y = .65;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(.76, .76, .22, 28), std('#1b1b22')); band.position.y = .18;
      g.add(brim, tube, band); g.position.y = .75; break;
    }
    case 'crown': {
      const gold = std('#f8c537', { metalness: .8, roughness: .25 });
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, .4, 24, 1, true), gold); ring.material.side = THREE.DoubleSide;
      g.add(ring);
      for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(.17, .45, 8), gold); const a = i / 6 * Math.PI * 2; s.position.set(Math.sin(a) * .66, .4, Math.cos(a) * .66); g.add(s); }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.14), std(color, { emissive: new THREE.Color(color), emissiveIntensity: .6 })); gem.position.set(0, 0, .74); g.add(gem);
      g.position.y = .85; break;
    }
    case 'antenna': {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 8), std('#4b4b55')); stick.position.y = .5;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 10), std(color, { emissive: new THREE.Color(color), emissiveIntensity: 1.2 })); ball.position.y = 1.05;
      g.add(stick, ball); g.position.y = .8; break;
    }
    case 'halo': {
      const t = new THREE.Mesh(new THREE.TorusGeometry(.6, .08, 10, 32), std('#fff6b0', { emissive: new THREE.Color('#ffe066'), emissiveIntensity: 1.5 }));
      t.rotation.x = Math.PI / 2; g.add(t); g.position.y = 1.45; g.userData.bob = true; break;
    }
    case 'cone': {
      const c = new THREE.Mesh(new THREE.ConeGeometry(.75, 1.6, 24), std('#ff7a3d'));
      const s = new THREE.Mesh(new THREE.CylinderGeometry(.42, .52, .28, 24), std('#ffffff')); s.position.y = .1;
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, .1, 1.6), std('#ff7a3d')); base.position.y = -.78;
      g.add(c, s, base); g.position.y = 1.35; break;
    }
    case 'headphones': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(.98, .08, 8, 24, Math.PI), m);
      g.add(band);
      for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .25, 20), std('#1b1b22')); cup.rotation.z = Math.PI / 2; cup.position.set(s * .98, 0, 0); g.add(cup); }
      g.position.y = .05; break;
    }
    case 'beanie': {
      const top = new THREE.Mesh(new THREE.SphereGeometry(.98, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m); top.scale.set(1, .8, 1);
      const roll = new THREE.Mesh(new THREE.TorusGeometry(.95, .14, 10, 28), m); roll.rotation.x = Math.PI / 2;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 8), std('#ffffff')); pom.position.y = .82;
      g.add(top, roll, pom); g.position.y = .2; break;
    }
    case 'horns': {
      for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.16, .7, 12), m); h.position.set(s * .5, .25, 0); h.rotation.z = -s * .45; g.add(h); }
      g.position.y = .7; break;
    }
    case 'party': {
      const c = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.2, 24), std(color)); c.position.y = .5;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), std('#f8c537')); pom.position.y = 1.12;
      for (let i = 0; i < 3; i++) { const band = new THREE.Mesh(new THREE.TorusGeometry(.4 - i * .12, .03, 6, 24), std('#ffffff')); band.rotation.x = Math.PI / 2; band.position.y = .15 + i * .3; g.add(band); }
      g.add(c, pom); g.position.set(.15, .85, 0); g.rotation.z = -.15; break;
    }
    case 'chef': {
      const white = std('#f7f7f2');
      const band = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, .35, 24), white);
      g.add(band);
      for (let i = 0; i < 5; i++) { const puff = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), white); const a = i / 5 * Math.PI * 2; puff.position.set(Math.cos(a) * .35, .5, Math.sin(a) * .35); g.add(puff); }
      const top = new THREE.Mesh(new THREE.SphereGeometry(.45, 14, 10), white); top.position.y = .7; g.add(top);
      g.position.y = .8; break;
    }
    case 'viking': {
      const helm = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std('#a3a2a5', { metalness: .7, roughness: .35 })); helm.scale.set(1.04, .7, 1.02);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, .07, 8, 28), std('#8b5a2b')); rim.rotation.x = Math.PI / 2;
      g.add(helm, rim);
      for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.15, .8, 10), std('#f2ead8')); h.position.set(s * .95, .35, 0); h.rotation.z = -s * 1.0; g.add(h); }
      g.position.y = .3; break;
    }
    case 'flower': {
      const center = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), std('#f8c537')); g.add(center);
      for (let i = 0; i < 6; i++) { const pet = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), std(color)); const a = i / 6 * Math.PI * 2; pet.position.set(Math.cos(a) * .2, Math.sin(a) * .2, 0); pet.scale.set(1.2, .8, .5); g.add(pet); }
      g.position.set(.6, .55, .55); g.rotation.y = .7; break;
    }
    case 'plonksun': { // secret
      const sun = new THREE.Mesh(new THREE.IcosahedronGeometry(.45, 1), std('#ffcc33', { emissive: new THREE.Color('#ff9900'), emissiveIntensity: 1.6, flatShading: true }));
      g.add(sun);
      for (let i = 0; i < 10; i++) { const r = new THREE.Mesh(new THREE.ConeGeometry(.08, .4, 6), sun.material); const a = i / 10 * Math.PI * 2; r.position.set(Math.cos(a) * .68, Math.sin(a) * .68, 0); r.rotation.z = a - Math.PI / 2; g.add(r); }
      g.position.y = 1.7; g.userData.spin = true; break;
    }
    case 'pord': { // secret: the third temperature
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 1.6, 12), std('#ffffff', { transparent: true, opacity: .5 }));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.24, 14, 10), std('#7b4dff', { emissive: new THREE.Color('#7b4dff'), emissiveIntensity: 1 })); bulb.position.y = -.8;
      const liquid = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.1, 8), bulb.material); liquid.position.y = -.3;
      g.add(glass, bulb, liquid); g.position.set(.35, 1.4, 0); g.rotation.z = -.35; break;
    }
  }
  return g;
}

function buildBack(kind, color) {
  const g = new THREE.Group();
  switch (kind) {
    case 'backpack': {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, .5), std(color)); b.position.set(0, 0, -.72);
      const p = new THREE.Mesh(new THREE.BoxGeometry(.7, .4, .2), std('#1b1b22')); p.position.set(0, -.2, -1.0);
      g.add(b, p); break;
    }
    case 'cape': {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.0, 1, 4), std(color, { side: THREE.DoubleSide }));
      c.position.set(0, -.5, -.62); c.rotation.x = .12; g.add(c); g.userData.cape = c; break;
    }
    case 'jetpack': {
      for (const s of [-1, 1]) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, 1.0, 14), std('#a3a2a5', { metalness: .7, roughness: .3 })); t.position.set(s * .3, 0, -.75); g.add(t);
        const f = new THREE.Mesh(new THREE.ConeGeometry(.2, .55, 10), std('#ff7a3d', { emissive: new THREE.Color('#ff5500'), emissiveIntensity: 2, transparent: true, opacity: .85 }));
        f.rotation.x = Math.PI; f.position.set(s * .3, -.78, -.75); g.add(f); (g.userData.flames ||= []).push(f);
      }
      break;
    }
    case 'wings': {
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.CircleGeometry(.9, 3), std('#ffffff', { side: THREE.DoubleSide, transparent: true, opacity: .9 }));
        w.scale.set(1.3, .7, 1); w.position.set(s * .85, .2, -.65); w.rotation.y = s * .5; g.add(w); (g.userData.wings ||= []).push(w);
      }
      break;
    }
  }
  return g;
}

export function buildAvatar(cfg) {
  cfg = Object.assign(defaultAvatar(), cfg || {});
  const root = new THREE.Group();
  const rig = new THREE.Group(); root.add(rig);
  const skin = std(cfg.skin), pants = std(cfg.pants), shoes = std(cfg.shoes || '#1b1b22');
  const shirt = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .65, map: shirtTexture(cfg.shirtStyle, cfg.shirt, cfg.body === 'blocky') });
  const legs = [], hands = [], arms = [];
  let head, headY, bodyY;

  if (cfg.body === 'blocky') {
    // Plonk-style blocky: big chunky head, stubby body and legs, floating cube hands (not long arms)
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(s * .36, 1.15, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.6, .95, .62), pants); leg.position.y = -.45;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(.72, .32, .9), shoes); shoe.position.set(0, -.98, .1);
      pivot.add(leg, shoe); rig.add(pivot); legs.push(pivot);
    }
    bodyY = 1.85;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.35, .9), shirt); torso.position.y = bodyY; rig.add(torso);
    if (cfg.jacket && cfg.jacket !== 'none') {
      const puff = cfg.jacket === 'zip' || cfg.jacket === 'leather' ? 1.05 : 1.12;
      const jk = new THREE.Mesh(torso.geometry, new THREE.MeshStandardMaterial({ color: '#fff', roughness: cfg.jacket === 'leather' ? .32 : .85, metalness: cfg.jacket === 'leather' ? .15 : 0, map: jacketTexture(cfg.jacket, cfg.jacketColor || '#3b7df0', true) }));
      jk.position.copy(torso.position); jk.scale.set(puff, cfg.jacket === 'parka' ? 1.1 : 1.02, puff); rig.add(jk);
    }
    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.5, .18, .95), pants); belt.position.y = bodyY - .62; rig.add(belt);
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(.46, .46, .46), skin); h.rotation.y = s * .3;
      h.userData.base = new THREE.Vector3(s * 1.08, bodyY - .1, .1); h.position.copy(h.userData.base);
      rig.add(h); hands.push(h);
    }
    headY = 3.45;
    head = new THREE.Group(); head.position.y = headY; rig.add(head);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), skin));
    const ft = faceTexture(cfg.face); ft.repeat.set(.36, .72); ft.offset.set(.07, .14);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshStandardMaterial({ map: ft, transparent: true, roughness: .6 }));
    face.position.z = .852; head.add(face);
  } else {
    const B = { classic: [1, 1, 1], chunky: [1.25, .95, 1.15], slim: [.78, 1.08, .8], tall: [.92, 1.18, .95], round: [1.45, .8, 1.3], tiny: [.85, .78, .85] }[cfg.body] || [1, 1, 1];
    const [bw, bh] = B;
    const legLen = .75 * bh, legY = .42 + legLen / 2;
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(s * .36 * Math.min(bw, 1.15), legY + legLen / 2, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.3 * Math.min(bw, 1.1), legLen, 6, 12), pants); leg.position.y = -legLen / 2 - .05;
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(.36 * Math.min(bw, 1.1), 14, 10), shoes); shoe.scale.set(1, .62, 1.35); shoe.position.set(0, -legLen - .2, .1);
      pivot.add(leg, shoe); rig.add(pivot); legs.push(pivot);
    }
    const bodyH = .95 * bh;
    bodyY = legY + legLen / 2 + bodyH / 2 + .25;
    let body;
    if (cfg.body === 'round') { body = new THREE.Mesh(new THREE.SphereGeometry(.95, 28, 20), shirt); body.scale.set(1.05, 1, .92); bodyY += .1; }
    else { body = new THREE.Mesh(new THREE.CapsuleGeometry(.62 * bw, bodyH, 8, 18), shirt); body.scale.z = .82; }
    body.position.y = bodyY; rig.add(body);
    if (cfg.jacket && cfg.jacket !== 'none') {
      const puff = cfg.jacket === 'zip' || cfg.jacket === 'leather' ? 1.06 : 1.13;
      const jk = new THREE.Mesh(body.geometry, new THREE.MeshStandardMaterial({ color: '#fff', roughness: cfg.jacket === 'leather' ? .32 : .85, metalness: cfg.jacket === 'leather' ? .15 : 0, map: jacketTexture(cfg.jacket, cfg.jacketColor || '#3b7df0', false) }));
      jk.position.copy(body.position); jk.scale.copy(body.scale).multiply(new THREE.Vector3(puff, cfg.jacket === 'parka' ? 1.08 : 1.02, puff)); rig.add(jk);
    }
    if (cfg.body !== 'round') { const belt = new THREE.Mesh(new THREE.CylinderGeometry(.63 * bw, .63 * bw, .16, 20), pants); belt.scale.z = .82; belt.position.y = bodyY - bodyH / 2 - .02; rig.add(belt); }
    headY = bodyY + (cfg.body === 'round' ? .95 : bodyH / 2 + .62) + .85;
    head = new THREE.Group(); head.position.y = headY; rig.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(.95, 32, 20), skin); skull.scale.set(1.05, .95, 1); head.add(skull);
    const face = new THREE.Mesh(new THREE.SphereGeometry(.955, 32, 20), new THREE.MeshStandardMaterial({ map: faceTexture(cfg.face), transparent: true, roughness: .6, depthWrite: false }));
    face.scale.copy(skull.scale); head.add(face);
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(.3 * Math.min(bw, 1.2), 16, 12), skin); h.scale.set(1, 1.1, 1);
      h.userData.base = new THREE.Vector3(s * ((cfg.body === 'round' ? 1.05 : .95 * bw) + .22), bodyY - .15, .1); h.position.copy(h.userData.base);
      rig.add(h); hands.push(h);
    }
  }
  const parka = cfg.jacket === 'parka';
  const hairG = buildHair(parka ? 'none' : cfg.hair, cfg.hairColor || '#4a2f1d', cfg.body === 'blocky');
  if (parka) head.add(buildHood(cfg.jacketColor || '#3b7df0', cfg.body === 'blocky'));
  if (cfg.body === 'blocky') hairG.scale.setScalar(1.7 / 1.5);
  head.add(hairG);
  if (cfg.hat && cfg.hat !== 'none') {
    const hat = buildHat(cfg.hat, cfg.hatColor || '#e8433a');
    if (parka) hat.position.y += .2;
    else if (cfg.hair && cfg.hair !== 'none') hat.position.y += (cfg.hair === 'afro' ? .45 : .08);
    if (cfg.body === 'blocky') { hat.scale.setScalar(1.15); hat.position.y += .12; }
    head.add(hat);
  }
  const back = buildBack(cfg.back, cfg.shirt === '#1b1b22' ? '#e8433a' : cfg.hatColor || '#e8433a');
  back.position.y = bodyY; if (cfg.body === 'blocky') back.position.z = .05; rig.add(back);

  rig.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  root.userData = { rig, legs, hands, arms, head, back, height: headY + 1, bodyY, t: 0 };
  return root;
}

// speed: 0..1 walking amount; air: airborne flag
export function animateAvatar(av, dt, speed, air) {
  const u = av.userData; u.t += dt * (4 + speed * 8);
  const sw = air ? .6 : Math.sin(u.t) * .8 * speed;
  u.legs[0].rotation.x = sw; u.legs[1].rotation.x = -sw;
  u.arms.forEach((a, i) => { a.rotation.x = air ? -2.6 : (i ? sw : -sw) * .9; a.rotation.z = (i ? 1 : -1) * (air ? .2 : .04); });
  u.hands.forEach((h, i) => {
    const s = i ? 1 : -1;
    h.position.copy(h.userData.base);
    h.position.z += (i ? sw : -sw) * .55;
    h.position.y += Math.sin(u.t * .5 + i) * .08 + (air ? .9 : 0);
    if (air) h.position.x += s * .25;
  });
  u.rig.position.y = air ? 0 : Math.abs(Math.sin(u.t)) * .12 * speed;
  u.head.rotation.z = Math.sin(u.t * .5) * .04;
  u.head.children.forEach(c => { if (c.userData.spin) c.rotation.z += dt * 1.5; if (c.userData.bob) c.position.y = (c.userData.baseY ??= c.position.y) + Math.sin(u.t * .4) * .06; });
  const b = u.back.userData;
  if (b.cape) b.cape.rotation.x = .12 + speed * .5 + (air ? .5 : 0);
  if (b.flames) b.flames.forEach(f => f.scale.y = (air ? 1.6 : .5) + Math.random() * .3);
  if (b.wings) b.wings.forEach((w, i) => w.rotation.y = (i ? 1 : -1) * (.5 + Math.sin(u.t * (air ? 2 : .4)) * .3));
}

// Item descriptions shown in the avatar editor
export const ITEM_INFO = {
  body: {
    classic: 'The original Plonkling: round, friendly and suspiciously bouncy.',
    blocky: 'Big square head, stubby legs, floating cube hands. Built from pure confidence and right angles.',
    chunky: 'Extra wide. Takes up two seats on the bus and zero regrets.',
    slim: 'Long and lanky. Great for squeezing between kill bricks.',
    tall: 'Sees over every wall in the obby. Bonks every ceiling too.',
    round: 'Basically a ball with legs. Rolls downhill emotionally and physically.',
    tiny: 'Small but mighty. Mostly small.',
  },
  face: {
    smile: 'The classic. Says "I\'m having a nice time" and means it.',
    grin: 'Big toothy grin. Teeth now politely stay inside the mouth.',
    happy: 'Eyes closed, pure joy. Probably just found a secret coin.',
    cool: 'Sunglasses indoors. Too cool for the lobby.',
    wink: 'Knows something you don\'t. Won\'t tell.',
    tongue: 'Blep.',
    shock: 'Just saw the Sky Tower from the bottom.',
    angry: 'Fell off the last jump of the obby. Again.',
    robot: 'BEEP BOOP. EMOTIONS.EXE NOT FOUND.',
    sleepy: 'It\'s 3 AM and you\'re still building in Studio, aren\'t you.',
    cat: 'Meow. Will knock your parts off the baseplate.',
    derp: 'One eye on the game, one eye on the snacks.',
  },
  hair: {
    none: 'Bald and aerodynamic. Shaves 0.01s off every speedrun.',
    short: 'Neat, tidy, low maintenance. Mum approves.',
    spiky: 'Gelled to the max. Legally a weapon in some games.',
    long: 'Flows dramatically in the wind, even when there isn\'t any wind.',
    ponytail: 'Practical. Swishes when you jump.',
    bob: 'A sharp, sensible cut for a sharp, sensible Plonkling.',
    afro: 'Maximum volume. Hats sit on top like a cherry.',
    curly: 'Bouncy curls. Counts as a free bounce pad (it doesn\'t).',
    buns: 'Two buns. Both for style, none for eating.',
    mohawk: 'Punk rock. Plays power chords on the spawn pad.',
  },
  shirtStyle: {
    plain: 'A solid colour. Classic never goes out of style.',
    stripes: 'Horizontal stripes, like a sailor or a very fancy bee.',
    logo: 'Proudly wearing the Plonkverse block. Merch!',
    tie: 'Business on top. Obby underneath.',
    hoodie: 'Front pocket for snacks, drawstrings for chewing.',
  },
  jacket: {
    none: 'Just the shirt. Brave in this weather.',
    zip: 'A sleek zip-up jacket. Looks good, goes fast.',
    puffer: 'Puffy and quilted. Like wearing a cloud that owes you money.',
    leather: 'A slick leather jacket with a diagonal zip. Putting it on gives you an overwhelming need to get someone, anyone, to sign something. You don\'t know what. You just know it needs signing.',
    parka: 'Hood up, zipped all the way, only your eyes poking out. Mmmph mmmph! Fresh from a quiet little mountain town in Colorado, where wearers are known to get bonked a LOT. Luckily you respawn.',
  },
  hat: {
    none: 'Let your hair (or head) breathe.',
    cap: 'A sporty cap. Brim forwards, like a pro.',
    tophat: 'Very fancy. Monocle sold separately.',
    crown: 'Royalty of the obby. Shiny gem included.',
    antenna: 'Picks up signals from other Plonklings. Mostly memes.',
    halo: 'Floats above your head. Too good for this world.',
    cone: 'Stolen from a roadwork site. Nobody\'s checking.',
    headphones: 'Listening to the Plonkverse soundtrack (it\'s just beeps).',
    beanie: 'Warm and fuzzy. Pom-pom included.',
    horns: 'A little bit mischievous.',
    party: 'It\'s always somebody\'s birthday somewhere in the Plonkverse.',
    chef: 'Cooks up the spiciest obbies in town.',
    viking: 'Horned and fearless. Raids the snack table.',
    flower: 'A little flower tucked behind your ear. Smells like victory.',
    plonksun: 'SECRET: The legendary Plonk Sun. It is the hottest third temperature.',
    pord: 'SECRET: Measures the temperature in pords. It\'s always 3 pords.',
  },
  back: {
    none: 'Nothing on your back but your dreams.',
    backpack: 'Carries snacks, homework and 400 unpublished games.',
    cape: 'Flaps heroically when you run. No flying though, sorry.',
    jetpack: 'Flames get bigger when you jump. Purely for show… or is it?',
    wings: 'Angelic wings. Flap faster when airborne.',
  },
};
