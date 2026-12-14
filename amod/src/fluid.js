// Amod fluid simulation: particle-based viscoelastic fluid (Clavet et al. 2005,
// "double density relaxation") in 3D, with two-way coupling to cannon-es bodies.
// Heavier fluids sink under lighter ones, lava boils water into stone, oil burns.

export const FLUIDS = [
  // name, density kg/m^3, viscosity (linear, quadratic), stiffness scale, colour
  { name: 'Water', rho: 1000, sigma: 0.05, beta: 0.02, stiff: 1.0, color: 0x2a7fd4 },
  { name: 'Lava', rho: 2600, sigma: 2.2, beta: 0.4, stiff: 0.8, color: 0xff5a10, hot: true },
  { name: 'Slime', rho: 1100, sigma: 3.0, beta: 1.0, stiff: 0.7, color: 0x5ee04a },
  { name: 'Oil', rho: 850, sigma: 0.6, beta: 0.1, stiff: 1.0, color: 0x3a2410, flammable: true },
  { name: 'Stone', rho: 2700, sigma: 6, beta: 2, stiff: 1.0, color: 0x55524e, solid: true },
  { name: 'Liquid Rainbow', rho: 1000, sigma: 0.05, beta: 0.02, stiff: 1.0, color: 0xffffff, secret: true },
];
export const WATER = 0, LAVA = 1, SLIME = 2, OIL = 3, STONE = 4, RAINBOW = 5;

const HASH = 1 << 15, MASK = HASH - 1;

export class Fluid {
  constructor(max = 2600, spacing = 0.22) {
    this.max = max;
    this.s = spacing;
    this.h = spacing * 2.0; // interaction radius
    this.r = spacing * 0.5; // collision radius
    this.n = 0;
    this.x = new Float32Array(max * 3);
    this.p = new Float32Array(max * 3); // previous positions
    this.v = new Float32Array(max * 3);
    this.t = new Uint8Array(max); // fluid type
    this.age = new Float32Array(max);
    this.heat = new Float32Array(max); // lava/stone cool-down, burning oil
    this.lonely = new Float32Array(max); // how long a particle has been a lone droplet at rest
    this.batch = new Int32Array(max); // which spawn each particle came from (for undo)
    this.curBatch = 0;
    this.rho = new Float32Array(max);
    this.rhoN = new Float32Array(max);
    this.cellCount = new Int32Array(HASH + 1);
    this.cellStart = new Int32Array(HASH + 1);
    this.sorted = new Int32Array(max);
    this.cellOf = new Int32Array(max);
    const maxPairs = max * 40;
    this.pi = new Int32Array(maxPairs);
    this.pj = new Int32Array(maxPairs);
    this.pq = new Float32Array(maxPairs);
    this.pd = new Float32Array(maxPairs * 3); // unit vector i->j
    this.np = 0;
    this.gravity = -9.81;
    this.k = 0;
    this.kNear = 0;
    this.statics = []; // axis-aligned boxes {min:[x,y,z], max:[x,y,z]}
    this.colliders = []; // dynamic bodies (see addCollider)
    this.events = []; // {type:'steam'|'fire'|'hiss', x,y,z}
    this.particleMass = 1000 * spacing ** 3; // a water particle's mass in kg
    this.coupling = 1.0;
    this.pushK = 0.06;
    this.colKey = new Int32Array(1 << 14).fill(-2147483648);
    this.colTop = new Float32Array(1 << 14);
    this.colBot = new Float32Array(1 << 14);
    this.colRho = new Float32Array(1 << 14);
    this.colCnt = new Float32Array(1 << 14);
    this.colStamp = new Int32Array(1 << 14);
    this.stamp = 0;
    this.calibrate();
  }

