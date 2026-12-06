// Plonk Studio — touch + mouse friendly building tools.
import * as THREE from './three.module.min.js';
import { World, defaultPart, newId, PALETTE, MATERIALS, BEHAVIOURS, SHAPES } from './engine.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SNAP = 0.5;
const snap = v => Math.round(v / SNAP) * SNAP;

export class Studio {
  constructor(app) {
    this.app = app;
    this.raycaster = new THREE.Raycaster();
    this.selBox = new THREE.BoxHelper(undefined, 0xffaa33);
    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x5ce1e6, transparent: true, opacity: .35, depthWrite: false }));
    this.tool = 'select'; this.shape = 'box'; this.color = '#a3a2a5'; this.step = 1;
    this.undoStack = [];
    this.cam = { target: new THREE.Vector3(0, 0, 0), yaw: .7, pitch: .6, dist: 35 };
    this.bindUI();
  }

  open(game) {
    this.game = game;
    this.app.setScreen('studio');
    this.world = new World(this.app.scene);
    this.world.load(game, { editing: true });
    this.app.scene.add(this.selBox, this.ghost);
    this.selBox.visible = false; this.ghost.visible = false;
    $('stName').value = game.name;
    this.select(null); this.undoStack = [];
    this.setTool('select');
    this.cam.target.copy(this.world.spawnPoint());
    this.active = true;
    this.attachPointer();
  }
  close() {
    this.active = false;
    this.detachPointer();
    this.world.clear(); this.app.scene.remove(this.world.root, this.selBox, this.ghost);
  }

  snapshot() { this.undoStack.push(JSON.stringify(this.game.parts)); if (this.undoStack.length > 60) this.undoStack.shift(); this.dirty = true; }
  undo() {
    const s = this.undoStack.pop(); if (!s) return this.app.toast('Nothing to undo');
    this.game.parts = JSON.parse(s); const sel = this.sel && this.sel.id;
    this.world.load(this.game, { editing: true });
    this.select(this.game.parts.find(p => p.id === sel) || null);
  }

  // ---------- UI ----------
  bindUI() {
    $('stTools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.setTool(b.dataset.tool); });
    $('stShapes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.shape = b.dataset.shape; [...$('stShapes').children].forEach(c => c.classList.toggle('active', c === b)); });
    $('stUndo').onclick = () => this.undo();
    $('stName').oninput = e => { this.game.name = e.target.value || 'Untitled'; this.dirty = true; };
    $('stSave').onclick = () => this.save(true);
    $('stTest').onclick = () => { this.save(false); this.app.play(this.game, { fromStudio: true }); };
    $('stExit').onclick = () => { this.save(false); this.close(); this.app.showHub('create'); };
    $('stPublish').onclick = () => { this.save(false); this.app.publish(this.game); };
    $('stSettings').onclick = () => this.gameSettings();
    $('stUi').onclick = () => this.uiEditor();
    window.addEventListener('keydown', e => {
      if (!this.active || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); return this.undo(); }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD') { e.preventDefault(); return this.duplicate(); }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); return this.save(true); }
      const tools = { Digit1: 'select', Digit2: 'add', Digit3: 'move', Digit4: 'paint', Digit5: 'erase' };
      if (tools[e.code]) return this.setTool(tools[e.code]);
      if ((e.code === 'Delete' || e.code === 'Backspace') && this.sel) return this.deleteSel();
      if (this.sel) {
        const k = { KeyQ: [1, -1], KeyE: [1, 1] }[e.code];
        if (k) return this.nudge('p', k[0], k[1] * this.step);
        if (e.code === 'KeyR') return this.rotate(e.shiftKey ? -15 : 15);
      }
      const pan = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.code];
      if (pan) this.panCam(pan[0] * 3, pan[1] * 3);
    });
  }
  setTool(t) {
    this.tool = t;
    [...$('stTools').children].forEach(c => c.classList.toggle('active', c.dataset.tool === t));
    $('stShapes').classList.toggle('hidden', t !== 'add');
    const hints = {
      select: 'Tap a part to select it · drag to orbit · pinch / scroll to zoom · two fingers to pan',
      add: 'Tap any surface to stick a new part onto it',
      move: this.sel ? 'Tap a surface to move the selected part there' : 'Select a part first, then tap where it should go',
      paint: 'Tap parts to paint them with the current colour',
      erase: 'Tap parts to delete them',
    };
    $('stHint').textContent = hints[t];
  }
  gameSettings() {
    const g = this.game;
    this.app.modal(`<h2>Game settings</h2><div class="form">
      <label>Description<textarea id="gsDesc" rows="3"></textarea></label>
      <label>Sky colour<input type="color" id="gsSky"></label>
      <label class="check"><input type="checkbox" id="gsCoins"> Win by collecting every coin</label>
      <label class="check"><input type="checkbox" id="gsHang"> Hangout (no timer)</label>
      </div><button class="btn" id="gsOk">Done</button> <button class="btn ghost" id="gsExport">⬇ Export file</button>`);
    $('gsDesc').value = g.desc || ''; $('gsSky').value = g.sky || '#8fd3ff';
    $('gsCoins').checked = !!(g.rules && g.rules.winOnAllCoins); $('gsHang').checked = !!(g.rules && g.rules.hangout);
    $('gsSky').oninput = e => { g.sky = e.target.value; this.world.applySky(g.sky); };
    $('gsOk').onclick = () => { g.desc = $('gsDesc').value; g.rules = Object.assign(g.rules || {}, { winOnAllCoins: $('gsCoins').checked, hangout: $('gsHang').checked }); this.dirty = true; this.app.closeModal(); };
    $('gsExport').onclick = () => this.app.exportGame(g);
  }

  // ---------- game UI (on-screen text) ----------
  uiEditor() {
    const g = this.game; g.ui ||= [];
    const POS = { tl: 'Top left', top: 'Top', tr: 'Top right', left: 'Left', center: 'Centre', right: 'Right', bl: 'Bottom left', bottom: 'Bottom', br: 'Bottom right' };
    const row = (u, i) => `<div class="card" style="background:var(--panel2);margin-bottom:8px;padding:10px">
      <textarea data-i="${i}" data-f="text" rows="2" maxlength="160" style="width:100%">${esc(u.text)}</textarea>
      <div class="props-row" style="margin-top:6px">
        <select data-i="${i}" data-f="pos">${Object.entries(POS).map(([k, v]) => `<option value="${k}" ${u.pos === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <select data-i="${i}" data-f="size">${['s', 'm', 'l', 'xl'].map(k => `<option value="${k}" ${u.size === k ? 'selected' : ''}>${{ s: 'Small', m: 'Medium', l: 'Large', xl: 'Huge' }[k]}</option>`).join('')}</select>
        <select data-i="${i}" data-f="when">${[['always', 'Always'], ['start', 'First 5 seconds'], ['win', 'When you win']].map(([k, v]) => `<option value="${k}" ${u.when === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <select data-i="${i}" data-f="bg">${[['dark', 'Dark box'], ['light', 'Light box'], ['none', 'No box']].map(([k, v]) => `<option value="${k}" ${u.bg === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <input type="color" data-i="${i}" data-f="color" value="${u.color || '#ffffff'}" title="Text colour">
        <button class="pbtn" data-del="${i}" style="background:var(--bad)">🗑</button>
      </div></div>`;
    const draw = () => {
      this.app.modal(`<h2>🖼 Game UI</h2><p class="muted small">On-screen text for your game. Use <b>{coins}</b>, <b>{total}</b>, <b>{time}</b> and <b>{name}</b> to show live values.</p>
        <div class="form" id="uiList">${g.ui.map(row).join('') || '<p class="muted">No UI yet.</p>'}</div>
        <button class="btn" id="uiAdd">＋ Add text</button> <button class="btn accent" id="uiDone">Done</button>`);
      $('uiAdd').onclick = () => { g.ui.push({ text: 'Coins: {coins}/{total}', pos: 'top', size: 'm', when: 'always', bg: 'dark', color: '#ffffff' }); this.dirty = true; draw(); };
      $('uiDone').onclick = () => this.app.closeModal();
      $('uiList').querySelectorAll('[data-f]').forEach(el => el.oninput = el.onchange = () => { g.ui[+el.dataset.i][el.dataset.f] = el.value; this.dirty = true; });
      $('uiList').querySelectorAll('[data-del]').forEach(el => el.onclick = () => { g.ui.splice(+el.dataset.del, 1); this.dirty = true; draw(); });
    };
    draw();
  }

  // ---------- selection & properties ----------
  select(d) {
    this.sel = d;
    const P = d && this.world.parts.find(P => P.d === d);
    if (P) { this.selBox.setFromObject(P.mesh); this.selBox.visible = true; } else this.selBox.visible = false;
    this.renderProps();
    if (this.tool === 'move') this.setTool('move');
  }
  changed(d, record = true) {
    if (record) this.snapshot();
    this.world.refreshPart(d);
    if (d === this.sel) { const P = this.world.parts.find(P => P.d === d); this.selBox.setFromObject(P.mesh); }
  }
  nudge(key, axis, amt) {
    const d = this.sel; if (!d) return;
    this.snapshot();
    if (key === 's') d.s[axis] = Math.max(.2, +(d.s[axis] + amt).toFixed(2));
    else d.p[axis] = +(d.p[axis] + amt).toFixed(2);
    this.changed(d, false); this.renderPropsValues();
  }
  rotate(deg) { const d = this.sel; if (!d) return; this.snapshot(); d.ry = ((d.ry || 0) + deg + 360) % 360; this.changed(d, false); this.renderPropsValues(); }
  duplicate() {
    if (!this.sel) return; this.snapshot();
    const c = JSON.parse(JSON.stringify(this.sel)); c.id = newId(); c.p[1] += this.sel.s[1];
    this.game.parts.push(c); this.world.addPart(c); this.select(c);
  }
  deleteSel() {
    const d = this.sel; if (!d) return; this.snapshot();
    this.game.parts.splice(this.game.parts.indexOf(d), 1); this.world.removePart(d); this.select(null);
  }
  renderProps() {
    const el = $('stProps'), d = this.sel;
    el.classList.toggle('hidden', !d);
    if (!d) return;
    const axes = ['X', 'Y', 'Z'];
    const steps = [.5, 1, 4];
    el.innerHTML = `
      <div class="props-row" style="justify-content:space-between"><b>${{ box: 'Block', wedge: 'Wedge', cyl: 'Cylinder', sphere: 'Ball' }[d.t]}</b>
        <span><button class="pbtn" data-act="dup" title="Duplicate (Ctrl+D)">⧉</button> <button class="pbtn" data-act="del" style="background:var(--bad)">🗑</button> <button class="pbtn" data-act="close">✕</button></span></div>
      <h4>Step</h4><div class="props-row">${steps.map(s => `<button class="pbtn ${s === this.step ? 'on' : ''}" data-step="${s}" style="${s === this.step ? 'background:var(--accent)' : ''}">${s}</button>`).join('')}</div>
      <h4>Position</h4>${axes.map((a, i) => `<div class="nudge"><b>${a}</b><button data-k="p" data-a="${i}" data-d="-1">−</button><span class="pv" data-pv="p${i}"></span><button data-k="p" data-a="${i}" data-d="1">+</button><span></span></div>`).join('')}
      <h4>Size</h4>${axes.map((a, i) => `<div class="nudge"><b>${a}</b><button data-k="s" data-a="${i}" data-d="-1">−</button><span class="pv" data-pv="s${i}"></span><button data-k="s" data-a="${i}" data-d="1">+</button><span></span></div>`).join('')}
      <h4>Rotate</h4><div class="props-row"><button class="pbtn" data-rot="-15">⟲ 15°</button><span class="pv" data-pv="ry"></span><button class="pbtn" data-rot="15">⟳ 15°</button><button class="pbtn" data-rot="90">90°</button></div>
      <h4>Colour</h4><div class="colors">${PALETTE.map(c => `<button data-col="${c}" style="background:${c}" class="${c === d.c ? 'active' : ''}"></button>`).join('')}</div>
      <div class="props-row" style="margin-top:5px"><input type="color" id="pColor" value="${d.c}"> custom</div>
      <h4>Shape</h4><select id="pShape">${SHAPES.map(s => `<option ${s === d.t ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <h4>Material</h4><select id="pMat">${MATERIALS.map(s => `<option ${s === d.m ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <h4>Behaviour</h4><select id="pBeh">${Object.entries(BEHAVIOURS).map(([k, v]) => `<option value="${k}" ${k === d.b ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <div id="pExtra"></div>`;
    this.renderExtra(); this.renderPropsValues();
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k) return this.nudge(b.dataset.k, +b.dataset.a, +b.dataset.d * this.step);
      if (b.dataset.rot) return this.rotate(+b.dataset.rot);
      if (b.dataset.step) { this.step = +b.dataset.step; return this.renderProps(); }
      if (b.dataset.col) { this.color = b.dataset.col; this.snapshot(); d.c = b.dataset.col; this.changed(d, false); return this.renderProps(); }
      if (b.dataset.act === 'dup') return this.duplicate();
      if (b.dataset.act === 'del') return this.deleteSel();
      if (b.dataset.act === 'close') return this.select(null);
    };
    $('pColor').onchange = e => { this.color = e.target.value; this.snapshot(); d.c = e.target.value; this.changed(d, false); };
    $('pShape').onchange = e => { this.snapshot(); d.t = e.target.value; this.changed(d, false); };
    $('pMat').onchange = e => { this.snapshot(); d.m = e.target.value; this.changed(d, false); };
    $('pBeh').onchange = e => { this.snapshot(); d.b = e.target.value; d.a = {}; this.changed(d, false); this.renderExtra(); };
  }
  renderExtra() {
    const d = this.sel, ex = $('pExtra'); const a = d.a || (d.a = {});
    const num = (key, label, def, min, max, step) => `<label class="props-row" style="margin-top:6px">${label}<input type="range" data-ak="${key}" min="${min}" max="${max}" step="${step}" value="${a[key] ?? def}" style="flex:1"></label>`;
    let h = '';
    if (d.b === 'move') h = `<h4>Mover</h4><select data-ak="axis">${['x', 'y', 'z'].map(x => `<option ${x === (a.axis || 'x') ? 'selected' : ''}>${x}</option>`).join('')}</select>${num('dist', 'Distance', 8, 1, 60, 1)}${num('speed', 'Speed', 1, .1, 4, .1)}`;
    if (d.b === 'spin') h = `<h4>Spinner</h4>${num('speed', 'Speed', 1, -4, 4, .1)}`;
    if (d.b === 'bounce') h = `<h4>Bounce</h4>${num('power', 'Power', 70, 20, 160, 5)}`;
    if (d.b === 'sign') h = `<h4>Sign text</h4><textarea data-ak="text" rows="2" maxlength="120" style="width:100%;border-radius:8px;background:#100e24;color:#fff;border:1px solid var(--panel2);padding:6px" placeholder="Welcome to my game!">${esc(a.text || '')}</textarea><label class="props-row" style="margin-top:6px">Text colour <input type="color" data-ak="color" value="${a.color || '#ffffff'}"></label>`;
    if (d.b === 'message') h = `<h4>Message (shown when touched)</h4><textarea data-ak="text" rows="2" maxlength="120" style="width:100%;border-radius:8px;background:#100e24;color:#fff;border:1px solid var(--panel2);padding:6px" placeholder="You found the secret room!">${esc(a.text || '')}</textarea>`;
    if (d.b === 'move' || d.b === 'spin') h += `<label class="props-row" style="margin-top:6px"><input type="checkbox" data-ak="deadly" ${a.deadly ? 'checked' : ''}> Deadly (kills on touch)</label>`;
    ex.innerHTML = h;
    ex.querySelectorAll('[data-ak]').forEach(inp => inp.onchange = () => {
      this.snapshot();
      a[inp.dataset.ak] = inp.type === 'checkbox' ? inp.checked : (inp.tagName === 'SELECT' || inp.tagName === 'TEXTAREA' || inp.type === 'color') ? inp.value : +inp.value;
      this.changed(d, false);
    });
  }
  renderPropsValues() {
    const d = this.sel; if (!d) return;
    document.querySelectorAll('#stProps [data-pv]').forEach(s => {
      const k = s.dataset.pv; s.textContent = k === 'ry' ? (d.ry || 0) + '°' : d[k[0]][+k[1]];
      s.style.textAlign = 'center';
    });
  }

  // ---------- pointer / camera ----------
  attachPointer() {
    const el = this.app.renderer.domElement;
    const ptrs = new Map(); let moved = 0, last2 = null, downAt = null;
    this._down = e => {
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button });
      if (ptrs.size === 1) { moved = 0; downAt = { x: e.clientX, y: e.clientY }; }
      last2 = null;
    };
    this._move = e => {
      const p = ptrs.get(e.pointerId);
      if (!p) { if (this.tool === 'add' && e.pointerType === 'mouse') this.updateGhost(e); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved < 6) return;
        if (p.b === 1 || (p.b === 2 && e.shiftKey)) this.panCam(-dx * this.cam.dist * .0016, -dy * this.cam.dist * .0016, true);
        else { this.cam.yaw -= dx * .008; this.cam.pitch = THREE.MathUtils.clamp(this.cam.pitch + dy * .006, .05, 1.5); }
      } else if (ptrs.size === 2) {
        moved = 99;
        const [a, b] = [...ptrs.values()];
        const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (last2) {
          this.cam.dist = THREE.MathUtils.clamp(this.cam.dist * last2.dist / dist, 6, 400);
          this.panCam(-(cx - last2.cx) * this.cam.dist * .0016, -(cy - last2.cy) * this.cam.dist * .0016, true);
        }
        last2 = { cx, cy, dist };
      }
    };
    this._up = e => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      ptrs.delete(e.pointerId); last2 = null;
      if (ptrs.size === 0 && moved < 6 && p.b === 0) this.tap(e);
    };
    this._wheel = e => { this.cam.dist = THREE.MathUtils.clamp(this.cam.dist * (1 + Math.sign(e.deltaY) * .12), 6, 400); };
    this._ctx = e => e.preventDefault();
    el.addEventListener('pointerdown', this._down);
    window.addEventListener('pointermove', this._move);
    window.addEventListener('pointerup', this._up);
    window.addEventListener('pointercancel', this._up);
    el.addEventListener('wheel', this._wheel, { passive: true });
    el.addEventListener('contextmenu', this._ctx);
  }
  detachPointer() {
    const el = this.app.renderer.domElement;
    el.removeEventListener('pointerdown', this._down);
    window.removeEventListener('pointermove', this._move);
    window.removeEventListener('pointerup', this._up);
    window.removeEventListener('pointercancel', this._up);
    el.removeEventListener('wheel', this._wheel);
    el.removeEventListener('contextmenu', this._ctx);
  }
  panCam(dx, dz, screen = false) {
    const f = new THREE.Vector3(-Math.sin(this.cam.yaw), 0, -Math.cos(this.cam.yaw));
    const r = new THREE.Vector3(-f.z, 0, f.x);
    if (screen) { this.cam.target.addScaledVector(r, dx); this.cam.target.y += -dz * Math.cos(this.cam.pitch) * .8; this.cam.target.addScaledVector(f, -dz * Math.sin(this.cam.pitch)); }
    else { this.cam.target.addScaledVector(r, dx); this.cam.target.addScaledVector(f, -dz); }
  }
  pick(e) {
    const r = this.app.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.app.camera);
    const hits = this.raycaster.intersectObjects(this.world.root.children.filter(o => o.isMesh), false);
    if (hits.length) return hits[0];
    // fall back to the y=0 plane so you can always build
    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt)) return { point: pt, face: { normal: new THREE.Vector3(0, 1, 0) }, object: null };
    return null;
  }
  placementFor(hit, size) {
    const n = hit.face.normal.clone();
    if (hit.object) n.transformDirection(hit.object.matrixWorld);
    const ax = Math.abs(n.x) > Math.abs(n.y) ? (Math.abs(n.x) > Math.abs(n.z) ? 0 : 2) : (Math.abs(n.y) > Math.abs(n.z) ? 1 : 2);
    const p = hit.point.clone();
    const out = [snap(p.x), snap(p.y), snap(p.z)];
    out[ax] = +(p.getComponent(ax) + Math.sign(n.getComponent(ax)) * size[ax] / 2).toFixed(2);
    return out;
  }
  updateGhost(e) {
    const hit = this.pick(e); if (!hit) { this.ghost.visible = false; return; }
    const s = [4, 1, 4]; const p = this.placementFor(hit, s);
    this.ghost.visible = true; this.ghost.position.set(...p); this.ghost.scale.set(...s);
  }
  tap(e) {
    const hit = this.pick(e);
    const d = hit && hit.object && hit.object.userData.part;
    switch (this.tool) {
      case 'select': this.select(d || null); break;
      case 'add': {
        if (!hit) return;
        const s = this.shape === 'sphere' ? [4, 4, 4] : this.shape === 'cyl' ? [4, 2, 4] : this.shape === 'wedge' ? [4, 4, 6] : [4, 1, 4];
        const part = defaultPart({ t: this.shape, s, c: this.color, p: this.placementFor(hit, s) });
        this.snapshot(); this.game.parts.push(part); this.world.addPart(part); this.select(part);
        break;
      }
      case 'move': {
        if (!this.sel || !hit || d === this.sel) return;
        this.snapshot(); this.sel.p = this.placementFor(hit, this.sel.s); this.changed(this.sel, false); this.renderPropsValues(); break;
      }
      case 'paint': if (d) { this.snapshot(); d.c = this.color; this.changed(d, false); } break;
      case 'erase': if (d) { this.select(d); this.deleteSel(); } break;
    }
  }

  save(announce) {
    this.game.updated = Date.now();
    // thumbnail from a nice angle
    const sv = [this.selBox.visible, this.ghost.visible]; this.selBox.visible = this.ghost.visible = false;
    try { this.game.thumb = this.app.thumbFor(this.world); } catch { }
    [this.selBox.visible, this.ghost.visible] = sv;
    this.app.saveMyGame(this.game);
    this.dirty = false;
    if (announce) this.app.toast('Saved ✔');
  }

  update(dt) {
    if (!this.active) return;
    this.world.update(0); // keep static in editor
    const c = this.cam, cp = Math.cos(c.pitch);
    this.app.camera.position.set(c.target.x + Math.sin(c.yaw) * cp * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * cp * c.dist);
    this.app.camera.lookAt(c.target);
    if (this.tool !== 'add') this.ghost.visible = false;
  }
}
