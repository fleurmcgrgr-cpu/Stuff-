// The "Plonkling" — Plonkverse's own avatar: round head, chunky body, floating mitten hands.
import * as THREE from './three.module.min.js';

export const AVATAR_OPTIONS = {
  body: ['classic', 'chunky', 'tall', 'tiny'],
  face: ['smile', 'grin', 'cool', 'wink', 'shock', 'robot', 'sleepy', 'cat', 'derp'],
  hat: ['none', 'cap', 'tophat', 'crown', 'antenna', 'halo', 'cone', 'headphones', 'beanie', 'horns'],
  back: ['none', 'backpack', 'cape', 'jetpack', 'wings'],
  secretHats: ['plonksun', 'pord'],
};
export const SKIN = ['#ffd9b8', '#f1c08f', '#c98d5b', '#8d5a3b', '#5a3825', '#ffe066', '#9cf29c', '#8ad7ff', '#d3a6ff', '#ff9ec7', '#c8c8d0'];
export const CLOTH = ['#e8433a', '#ff7a3d', '#f8c537', '#59e08a', '#2e9e5b', '#5ce1e6', '#3b7df0', '#7b4dff', '#ff5fb6', '#f2f2f2', '#4b4b55', '#1b1b22', '#8b5a2b'];

export function defaultAvatar() {
  return { name: 'Plonkling', skin: '#ffd9b8', shirt: '#3b7df0', pants: '#4b4b55', shoes: '#1b1b22', body: 'classic', face: 'smile', hat: 'cap', hatColor: '#e8433a', back: 'none', unlocked: [] };
}

const std = (c, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .6 }, extra));

