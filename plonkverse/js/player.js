// Character physics + controls for Play mode.
import * as THREE from './three.module.min.js';
import { buildAvatar, animateAvatar } from './avatar.js';

const GRAV = 110, JUMP = 38, WALK = 16, R = .95, H = 4.8;
const v3 = new THREE.Vector3(), tmp = new THREE.Vector3();

function rotY(v, a) { const c = Math.cos(a), s = Math.sin(a); const x = v.x * c + v.z * s, z = -v.x * s + v.z * c; v.x = x; v.z = z; return v; }

export class Input {
  constructor(el) {
    this.keys = new Set(); this.joy = { x: 0, y: 0 }; this.jumpHeld = false;
    this.yaw = 0; this.pitch = .35; this.dist = 16;
    this.listeners = [];
    const on = (t, ev, f, o) => { t.addEventListener(ev, f, o); this.listeners.push([t, ev, f, o]); };
    on(window, 'keydown', e => { if (e.target.tagName === 'INPUT') return; this.keys.add(e.code); if (e.code === 'Space') e.preventDefault(); });
    on(window, 'keyup', e => this.keys.delete(e.code));
    on(window, 'blur', () => this.keys.clear());
    // camera drag (anywhere on the canvas not used by the joystick)
    const drags = new Map(); let pinch = 0;
    on(el, 'pointerdown', e => { drags.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    on(window, 'pointermove', e => {
      const d = drags.get(e.pointerId); if (!d) return;
      if (drags.size === 2) {
        const [a, b] = [...drags.values()]; d.x = e.clientX; d.y = e.clientY;
        const dist = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) this.dist = THREE.MathUtils.clamp(this.dist * pinch / dist, 5, 60); pinch = dist; return;
      }
      this.yaw -= (e.clientX - d.x) * .008; this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - d.y) * .006, -.4, 1.35);
      d.x = e.clientX; d.y = e.clientY;
    });
    const up = e => { drags.delete(e.pointerId); pinch = 0; };
    on(window, 'pointerup', up); on(window, 'pointercancel', up);
    on(el, 'wheel', e => { this.dist = THREE.MathUtils.clamp(this.dist * (1 + Math.sign(e.deltaY) * .1), 5, 60); }, { passive: true });
    // joystick
    const zone = document.getElementById('joyZone'), base = document.getElementById('joyBase'), knob = document.getElementById('joyKnob');
    let jid = null, cx = 0, cy = 0;
    on(zone, 'pointerdown', e => {
      jid = e.pointerId; document.body.classList.add('touch');
      const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      if (Math.hypot(e.clientX - cx, e.clientY - cy) > 90) { base.style.left = (e.clientX - 60) + 'px'; base.style.top = (e.clientY - 60) + 'px'; base.style.bottom = 'auto'; cx = e.clientX; cy = e.clientY; }
      move(e); e.stopPropagation();
    });
    const move = e => {
      if (e.pointerId !== jid) return;
      let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), m = 45;
      if (l > m) { dx *= m / l; dy *= m / l; }
      knob.style.transform = `translate(${dx}px,${dy}px)`; this.joy.x = dx / m; this.joy.y = dy / m;
    };
    on(window, 'pointermove', move);
    const jend = e => { if (e.pointerId !== jid) return; jid = null; this.joy.x = this.joy.y = 0; knob.style.transform = ''; };
    on(window, 'pointerup', jend); on(window, 'pointercancel', jend);
    const jb = document.getElementById('jumpBtn');
    on(jb, 'pointerdown', e => { this.jumpHeld = true; e.stopPropagation(); });
    on(jb, 'pointerup', () => this.jumpHeld = false); on(jb, 'pointerleave', () => this.jumpHeld = false);
    if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
  }
  move() {
    let x = this.joy.x, z = this.joy.y;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) z -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) z += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    return { x, z };
  }
  jump() { return this.jumpHeld || this.keys.has('Space'); }
  dispose() { for (const [t, ev, f, o] of this.listeners) t.removeEventListener(ev, f, o); this.listeners = []; }
}

export class Player {
  constructor(scene, avatarCfg) {
    this.scene = scene;
    this.avatar = buildAvatar(avatarCfg);
    scene.add(this.avatar);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.facing = 0; this.grounded = false; this.ground = null; this.speedBoost = 0; this.coyote = 0;
    this.events = []; // {type, part}
  }
  dispose() { this.scene.remove(this.avatar); }
  spawn(p) { this.pos.copy(p); this.vel.set(0, 0, 0); this.ground = null; }