  calibrate() {
    // rest density of a cubic lattice at the chosen spacing
    const s = this.s, h = this.h;
    let d = 0;
    const R = Math.ceil(h / s);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) {
      if (!i && !j && !k) continue;
      const q = Math.hypot(i, j, k) * s / h;
      if (q < 1) d += (1 - q) * (1 - q);
    }
    this.rho0 = d * 1.0;
    // stiffness chosen so a ~2m column stays within a few % of rest density
    this.k = 600;
    this.kNear = 1000;
  }

  add(x, y, z, vx = 0, vy = 0, vz = 0, type = WATER) {
    if (this.n >= this.max) return -1;
    const i = this.n++, o = i * 3;
    this.x[o] = x; this.x[o + 1] = y; this.x[o + 2] = z;
    this.p[o] = x - vx / 120; this.p[o + 1] = y - vy / 120; this.p[o + 2] = z - vz / 120;
    this.v[o] = vx; this.v[o + 1] = vy; this.v[o + 2] = vz;
    this.t[i] = type; this.age[i] = 0; this.lonely[i] = 0; this.heat[i] = type === LAVA ? 1 : 0; this.batch[i] = this.curBatch;
    return i;
  }

  // fill a box with a lattice of particles
  fillBox(min, max, type = WATER, jitter = 0.02) {
    const s = this.s;
    let c = 0;
    for (let y = min[1] + s / 2; y < max[1]; y += s)
      for (let x = min[0] + s / 2; x < max[0]; x += s)
        for (let z = min[2] + s / 2; z < max[2]; z += s) {
          if (this.add(x + (Math.random() - .5) * jitter, y, z + (Math.random() - .5) * jitter, 0, 0, 0, type) < 0) return c;
          c++;
        }
    return c;
  }

  remove(i) {
    const last = --this.n;
    if (i !== last) {
      const o = i * 3, l = last * 3;
      for (let a = 0; a < 3; a++) { this.x[o + a] = this.x[l + a]; this.p[o + a] = this.p[l + a]; this.v[o + a] = this.v[l + a]; }
      this.t[i] = this.t[last]; this.age[i] = this.age[last]; this.lonely[i] = this.lonely[last]; this.heat[i] = this.heat[last]; this.batch[i] = this.batch[last];
    }
  }

  removeSphere(cx, cy, cz, rad, max = 1e9) {
    let removed = 0;
    const r2 = rad * rad;
    for (let i = this.n - 1; i >= 0 && removed < max; i--) {
      const o = i * 3, dx = this.x[o] - cx, dy = this.x[o + 1] - cy, dz = this.x[o + 2] - cz;
      if (dx * dx + dy * dy + dz * dz < r2) { this.remove(i); removed++; }
    }
    return removed;
  }

  removeBatch(id) {
    let c = 0;
    for (let i = this.n - 1; i >= 0; i--) if (this.batch[i] === id) { this.remove(i); c++; }
    return c;
  }

  clear(type = -1) {
    if (type < 0) { this.n = 0; return; }
    for (let i = this.n - 1; i >= 0; i--) if (this.t[i] === type) this.remove(i);
  }

  // push particles away from a point (explosions)
  blast(cx, cy, cz, rad, power) {
    for (let i = 0; i < this.n; i++) {
      const o = i * 3, dx = this.x[o] - cx, dy = this.x[o + 1] - cy, dz = this.x[o + 2] - cz;
      const d = Math.hypot(dx, dy, dz);
      if (d < rad && d > 1e-4) {
        const f = power * (1 - d / rad) / d / 120;
        this.p[o] -= dx * f; this.p[o + 1] -= dy * f - 0.3 * power * (1 - d / rad) / 120; this.p[o + 2] -= dz * f;
      }
    }
  }

  hashCell(x, y, z) {
    return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & MASK;
  }

  buildGrid() {
    const n = this.n, inv = 1 / this.h, cc = this.cellCount, cs = this.cellStart;
    cc.fill(0);
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const c = this.hashCell(Math.floor(this.x[o] * inv), Math.floor(this.x[o + 1] * inv), Math.floor(this.x[o + 2] * inv));
      this.cellOf[i] = c;
      cc[c]++;
    }
    let sum = 0;
    for (let c = 0; c < HASH; c++) { cs[c] = sum; sum += cc[c]; }
    cs[HASH] = sum;
    const fillPos = this.cellCount; // reuse as cursor
    for (let c = 0; c < HASH; c++) fillPos[c] = cs[c];
    for (let i = 0; i < n; i++) this.sorted[fillPos[this.cellOf[i]]++] = i;
  }

  findPairs() {
    const n = this.n, x = this.x, h = this.h, h2 = h * h, inv = 1 / h, cs = this.cellStart, sorted = this.sorted;
    const maxPairs = this.pi.length;
    let np = 0;
    const seen = new Int32Array(27);
    for (let i = 0; i < n && np < maxPairs; i++) {
      const o = i * 3, xi = x[o], yi = x[o + 1], zi = x[o + 2];
      const cx = Math.floor(xi * inv), cy = Math.floor(yi * inv), cz = Math.floor(zi * inv);
      let ns = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const cell = this.hashCell(cx + a, cy + b, cz + c);
        // hash collisions can repeat a cell: visit each once
        let dup = false;
        for (let s = 0; s < ns; s++) if (seen[s] === cell) { dup = true; break; }
        if (dup) continue;
        seen[ns++] = cell;
        for (let k = cs[cell], e = cs[cell + 1]; k < e; k++) {
          const j = sorted[k];
          if (j <= i) continue;
          const q3 = j * 3, dx = x[q3] - xi, dy = x[q3 + 1] - yi, dz = x[q3 + 2] - zi;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= h2 || d2 < 1e-12) continue;
          if (np >= maxPairs) break;
          const d = Math.sqrt(d2);
          this.pi[np] = i; this.pj[np] = j; this.pq[np] = d / h;
          const p3 = np * 3; this.pd[p3] = dx / d; this.pd[p3 + 1] = dy / d; this.pd[p3 + 2] = dz / d;
          np++;
        }
      }
    }
    this.np = np;
  }

  // Dynamic collider: body is a cannon-es Body. shapes: [{kind:'box',he:[x,y,z]}|{kind:'sphere',r}|{kind:'cyl',r,hh}], each with
  // optional off:[x,y,z] and q:[x,y,z,w] (local to body). Cylinders are along local Y.
  addCollider(body, shapes, opts = {}) {
    const c = { body, shapes, onHot: opts.onHot || null, isPlayer: !!opts.isPlayer, wet: 0, submerged: 0 };
    // sample points for Archimedes buoyancy: [x,y,z,volume] in body space
    const samples = [];
    let volume = 0;
    for (const s of shapes.concat(opts.displace || [])) {
      if (s.hollow) continue;
      const pts = [];
      const N = 3;
      for (let a = 0; a < N; a++) for (let bb = 0; bb < N; bb++) for (let cc = 0; cc < N; cc++) {
        const u = (a + .5) / N * 2 - 1, v = (bb + .5) / N * 2 - 1, w2 = (cc + .5) / N * 2 - 1;
        if (s.kind === 'box') pts.push([u * s.he[0], v * s.he[1], w2 * s.he[2]]);
        else if (s.kind === 'sphere') { if (u * u + v * v + w2 * w2 <= 1.3) pts.push([u * s.r * .9, v * s.r * .9, w2 * s.r * .9]); }
        else if (s.kind === 'cyl') { if (u * u + w2 * w2 <= 1.3) pts.push([u * s.r * .9, v * s.hh, w2 * s.r * .9]); }
      }
      const vol = s.kind === 'box' ? 8 * s.he[0] * s.he[1] * s.he[2] : s.kind === 'sphere' ? 4.18879 * s.r ** 3 : Math.PI * s.r * s.r * 2 * s.hh;
      volume += vol;
      const tmp = [0, 0, 0];
      for (const p of pts) {
        let x = p[0], y = p[1], z = p[2];
        if (s.q) { rotArr(s.q, x, y, z, tmp); x = tmp[0]; y = tmp[1]; z = tmp[2]; }
        if (s.off) { x += s.off[0]; y += s.off[1]; z += s.off[2]; }
        samples.push([x, y, z, vol / pts.length]);
      }
    }
    c.samples = samples; c.volume = volume;
    c.shapes = shapes.filter(s => !s.buoyOnly);
    this.colliders.push(c);
    return c;
  }
  removeCollider(body) { this.colliders = this.colliders.filter(c => c.body !== body); }

  step(dt, substeps = 2) {
    const h = dt / substeps;
    for (let c of this.colliders) { c.imp = [0, 0, 0]; c.ang = [0, 0, 0]; c.submerged = 0; c.hot = 0; }
    for (let s = 0; s < substeps; s++) this.substep(h);
    // lone droplets resting on the ground soak away (water, oil) or cool into stone (lava)
    const lim = this.rho0 * 0.28;
    for (let i = this.n - 1; i >= 0; i--) {
      const o = i * 3, sp2 = this.v[o] ** 2 + this.v[o + 1] ** 2 + this.v[o + 2] ** 2;
      if (this.rho[i] < lim && sp2 < 1.0) this.lonely[i] += dt; else this.lonely[i] = 0;
      if (this.lonely[i] > 2.5) {
        const t = this.t[i];
        if (t === LAVA) { this.t[i] = STONE; this.heat[i] = 0.6; this.lonely[i] = 0; }
        else if (t !== STONE) this.remove(i);
      }
    }
    // apply accumulated impulses to bodies once per frame
    for (const c of this.colliders) {
      const b = c.body;
      if (b.mass <= 0 || b.type !== 1) continue;
      const m = b.mass;
      // limit to avoid jitter on light props
      let ix = c.imp[0], iy = c.imp[1], iz = c.imp[2];
      const lim = m * 25 * dt + 0.5;
      const mag = Math.hypot(ix, iy, iz);
      if (mag > lim) { ix *= lim / mag; iy *= lim / mag; iz *= lim / mag; }
      b.velocity.x += ix / m; b.velocity.y += iy / m; b.velocity.z += iz / m;
      // torque (angular impulse) through world inverse inertia approx
      const inv = b.invInertiaWorld;
      if (inv) {
        const ax = c.ang[0], ay = c.ang[1], az = c.ang[2];
        const e = inv.elements;
        let wx = e[0] * ax + e[1] * ay + e[2] * az, wy = e[3] * ax + e[4] * ay + e[5] * az, wz = e[6] * ax + e[7] * ay + e[8] * az;
        const wl = Math.hypot(wx, wy, wz), wlim = 6 * dt + 0.05;
        if (wl > wlim) { wx *= wlim / wl; wy *= wlim / wl; wz *= wlim / wl; }
        b.angularVelocity.x += wx; b.angularVelocity.y += wy; b.angularVelocity.z += wz;
      }
      if (c.hot > 0 && c.onHot) c.onHot(c.hot);
    }
    this.buildColumns();
    for (const c of this.colliders) this.buoyancy(c);
  }

  // Column map: for each 0.25 m (x,z) column, the fluid's top, bottom and mean density.
  colIndex(cx, cz, create) {
    const key = (cx & 0xffff) << 16 | (cz & 0xffff);
    let h = (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) & 16383;
    for (let probe = 0; probe < 64; probe++) {
      if (this.colStamp[h] !== this.stamp) {
        if (!create) return -1;
        this.colStamp[h] = this.stamp; this.colKey[h] = key;
        this.colTop[h] = -1e9; this.colBot[h] = 1e9; this.colRho[h] = 0; this.colCnt[h] = 0;
        return h;
      }
      if (this.colKey[h] === key) return h;
      h = (h + 1) & 16383;
    }
    return -1;
  }
  buildColumns() {
    this.stamp++;
    const cs = 0.25, x = this.x;
    for (let i = 0; i < this.n; i++) {
      const o = i * 3;
      const k = this.colIndex(Math.floor(x[o] / cs), Math.floor(x[o + 2] / cs), true);
      if (k < 0) continue;
      const y = x[o + 1];
      if (y > this.colTop[k]) this.colTop[k] = y;
      if (y < this.colBot[k]) this.colBot[k] = y;
      this.colRho[k] += FLUIDS[this.t[i]].solid ? 0 : FLUIDS[this.t[i]].rho; this.colCnt[k]++;
    }
  }
  // fluid level, bottom and density around a footprint (ring just outside the body)
  levelAround(x0, z0, x1, z1) {
    const cs = 0.25;
    const a0 = Math.floor(x0 / cs) - 1, a1 = Math.floor(x1 / cs) + 1, b0 = Math.floor(z0 / cs) - 1, b1 = Math.floor(z1 / cs) + 1;
    let top = 0, bot = 0, rho = 0, filled = 0, total = 0;
    const visit = (a, b) => {
      total++;
      const k = this.colIndex(a, b, false);
      if (k < 0 || this.colCnt[k] < 2) return;
      filled++; top += this.colTop[k] + this.r * 0.6; bot += this.colBot[k] - this.r; rho += this.colRho[k] / this.colCnt[k];
    };
    for (let a = a0; a <= a1; a++) { visit(a, b0); visit(a, b1); }
    for (let b = b0 + 1; b < b1; b++) { visit(a0, b); visit(a1, b); }
    if (!filled) return null;
    return { top: top / filled, bot: bot / filled, rho: rho / filled, frac: filled / total };
  }
  buoyancy(c) {
    const b = c.body;
    c.level = null;
    if (!b.aabb) return;
    const lo = b.aabb.lowerBound, hi = b.aabb.upperBound;
    const L = this.levelAround(lo.x, lo.z, hi.x, hi.z);
    c.level = L;
    if (!L || L.top < lo.y || L.bot > hi.y) { c.subFrac = 0; return; }
    if (!(b.type === 1 && b.mass > 0) || !c.samples) { c.subFrac = 0; return; }
    const g = -this.gravity, q = b.quaternion, bp = b.position, w = [0, 0, 0];
    let sub = 0;
    for (const s of c.samples) {
      rot(q, s[0], s[1], s[2], w);
      const wy = bp.y + w[1];
      if (wy > L.top || wy < L.bot) continue;
      // partial credit near the surface makes floating smooth
      const depth = Math.min(1, (L.top - wy) / 0.15 + 0.5);
      const F = L.rho * s[3] * g * depth * Math.min(1, L.frac * 1.6);
      sub += s[3] * depth;
      // force F up at offset w: torque = w x (0,F,0)
      b.force.y += F;
      b.torque.x += -w[2] * F; b.torque.z += w[0] * F;
    }
    c.subFrac = sub / (c.volume || 1);
    if (sub > 0) {
      // water resistance, scaled by how much is under
      const f = Math.min(1, c.subFrac), visc = L.rho / 1000;
      const lin = Math.exp(-(0.9 + visc * 0.6) * f / 60), ang = Math.exp(-(1.5 + visc) * f / 60);
      b.velocity.x *= lin; b.velocity.y *= lin; b.velocity.z *= lin;
      b.angularVelocity.x *= ang; b.angularVelocity.y *= ang; b.angularVelocity.z *= ang;
      b.wakeUp && b.wakeUp();
    }
  }

  substep(dt) {
    const n = this.n, x = this.x, p = this.p, v = this.v, t = this.t, F = FLUIDS;
    if (!n) return;
    const g = this.gravity * dt;
    // 1. gravity + age
    for (let i = 0; i < n; i++) {
      this.age[i] += dt;
      if (t[i] === STONE && this.heat[i] <= 0) { v[i * 3] = v[i * 3 + 1] = v[i * 3 + 2] = 0; continue; }
      v[i * 3 + 1] += g;
    }
    // 2. viscosity over last step's neighbour pairs
    const np = this.np, pi = this.pi, pj = this.pj, pq = this.pq, pd = this.pd;
    if (np) {
      for (let k = 0; k < np; k++) {
        const i = pi[k], j = pj[k];
        if (i >= n || j >= n) continue;
        const o = i * 3, q3 = j * 3, d3 = k * 3;
        const rx = pd[d3], ry = pd[d3 + 1], rz = pd[d3 + 2];
        const u = (v[o] - v[q3]) * rx + (v[o + 1] - v[q3 + 1]) * ry + (v[o + 2] - v[q3 + 2]) * rz;
        if (u <= 0) continue;
        const ti = F[t[i]], tj = F[t[j]];
        const sig = (ti.sigma + tj.sigma) * 0.5, bet = (ti.beta + tj.beta) * 0.5;
        let I = dt * (1 - pq[k]) * (sig * u + bet * u * u);
        if (I > u * 0.5) I = u * 0.5;
        const fi = this.frozen(i) ? 0 : (this.frozen(j) ? 1 : 0.5), fj = this.frozen(j) ? 0 : (this.frozen(i) ? 1 : 0.5);
        v[o] -= I * rx * fi; v[o + 1] -= I * ry * fi; v[o + 2] -= I * rz * fi;
        v[q3] += I * rx * fj; v[q3 + 1] += I * ry * fj; v[q3 + 2] += I * rz * fj;
      }
    }
    // 3. advect
    for (let i = 0; i < n * 3; i++) { p[i] = x[i]; x[i] += v[i] * dt; }
    // 4. neighbours
    this.buildGrid();
    this.findPairs();
    // 5. densities
    const rho = this.rho, rhoN = this.rhoN;
    rho.fill(0, 0, n); rhoN.fill(0, 0, n);
    for (let k = 0; k < this.np; k++) {
      const a = 1 - pq[k], a2 = a * a, a3 = a2 * a;
      rho[pi[k]] += a2; rho[pj[k]] += a2; rhoN[pi[k]] += a3; rhoN[pj[k]] += a3;
    }
    // 6. double density relaxation (Jacobi, mass weighted so heavy fluids sink)
    const k0 = this.k, kn = this.kNear, r0 = this.rho0, dt2 = dt * dt;
    for (let k = 0; k < this.np; k++) {
      const i = pi[k], j = pj[k];
      const ti = t[i], tj = t[j];
      const Pi = k0 * F[ti].stiff * (rho[i] - r0), Pj = k0 * F[tj].stiff * (rho[j] - r0);
      const a = 1 - pq[k];
      const D = dt2 * ((Pi + Pj) * 0.5 * a + kn * (rhoN[i] + rhoN[j]) * 0.5 * a * a);
      if (D <= 0 && false) continue;
      let mi = F[ti].rho, mj = F[tj].rho;
      const fi0 = this.frozen(i), fj0 = this.frozen(j);
      if (fi0 && fj0) continue;
      let wi = fi0 ? 0 : (fj0 ? 1 : mj / (mi + mj)), wj = fj0 ? 0 : (fi0 ? 1 : mi / (mi + mj));
      const d3 = k * 3, o = i * 3, q3 = j * 3;
      const dx = pd[d3] * D, dy = pd[d3 + 1] * D, dz = pd[d3 + 2] * D;
      x[o] -= dx * wi; x[o + 1] -= dy * wi; x[o + 2] -= dz * wi;
      x[q3] += dx * wj; x[q3 + 1] += dy * wj; x[q3 + 2] += dz * wj;
      // reactions
      if (ti !== tj) this.react(i, j, ti, tj, dt);
    }
    // 7. collisions
    this.collideStatics();
    this.collideBodies(dt);
    // 8. velocities
    const inv = 1 / dt, vmax = 30;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      let vx = (x[o] - p[o]) * inv, vy = (x[o + 1] - p[o + 1]) * inv, vz = (x[o + 2] - p[o + 2]) * inv;
      const sp = vx * vx + vy * vy + vz * vz;
      if (sp > vmax * vmax) { const f = vmax / Math.sqrt(sp); vx *= f; vy *= f; vz *= f; }
      v[o] = vx; v[o + 1] = vy; v[o + 2] = vz;
      // heat bookkeeping
      if (t[i] === STONE && this.heat[i] > 0) this.heat[i] -= dt * 0.6;
      if (t[i] === OIL && this.heat[i] > 0) {
        this.heat[i] += dt;
        if (this.heat[i] > 2.5) { this.events.push({ type: 'fire', x: x[o], y: x[o + 1], z: x[o + 2] }); this.dead = this.dead || new Set(); this.dead.add(i); }
        else if (Math.random() < dt * 8) this.events.push({ type: 'fire', x: x[o], y: x[o + 1], z: x[o + 2] });
      }
    }
    this.postStep();
    for (let i = this.n - 1; i >= 0; i--) if (x[i * 3 + 1] < -30) this.remove(i);
  }

  frozen(i) { return this.t[i] === STONE && this.heat[i] <= 0; }

  react(i, j, ti, tj, dt) {
    const x = this.x;
    if ((ti === LAVA && tj === WATER) || (tj === LAVA && ti === WATER)) {
      const lava = ti === LAVA ? i : j, water = ti === LAVA ? j : i;
      if (Math.random() < dt * 10) {
        this.t[lava] = STONE; this.heat[lava] = 1.0;
        this.events.push({ type: 'steam', x: x[water * 3], y: x[water * 3 + 1], z: x[water * 3 + 2] });
        // the water flashes to steam
        this.x[water * 3 + 1] += 0.05; this.t[water] = WATER; this.dead = this.dead || new Set(); this.dead.add(water);
      }
    } else if ((ti === LAVA && tj === OIL) || (tj === LAVA && ti === OIL)) {
      const oil = ti === OIL ? i : j;
      if (this.heat[oil] <= 0) this.heat[oil] = 0.01;
    } else if (ti === OIL && tj === OIL) {
      if (this.heat[i] > 0.3 && this.heat[j] <= 0 && Math.random() < dt * 6) this.heat[j] = 0.01;
      if (this.heat[j] > 0.3 && this.heat[i] <= 0 && Math.random() < dt * 6) this.heat[i] = 0.01;
    }
  }

  ignite(cx, cy, cz, rad) {
    for (let i = 0; i < this.n; i++) if (this.t[i] === OIL && this.heat[i] <= 0) {
      const o = i * 3;
      if (Math.hypot(this.x[o] - cx, this.x[o + 1] - cy, this.x[o + 2] - cz) < rad) this.heat[i] = 0.01;
    }
  }

  postStep() {
    if (this.dead && this.dead.size) {
      const arr = [...this.dead].sort((a, b) => b - a);
      for (const i of arr) if (i < this.n) this.remove(i);
      this.dead.clear();
    }
  }

  collideStatics() {
    const n = this.n, x = this.x, p = this.p, r = this.r;
    for (const b of this.statics) {
      const x0 = b.min[0] - r, y0 = b.min[1] - r, z0 = b.min[2] - r, x1 = b.max[0] + r, y1 = b.max[1] + r, z1 = b.max[2] + r;
      for (let i = 0; i < n; i++) {
        const o = i * 3, px = x[o], py = x[o + 1], pz = x[o + 2];
        if (px <= x0 || px >= x1 || py <= y0 || py >= y1 || pz <= z0 || pz >= z1) continue;
        // push out along the smallest overlap
        const ox0 = px - x0, ox1 = x1 - px, oy0 = py - y0, oy1 = y1 - py, oz0 = pz - z0, oz1 = z1 - pz;
        let m = ox0, ax = 0, sgn = -1;
        if (ox1 < m) { m = ox1; ax = 0; sgn = 1; }
        if (oy0 < m) { m = oy0; ax = 1; sgn = -1; }
        if (oy1 < m) { m = oy1; ax = 1; sgn = 1; }
        if (oz0 < m) { m = oz0; ax = 2; sgn = -1; }
        if (oz1 < m) { m = oz1; ax = 2; sgn = 1; }
        x[o + ax] += sgn * m;
        // friction: damp tangential motion relative to the wall, kill normal motion
        const fr = 0.15;
        for (let a = 0; a < 3; a++) {
          if (a === ax) p[o + a] = x[o + a] + (x[o + a] - p[o + a]) * 0.0; // no bounce
          else p[o + a] = p[o + a] + (x[o + a] - p[o + a]) * fr;
        }
      }
    }
  }

  collideBodies(dt) {
    if (!this.colliders.length || !this.n) return;
    const x = this.x, p = this.p, r = this.r, inv = 1 / this.h, cs = this.cellStart, sorted = this.sorted, F = FLUIDS;
    const loc = [0, 0, 0], nrm = [0, 0, 0];
    for (const c of this.colliders) {
      const b = c.body;
      if (!b.world && !c.isPlayer) continue;
      b.updateAABB && b.aabbNeedsUpdate && b.updateAABB();
      const lo = b.aabb.lowerBound, hi = b.aabb.upperBound;
      const ax0 = Math.floor((lo.x - r) * inv), ay0 = Math.floor((lo.y - r) * inv), az0 = Math.floor((lo.z - r) * inv);
      const ax1 = Math.floor((hi.x + r) * inv), ay1 = Math.floor((hi.y + r) * inv), az1 = Math.floor((hi.z + r) * inv);
      if ((ax1 - ax0 + 1) * (ay1 - ay0 + 1) * (az1 - az0 + 1) > 4000) continue;
      const bp = b.position, bq = b.quaternion, bv = b.velocity, bw = b.angularVelocity;
      const dyn = b.type === 1 && b.mass > 0;
      const visited = new Set();
      for (let cx = ax0; cx <= ax1; cx++) for (let cy = ay0; cy <= ay1; cy++) for (let cz = az0; cz <= az1; cz++) {
        const cell = this.hashCell(cx, cy, cz);
        if (visited.has(cell)) continue;
        visited.add(cell);
        for (let k = cs[cell], e = cs[cell + 1]; k < e; k++) {
          const i = sorted[k];
          if (i >= this.n) continue;
          const o = i * 3;
          let px = x[o], py = x[o + 1], pz = x[o + 2];
          if (px < lo.x - r || px > hi.x + r || py < lo.y - r || py > hi.y + r || pz < lo.z - r || pz > hi.z + r) continue;
          for (const s of c.shapes) {
            // world -> body local
            let lx = px - bp.x, ly = py - bp.y, lz = pz - bp.z;
            rotInv(bq, lx, ly, lz, loc);
            lx = loc[0]; ly = loc[1]; lz = loc[2];
            if (s.off) { lx -= s.off[0]; ly -= s.off[1]; lz -= s.off[2]; }
            if (s.q) { rotInvArr(s.q, lx, ly, lz, loc); lx = loc[0]; ly = loc[1]; lz = loc[2]; }
            let depth = 0, nx = 0, ny = 0, nz = 0;
            if (s.kind === 'sphere') {
              const d = Math.hypot(lx, ly, lz);
              depth = s.r + r - d;
              if (depth <= 0) continue;
              if (d > 1e-6) { nx = lx / d; ny = ly / d; nz = lz / d; } else ny = 1;
            } else if (s.kind === 'box') {
              const hx = s.he[0], hy = s.he[1], hz = s.he[2];
              const qx = Math.abs(lx) - hx, qy = Math.abs(ly) - hy, qz = Math.abs(lz) - hz;
              if (qx > r || qy > r || qz > r) continue;
              if (qx > 0 || qy > 0 || qz > 0) {
                // outside, within radius: nearest point on surface
                const ex = Math.max(qx, 0), ey = Math.max(qy, 0), ez = Math.max(qz, 0);
                const d = Math.hypot(ex, ey, ez);
                depth = r - d;
                if (depth <= 0) continue;
                nx = Math.sign(lx) * ex / d; ny = Math.sign(ly) * ey / d; nz = Math.sign(lz) * ez / d;
              } else {
                // inside: leave through the nearest face
                if (qx >= qy && qx >= qz) { nx = Math.sign(lx) || 1; depth = r - qx; }
                else if (qy >= qz) { ny = Math.sign(ly) || 1; depth = r - qy; }
                else { nz = Math.sign(lz) || 1; depth = r - qz; }
              }
            } else if (s.kind === 'cyl') {
              const rd = Math.hypot(lx, lz), qr = rd - s.r, qy = Math.abs(ly) - s.hh;
              if (qr > r || qy > r) continue;
              if (qr > 0 && qy > 0) {
                const d = Math.hypot(qr, qy);
                depth = r - d; if (depth <= 0) continue;
                nx = lx / rd * qr / d; nz = lz / rd * qr / d; ny = Math.sign(ly) * qy / d;
              } else if (qr >= qy) {
                depth = r - qr; nx = rd > 1e-6 ? lx / rd : 1; nz = rd > 1e-6 ? lz / rd : 0;
              } else { depth = r - qy; ny = Math.sign(ly) || 1; }
            }
            // normal back to world
            if (s.q) { rotArr(s.q, nx, ny, nz, nrm); nx = nrm[0]; ny = nrm[1]; nz = nrm[2]; }
            rot(bq, nx, ny, nz, nrm); nx = nrm[0]; ny = nrm[1]; nz = nrm[2];
            // push the particle out
            x[o] += nx * depth; x[o + 1] += ny * depth; x[o + 2] += nz * depth;
            px = x[o]; py = x[o + 1]; pz = x[o + 2];
            // relative velocity at contact
            const rx = px - bp.x, ry = py - bp.y, rz = pz - bp.z;
            const vbx = bv.x + bw.y * rz - bw.z * ry, vby = bv.y + bw.z * rx - bw.x * rz, vbz = bv.z + bw.x * ry - bw.y * rx;
            let vpx = (px - p[o]) / dt, vpy = (py - p[o + 1]) / dt, vpz = (pz - p[o + 2]) / dt;
            const rvx = vpx - vbx, rvy = vpy - vby, rvz = vpz - vbz;
            const vn = rvx * nx + rvy * ny + rvz * nz;
            let dvx = 0, dvy = 0, dvz = 0;
            if (vn < 0) { dvx = -vn * nx; dvy = -vn * ny; dvz = -vn * nz; }
            // tangential friction (more for viscous fluids)
            const tx = rvx - vn * nx, ty = rvy - vn * ny, tz = rvz - vn * nz;
            const fr = Math.min(0.5, 0.05 + F[this.t[i]].sigma * 0.05);
            dvx -= tx * fr; dvy -= ty * fr; dvz -= tz * fr;
            vpx += dvx; vpy += dvy; vpz += dvz;
            p[o] = px - vpx * dt; p[o + 1] = py - vpy * dt; p[o + 2] = pz - vpz * dt;
            // the push-out itself also transfers momentum: treat the depth as a velocity change
            const m = this.particleMass * F[this.t[i]].rho / 1000 * this.coupling;
            const jx = -(dvx + nx * depth / dt * this.pushK) * m, jy = -(dvy + ny * depth / dt * this.pushK) * m, jz = -(dvz + nz * depth / dt * this.pushK) * m;
            if (dyn) {
              c.imp[0] += jx; c.imp[1] += jy; c.imp[2] += jz;
              c.ang[0] += ry * jz - rz * jy; c.ang[1] += rz * jx - rx * jz; c.ang[2] += rx * jy - ry * jx;
            }
            c.submerged++;
            if (F[this.t[i]].hot && this.heat[i] > 0) c.hot++;
            break;
          }
        }
      }
    }
  }
}

function rot(q, x, y, z, out) {
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
  out[0] = ix * qw + iw * -qx + iy * -qz - iz * -qy;
  out[1] = iy * qw + iw * -qy + iz * -qx - ix * -qz;
  out[2] = iz * qw + iw * -qz + ix * -qy - iy * -qx;
}
function rotInv(q, x, y, z, out) { rot({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, x, y, z, out); }
function rotArr(q, x, y, z, out) { rot({ x: q[0], y: q[1], z: q[2], w: q[3] }, x, y, z, out); }
function rotInvArr(q, x, y, z, out) { rot({ x: -q[0], y: -q[1], z: -q[2], w: q[3] }, x, y, z, out); }