function faceTexture(kind) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  const cx = 128, cy = 128; // front of the sphere sits at u = .25
  g.fillStyle = '#1b1b22'; g.strokeStyle = '#1b1b22'; g.lineWidth = 7; g.lineCap = 'round';
  const eye = (x, y, r = 9) => { g.beginPath(); g.ellipse(x, y, r * .8, r * 1.25, 0, 0, Math.PI * 2); g.fill(); };
  const arc = (y, w, d) => { g.beginPath(); g.moveTo(cx - w, y); g.quadraticCurveTo(cx, y + d, cx + w, y); g.stroke(); };
  switch (kind) {
    case 'grin': eye(cx - 22, cy - 14); eye(cx + 22, cy - 14);
      g.beginPath(); g.moveTo(cx - 30, cy + 8); g.quadraticCurveTo(cx, cy + 48, cx + 30, cy + 8); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.fillRect(cx - 22, cy + 10, 44, 9); break;
    case 'cool': g.fillRect(cx - 44, cy - 26, 38, 20); g.fillRect(cx + 6, cy - 26, 38, 20); g.fillRect(cx - 8, cy - 22, 16, 5);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(cx - 38, cy - 22, 10, 5); g.fillRect(cx + 12, cy - 22, 10, 5);
      arc(cy + 16, 20, 14); break;
    case 'wink': eye(cx - 22, cy - 14); g.beginPath(); g.moveTo(cx + 12, cy - 14); g.lineTo(cx + 34, cy - 12); g.stroke(); arc(cy + 12, 24, 20); break;
    case 'shock': eye(cx - 22, cy - 16, 11); eye(cx + 22, cy - 16, 11); g.beginPath(); g.ellipse(cx, cy + 22, 11, 15, 0, 0, Math.PI * 2); g.fill(); break;
    case 'robot': g.fillStyle = '#5ce1e6'; g.fillRect(cx - 38, cy - 26, 26, 18); g.fillRect(cx + 12, cy - 26, 26, 18);
      g.fillStyle = '#1b1b22'; for (let i = 0; i < 5; i++) g.fillRect(cx - 30 + i * 13, cy + 12, 8, 12); break;
    case 'sleepy': g.beginPath(); g.moveTo(cx - 34, cy - 12); g.lineTo(cx - 12, cy - 12); g.moveTo(cx + 12, cy - 12); g.lineTo(cx + 34, cy - 12); g.stroke();
      g.beginPath(); g.ellipse(cx, cy + 18, 7, 9, 0, 0, Math.PI * 2); g.fill();
      g.font = 'bold 26px sans-serif'; g.fillText('z', cx + 44, cy - 30); break;
    case 'cat': eye(cx - 22, cy - 14); eye(cx + 22, cy - 14);
      g.beginPath(); g.moveTo(cx - 20, cy + 12); g.quadraticCurveTo(cx - 10, cy + 24, cx, cy + 12); g.quadraticCurveTo(cx + 10, cy + 24, cx + 20, cy + 12); g.stroke();
      g.lineWidth = 3; for (const s of [-1, 1]) for (const k of [-6, 4]) { g.beginPath(); g.moveTo(cx + s * 32, cy + 8 + k); g.lineTo(cx + s * 60, cy + 4 + k * 1.6); g.stroke(); } break;
    case 'derp': eye(cx - 24, cy - 10, 13); eye(cx + 20, cy - 20, 6); arc(cy + 16, 22, -8); break;
    default: eye(cx - 22, cy - 14); eye(cx + 22, cy - 14); arc(cy + 12, 24, 22);
  }
  g.fillStyle = 'rgba(255,120,140,.35)'; if (kind !== 'robot' && kind !== 'cool') { g.beginPath(); g.ellipse(cx - 46, cy + 8, 12, 7, 0, 0, 7); g.ellipse(cx + 46, cy + 8, 12, 7, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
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
  const B = { classic: [1, 1, 1], chunky: [1.25, .95, 1.15], tall: [.92, 1.18, .95], tiny: [.85, .78, .85] }[cfg.body] || [1, 1, 1];
  const [bw, bh] = B;
  const skin = std(cfg.skin), shirt = std(cfg.shirt), pants = std(cfg.pants), shoes = std(cfg.shoes || '#1b1b22');

  const legLen = .75 * bh, legY = .42 + legLen / 2;
  const legs = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * .36 * bw, legY + legLen / 2, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.3 * bw, legLen, 6, 12), pants); leg.position.y = -legLen / 2 - .05;
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(.36 * bw, 14, 10), shoes); shoe.scale.set(1, .62, 1.35); shoe.position.set(0, -legLen - .2, .1);
    pivot.add(leg, shoe); rig.add(pivot); legs.push(pivot);
  }
  const bodyH = .95 * bh, bodyY = legY + legLen / 2 + bodyH / 2 + .25;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.62 * bw, bodyH, 8, 18), shirt);
  body.scale.z = .82; body.position.y = bodyY; rig.add(body);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(.63 * bw, .63 * bw, .16, 20), pants); belt.scale.z = .82; belt.position.y = bodyY - bodyH / 2 - .02; rig.add(belt);

  const headY = bodyY + bodyH / 2 + .62 + .85;
  const head = new THREE.Group(); head.position.y = headY; rig.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.95, 32, 20), skin); skull.scale.set(1.05, .95, 1); head.add(skull);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.955, 32, 20), new THREE.MeshStandardMaterial({ map: faceTexture(cfg.face), transparent: true, roughness: .6, depthWrite: false }));
  face.scale.copy(skull.scale); head.add(face);
  if (cfg.hat && cfg.hat !== 'none') head.add(buildHat(cfg.hat, cfg.hatColor || '#e8433a'));

  const hands = [];
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(.3 * bw, 16, 12), skin); h.scale.set(1, 1.1, 1);
    h.userData.base = new THREE.Vector3(s * (.95 * bw + .2), bodyY - .15, .1); h.position.copy(h.userData.base);
    rig.add(h); hands.push(h);
  }
  const back = buildBack(cfg.back, cfg.shirt === '#1b1b22' ? '#e8433a' : cfg.hatColor || '#e8433a');
  back.position.y = bodyY; rig.add(back);

  rig.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  root.userData = { rig, legs, hands, head, body, back, height: headY + 1, bodyY, t: 0 };
  return root;
}

// speed: 0..1 walking amount; air: airborne flag
export function animateAvatar(av, dt, speed, air) {
  const u = av.userData; u.t += dt * (4 + speed * 8);
  const sw = air ? .6 : Math.sin(u.t) * .8 * speed;
  u.legs[0].rotation.x = sw; u.legs[1].rotation.x = -sw;
  u.hands.forEach((h, i) => {
    const s = i ? 1 : -1;
    h.position.copy(h.userData.base);
    h.position.z += (i ? sw : -sw) * .55;
    h.position.y += Math.sin(u.t * .5 + i) * .08 + (air ? .9 : 0);
    if (air) h.position.x += s * .25;
  });
  u.rig.position.y = air ? 0 : Math.abs(Math.sin(u.t)) * .12 * speed;
  u.head.rotation.z = Math.sin(u.t * .5) * .04;
  u.head.children.forEach(c => { if (c.userData.spin) c.rotation.z += dt * 1.5; if (c.userData.bob) c.position.y = 1.45 + Math.sin(u.t * .4) * .06; });
  const b = u.back.userData;
  if (b.cape) b.cape.rotation.x = .12 + speed * .5 + (air ? .5 : 0);
  if (b.flames) b.flames.forEach(f => f.scale.y = (air ? 1.6 : .5) + Math.random() * .3);
  if (b.wings) b.wings.forEach((w, i) => w.rotation.y = (i ? 1 : -1) * (.5 + Math.sin(u.t * (air ? 2 : .4)) * .3));
}