  update(dt, input, world, camYaw) {
    // ride moving / spinning platforms
    if (this.ground && this.grounded) {
      const G = this.ground;
      const dRy = G.ry - G.prevRy;
      if (dRy) { tmp.copy(this.pos).sub(G.prevPos); rotY(tmp, dRy); this.pos.copy(G.prevPos).add(tmp); this.facing += dRy; }
      this.pos.add(tmp.copy(G.pos).sub(G.prevPos));
    }
    const mv = input.move();
    const speed = WALK * (this.speedBoost > 0 ? 1.9 : 1);
    this.speedBoost -= dt;
    v3.set(mv.x, 0, mv.z); rotY(v3, camYaw);
    const onIce = this.ground && this.ground.d.m === 'ice' && this.grounded;
    const tx = v3.x * speed, tz = v3.z * speed;
    const acc = onIce ? 2.5 : 18;
    this.vel.x += (tx - this.vel.x) * Math.min(1, acc * dt);
    this.vel.z += (tz - this.vel.z) * Math.min(1, acc * dt);
    if (v3.lengthSq() > .01) {
      const target = Math.atan2(v3.x, v3.z);
      let d = target - this.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * Math.min(1, 14 * dt);
    }
    this.coyote -= dt;
    if (this.grounded) this.coyote = .1;
    if (input.jump() && this.coyote > 0) { this.vel.y = JUMP; this.coyote = 0; this.grounded = false; }
    if (this.onClimb) this.vel.y = (Math.abs(mv.x) + Math.abs(mv.z) > .1 || input.jump()) ? 15 : 0; // climb trusses/ladders (hold on when idle)
    else this.vel.y -= GRAV * dt;
    if (this.vel.y < -140) this.vel.y = -140;

    // integrate in sub-steps to avoid tunnelling
    const steps = Math.ceil(Math.max(Math.abs(this.vel.y), Math.hypot(this.vel.x, this.vel.z)) * dt / .4) || 1;
    this.grounded = false; this.ground = null; this.onClimb = false;
    for (let i = 0; i < steps; i++) {
      this.pos.addScaledVector(this.vel, dt / steps);
      this.collide(world);
    }
    if (this.pos.y < -80) this.events.push({ type: 'kill' });

    this.avatar.position.copy(this.pos);
    this.avatar.rotation.y = this.facing;
    animateAvatar(this.avatar, dt, Math.min(1, Math.hypot(this.vel.x, this.vel.z) / WALK), !this.grounded);
  }

  collide(world) {
    const c = tmp.set(this.pos.x, this.pos.y + H / 2, this.pos.z);
    for (const P of world.parts) {
      if (!P.alive) continue;
      const b = P.d.b;
      const s = P.d.s;
      // cheap reject
      const reach = Math.max(s[0], s[1], s[2]) * .9 + H;
      if (Math.abs(c.x - P.pos.x) > reach || Math.abs(c.y - P.pos.y) > reach || Math.abs(c.z - P.pos.z) > reach) continue;
      if (b === 'coin') {
        if (c.distanceTo(P.mesh.position) < Math.max(s[0], s[1]) / 2 + 2) { P.alive = false; P.mesh.visible = false; this.events.push({ type: 'coin', part: P }); }
        continue;
      }
      const push = this.resolve(P, c);
      if (!push) continue;
      if (b === 'ghost') continue;
      c.add(push); this.pos.set(c.x, c.y - H / 2, c.z);
      const up = push.y > 0 && push.y > Math.abs(push.x) + Math.abs(push.z);
      if (up) { if (this.vel.y < 0) this.vel.y = 0; this.grounded = true; this.ground = P; }
      else if (push.y < 0 && this.vel.y > 0) this.vel.y = 0;
      if (b === 'kill') this.events.push({ type: 'kill', part: P });
      else if (b === 'bounce' && up) { this.vel.y = (P.d.a && P.d.a.power) || 70; this.grounded = false; this.ground = null; this.events.push({ type: 'bounce', part: P }); }
      else if (b === 'checkpoint') this.events.push({ type: 'checkpoint', part: P });
      else if (b === 'win') this.events.push({ type: 'win', part: P });
      else if (b === 'speed') { this.speedBoost = 3; this.events.push({ type: 'speed', part: P }); }
      else if (b === 'message') this.events.push({ type: 'message', part: P });
      if (b === 'climb' && !up) this.onClimb = true;
    }
  }

  // returns world-space push vector or null
  resolve(P, c) {
    const s = P.d.s, hx = s[0] / 2, hy = s[1] / 2, hz = s[2] / 2, hh = H / 2;
    const l = new THREE.Vector3().subVectors(c, P.pos); rotY(l, -P.ry);
    let push = null;
    if (P.d.t === 'sphere') {
      const Rr = Math.max(hx, hy, hz);
      // closest point on player box to sphere centre (in local frame, box approximated)
      const q = new THREE.Vector3(THREE.MathUtils.clamp(0, l.x - R, l.x + R), THREE.MathUtils.clamp(0, l.y - hh, l.y + hh), THREE.MathUtils.clamp(0, l.z - R, l.z + R));
      const dist = q.length();
      if (dist >= Rr) return null;
      const n = dist < 1e-4 ? new THREE.Vector3(0, 1, 0) : q.clone().divideScalar(dist);
      push = n.multiplyScalar(Rr - dist);
    } else if (P.d.t === 'cyl') {
      const rad = Math.max(hx, hz), dxz = Math.hypot(l.x, l.z);
      const orad = rad + R - dxz, oy = hy + hh - Math.abs(l.y);
      if (orad <= 0 || oy <= 0) return null;
      if ((l.y > 0 && oy < .9) || oy < orad) push = new THREE.Vector3(0, Math.sign(l.y) * oy, 0);
      else { const k = dxz < 1e-4 ? 1 : 1 / dxz; push = new THREE.Vector3(l.x * k * orad, 0, l.z * k * orad); }
    } else if (P.d.t === 'wedge') {
      const ox = hx + R - Math.abs(l.x), oz = hz + R - Math.abs(l.z);
      if (ox <= 0 || oz <= 0) return null;
      const zc = THREE.MathUtils.clamp(l.z, -hz, hz);
      const surf = hy - (zc + hz) / (2 * hz) * (2 * hy);
      const feet = l.y - hh, head = l.y + hh;
      if (feet >= surf || head <= -hy) return null;
      const pen = surf - feet;
      if (pen < 1.6) push = new THREE.Vector3(0, pen, 0);
      else push = ox < oz ? new THREE.Vector3(Math.sign(l.x) * ox, 0, 0) : new THREE.Vector3(0, 0, Math.sign(l.z) * oz);
    } else {
      const ox = hx + R - Math.abs(l.x), oy = hy + hh - Math.abs(l.y), oz = hz + R - Math.abs(l.z);
      if (ox <= 0 || oy <= 0 || oz <= 0) return null;
      if (l.y > 0 && oy < .9) push = new THREE.Vector3(0, oy, 0); // step up small ledges
      else if (oy <= ox && oy <= oz) push = new THREE.Vector3(0, Math.sign(l.y) * oy, 0);
      else if (ox <= oz) push = new THREE.Vector3(Math.sign(l.x) * ox, 0, 0);
      else push = new THREE.Vector3(0, 0, Math.sign(l.z) * oz);
    }
    return rotY(push, P.ry);
  }
}

const ray = new THREE.Raycaster();
export function followCamera(cam, player, input, dt, world) {
  const target = new THREE.Vector3(player.pos.x, player.pos.y + 3.6, player.pos.z);
  const cp = Math.cos(input.pitch), sp = Math.sin(input.pitch);
  const dir = new THREE.Vector3(Math.sin(input.yaw) * cp, sp, Math.cos(input.yaw) * cp);
  let dist = input.dist;
  if (world) { // don't let walls block the view
    ray.set(target, dir); ray.far = dist;
    const hit = ray.intersectObjects(world.root.children.filter(o => o.isMesh), false).find(h => { const b = h.object.userData.part.b; return b !== 'coin' && h.object.userData.part.m !== 'glass'; });
    if (hit) dist = Math.max(1.5, hit.distance - .6);
  }
  const want = dir.multiplyScalar(dist).add(target);
  if (dist < input.dist) cam.position.copy(want); else cam.position.lerp(want, Math.min(1, dt * 12));
  cam.lookAt(target);
}
