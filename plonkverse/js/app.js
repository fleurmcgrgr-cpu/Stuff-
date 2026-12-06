// Plonkverse — main app: hub, avatar editor, play mode, studio glue, PWA.
import * as THREE from './three.module.min.js';
import { World, makeLights, renderThumb } from './engine.js';
import { buildAvatar, animateAvatar, defaultAvatar, AVATAR_OPTIONS, SKIN, CLOTH } from './avatar.js';
import { Player, Input, followCamera } from './player.js';
import { Studio } from './studio.js';
import { FEATURED, level0, blankGame } from './games.js';
import * as GH from './github.js';

const VERSION = '1.0.0';
const DEFAULT_REPO = 'fleurmcgrgr-cpu/Stuff-'; // change this if your repo has a different name
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('pv_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('pv_' + k, JSON.stringify(v)); } catch (e) { toast('Storage full — export some games!'); } },
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeThumb = t => typeof t === 'string' && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(t) ? t : null;

// ---------- sound (tiny synth, no files) ----------
let actx;
function sfx(kind) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    const f = { coin: [880, 1320, .12, 'square'], jump: [300, 520, .12, 'sine'], die: [400, 80, .35, 'sawtooth'], win: [523, 1046, .6, 'triangle'], bounce: [200, 900, .2, 'sine'], cp: [660, 990, .2, 'triangle'], click: [500, 500, .04, 'square'] }[kind];
    if (!f) return;
    o.type = f[3]; o.frequency.setValueAtTime(f[0], t); o.frequency.exponentialRampToValueAtTime(f[1], t + f[2]);
    g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + f[2] + .05);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + f[2] + .06);
  } catch { }
}

let toastTimer;
function toast(msg, ms = 1600) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  if (t.parentNode !== document.body) { t.style.position = 'fixed'; t.style.zIndex = 60; document.body.appendChild(t); }
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

class App {
  constructor() {
    this.settings = Object.assign({ name: 'Plonkling', repo: DEFAULT_REPO, token: '', shadows: !matchMedia('(pointer:coarse)').matches }, store.get('settings', {}));
    this.avatarCfg = Object.assign(defaultAvatar(), store.get('avatar', {}));
    this.myGames = store.get('games', {});
    this.secrets = store.get('secrets', {});

    const canvas = $('view');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = this.settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.camera = new THREE.PerspectiveCamera(70, 1, .1, 1200);
    this.scene = new THREE.Scene();
    this.lights = makeLights(this.scene);

    // avatar preview scene
    this.avScene = new THREE.Scene();
    this.avScene.background = new THREE.Color('#14122b');
    makeLights(this.avScene).sun.castShadow = false;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, .4, 40), new THREE.MeshStandardMaterial({ color: '#2a2654' }));
    pad.position.y = -.2; this.avScene.add(pad);
    this.avCam = new THREE.PerspectiveCamera(40, 1, .1, 100);
    this.avSpin = .4;

    this.studio = new Studio(this);
    this.mode = 'hub';
    this.clock = new THREE.Clock();
    addEventListener('resize', () => this.resize()); this.resize();
    this.bindHub();
    this.showHub('discover');
    this.renderer.setAnimationLoop(() => this.frame());
    this.easterEggs();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const narrow = w < 700;
    this.avCam.aspect = w / h; this.avCam.updateProjectionMatrix();
    if (narrow) { this.avCam.position.set(0, 3, 26); this.avCam.lookAt(0, -1.2, 0); }
    else { this.avCam.position.set(3.2, 2.6, 13); this.avCam.lookAt(3.2, 2.4, 0); }
  }
  setScreen(name) {
    for (const id of ['hub', 'playHud', 'studio']) $(id).classList.toggle('hidden', id !== name);
    this.mode = name === 'playHud' ? 'play' : name;
  }
  toast(m, ms) { toast(m, ms); }
  modal(html) { $('modalBody').innerHTML = html; $('modal').classList.remove('hidden'); }
  closeModal() { $('modal').classList.add('hidden'); }

  // ================= HUB =================
  bindHub() {
    document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sfx('click'); this.showHub(b.dataset.tab); } });
    $('refreshCommunity').onclick = () => this.loadCommunity(true);
    $('newGame').onclick = () => { const g = blankGame(this.settings.name); this.saveMyGame(g); this.studio.open(g); };
    $('importFile').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const g = JSON.parse(await f.text()); if (!Array.isArray(g.parts)) throw 0; g.id = 'g' + Date.now().toString(36); delete g.meta; this.saveMyGame(g); this.renderMyGames(); toast('Imported ' + g.name); }
      catch { toast('That file isn\'t a Plonkverse game'); }
      e.target.value = '';
    };
    $('saveSettings').onclick = () => {
      this.settings.name = $('setName').value.trim() || 'Plonkling';
      this.settings.repo = $('setRepo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
      this.settings.token = $('setToken').value.trim();
      this.settings.shadows = $('setShadows').checked;
      this.renderer.shadowMap.enabled = this.settings.shadows;
      store.set('settings', this.settings); toast('Settings saved'); this.loadCommunity(true);
    };
    $('modal').addEventListener('click', e => { if (e.target.id === 'modal') this.closeModal(); });
    $('versionLine').textContent = 'Plonkverse v' + VERSION + ' · games are shared as GitHub Issues on ' + (this.settings.repo || '(no repo)');
  }

  showHub(tab) {
    if (this.mode !== 'hub') this.setScreen('hub');
    this.hubTab = tab;
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + tab));
    $('hub').classList.toggle('avatar-mode', tab === 'avatar');
    if (tab === 'discover') { this.renderFeatured(); if (!this.communityLoaded) this.loadCommunity(); }
    if (tab === 'create') this.renderMyGames();
    if (tab === 'avatar') this.renderAvatarPanel();
    if (tab === 'settings') { $('setName').value = this.settings.name; $('setRepo').value = this.settings.repo; $('setToken').value = this.settings.token; $('setShadows').checked = this.settings.shadows; }
  }

  card(game, { sub = '', actions = '', thumb, onPlay }) {
    const d = document.createElement('div'); d.className = 'gcard';
    const t = safeThumb(thumb || game.thumb);
    d.innerHTML = `<div class="gthumb" ${t ? `style="background-image:url('${t}')"` : ''}>${t ? '' : '🧱'}</div>
      <div class="gmeta"><div class="gname">${esc(game.name)}</div><div class="gsub">${sub}</div></div>${actions ? `<div class="gactions">${actions}</div>` : ''}`;
    d.addEventListener('click', e => { if (!e.target.closest('.gactions')) onPlay(); });
    return d;
  }
  renderFeatured() {
    const el = $('featured'); el.innerHTML = '';
    const list = FEATURED.map(f => f());
    if (this.secrets.level0) list.push(level0());
    for (const g of list) el.appendChild(this.card(g, { sub: `<span>by ${esc(g.author)}</span><span>${g.parts.length} parts</span>`, thumb: this.featuredThumb(g), onPlay: () => this.play(g) }));
  }
  featuredThumb(g) {
    const key = 'thumb_' + g.id + '_' + VERSION;
    let t = store.get(key);
    if (!t) {
      const sc = new THREE.Scene(); makeLights(sc);
      const w = new World(sc); w.load(g); w.update(0);
      t = this.thumbFor(w, sc); store.set(key, t);
    }
    return t;
  }
  thumbFor(world, scene = this.scene) {
    const box = new THREE.Box3().setFromObject(world.root);
    const sp = world.spawnPoint();
    const size = box.getSize(new THREE.Vector3()).length();
    const cam = new THREE.PerspectiveCamera(60, 16 / 9, .1, 2000);
    const r = Math.min(size * .35, 70);
    cam.position.set(sp.x + r * .8, sp.y + r * .6, sp.z + r);
    cam.lookAt(sp.x, sp.y, sp.z - r * .4);
    return renderThumb(this.renderer, scene, cam);
  }
  async loadCommunity(force) {
    const el = $('community');
    const show = (list, note) => {
      el.innerHTML = '';
      if (note) { const p = document.createElement('p'); p.className = 'muted small'; p.style.gridColumn = '1/-1'; p.textContent = note; el.appendChild(p); }
      if (!list.length && !note) el.innerHTML = '<p class="muted">No community games yet — be the first to publish one from 🛠️ Create!</p>';
      for (const it of list) {
        const c = this.card(it.game, {
          sub: `<span>by ${esc(it.author)}</span><span>👍 ${it.likes}</span>`,
          actions: `<button class="btn" data-like>👍 Like</button><button class="btn" data-remix>🔁 Remix</button>`,
          onPlay: () => this.play(it.game),
        });
        c.querySelector('[data-like]').onclick = () => this.like(it, c);
        c.querySelector('[data-remix]').onclick = () => { const g = JSON.parse(JSON.stringify(it.game)); g.id = 'g' + Date.now().toString(36); g.name += ' (remix)'; g.author = this.settings.name; this.saveMyGame(g); toast('Copied to My games'); this.showHub('create'); };
        el.appendChild(c);
      }
    };
    if (!force) show(GH.cachedGames());
    try {
      const list = await GH.listGames(this.settings.repo, this.settings.token);
      this.communityLoaded = true; show(list);
    } catch (e) { show(GH.cachedGames(), '⚠ ' + e.message + (navigator.onLine ? '' : ' (you\'re offline — showing saved list)')); }
  }
  async like(it, cardEl) {
    if (!this.settings.token) return toast('Add a GitHub token in ⚙ to like games');
    try { await GH.likeGame(this.settings.repo, this.settings.token, it.number); it.likes++; cardEl.querySelector('.gsub span:last-child').textContent = '👍 ' + it.likes; sfx('coin'); toast('Liked!'); }
    catch (e) { toast(e.message, 3000); }
  }

  renderMyGames() {
    const el = $('mygames'); el.innerHTML = '';
    const list = Object.values(this.myGames).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    if (!list.length) el.innerHTML = '<p class="muted">No games yet. Hit <b>＋ New game</b> to open Plonk Studio.</p>';
    for (const g of list) {
      const c = this.card(g, {
        sub: `<span>${g.parts.length} parts</span><span>${g.meta && g.meta.issue ? '🌍 #' + g.meta.issue : 'local'}</span>`,
        actions: `<button class="btn" data-a="edit">✏️ Edit</button><button class="btn" data-a="pub">🚀</button><button class="btn" data-a="exp">⬇</button><button class="btn" data-a="del">🗑</button>`,
        onPlay: () => this.play(g),
      });
      c.querySelector('.gactions').onclick = e => {
        const a = e.target.closest('button')?.dataset.a;
        if (a === 'edit') this.studio.open(g);
        if (a === 'pub') this.publish(g);
        if (a === 'exp') this.exportGame(g);
        if (a === 'del') { this.modal(`<h2>Delete “${esc(g.name)}”?</h2><p class="muted">This only removes your local copy.</p><button class="btn danger" id="cDel">Delete</button><button class="btn ghost" id="cNo">Cancel</button>`); $('cDel').onclick = () => { delete this.myGames[g.id]; store.set('games', this.myGames); this.closeModal(); this.renderMyGames(); }; $('cNo').onclick = () => this.closeModal(); }
      };
      el.appendChild(c);
    }
  }
  saveMyGame(g) { this.myGames[g.id] = g; store.set('games', this.myGames); }
  exportGame(g) {
    const clean = Object.assign({}, g); delete clean.meta;
    const fname = (g.name || 'game').replace(/[^\w\- ]+/g, '').trim().replace(/ +/g, '_') + '.plonk.json';
    if (window.PlonkAndroid) return window.PlonkAndroid.saveFile(fname, JSON.stringify(clean));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(clean)], { type: 'application/json' }));
    a.download = fname; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async publish(g) {
    if (!this.settings.repo) return toast('Set the games repo in ⚙ first', 2500);
    if (!this.settings.token) {
      this.modal(`<h2>Publish to GitHub</h2><p>To publish, add a GitHub token in ⚙ Settings (fine-grained, <b>Issues: Read and write</b> on <code>${esc(this.settings.repo)}</code>).</p><p class="muted small">No token? Use ⬇ Export and send the file to a friend — they can ⬆ Import it.</p><button class="btn" id="goSet">Open settings</button><button class="btn ghost" id="cNo">Later</button>`);
      $('goSet').onclick = () => { this.closeModal(); if (this.mode === 'studio') { this.studio.close(); } this.showHub('settings'); };
      $('cNo').onclick = () => this.closeModal(); return;
    }
    this.modal(`<h2>🚀 Publishing…</h2><p class="muted">Sending “${esc(g.name)}” to ${esc(this.settings.repo)}</p>`);
    try {
      g.author = this.settings.name;
      const n = await GH.publishGame(this.settings.repo, this.settings.token, g);
      g.meta = Object.assign(g.meta || {}, { issue: n }); this.saveMyGame(g);
      this.modal(`<h2>🎉 Published!</h2><p>“${esc(g.name)}” is live as game #${n}. Anyone with Plonkverse can play it from the Community list.</p><button class="btn" id="cNo">Nice</button>`);
      $('cNo').onclick = () => this.closeModal(); sfx('win'); this.communityLoaded = false;
    } catch (e) {
      this.modal(`<h2>Publish failed</h2><p>${esc(e.message)}</p><button class="btn" id="cNo">OK</button>`); $('cNo').onclick = () => this.closeModal();
    }
  }

  // ================= AVATAR =================
  renderAvatarPanel() {
    const cfg = this.avatarCfg, el = $('avatarPanel');
    const hats = AVATAR_OPTIONS.hat.concat(AVATAR_OPTIONS.secretHats.filter(h => (cfg.unlocked || []).includes(h)));
    const group = (title, key, opts, swatch) => `<div class="opt-group"><h3>${title}</h3><div class="opts">${opts.map(o => swatch
      ? `<button class="swatch ${cfg[key] === o ? 'active' : ''}" data-k="${key}" data-v="${o}" style="background:${o}"></button>`
      : `<button class="${cfg[key] === o ? 'active' : ''}" data-k="${key}" data-v="${o}">${o === 'plonksun' ? '☀ Plonk Sun' : o === 'pord' ? '🌡 Pord' : o}</button>`).join('')}</div></div>`;
    el.innerHTML = `<h2>Your Plonkling</h2>
      <div class="card form" style="margin-bottom:12px"><label>Name<input id="avName" maxlength="20" value="${esc(this.settings.name)}"></label>
      <button class="btn small" id="avRandom">🎲 Randomise</button></div>
      ${group('Body', 'body', AVATAR_OPTIONS.body)}${group('Face', 'face', AVATAR_OPTIONS.face)}
      ${group('Skin', 'skin', SKIN, true)}${group('Shirt', 'shirt', CLOTH, true)}${group('Pants', 'pants', CLOTH, true)}${group('Shoes', 'shoes', CLOTH, true)}
      ${group('Hat', 'hat', hats)}${group('Hat colour', 'hatColor', CLOTH, true)}${group('Back', 'back', AVATAR_OPTIONS.back)}`;
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'avRandom') {
        const pick = a => a[Math.floor(Math.random() * a.length)];
        Object.assign(cfg, { body: pick(AVATAR_OPTIONS.body), face: pick(AVATAR_OPTIONS.face), skin: pick(SKIN), shirt: pick(CLOTH), pants: pick(CLOTH), shoes: pick(CLOTH), hat: pick(hats), hatColor: pick(CLOTH), back: pick(AVATAR_OPTIONS.back) });
      } else if (b.dataset.k) cfg[b.dataset.k] = b.dataset.v;
      else return;
      sfx('click'); store.set('avatar', cfg); this.rebuildPreview(); this.renderAvatarPanel();
    };
    $('avName').onchange = e => { this.settings.name = e.target.value.trim() || 'Plonkling'; store.set('settings', this.settings); if (this.settings.name.toLowerCase() === 'pord') this.unlock('pord'); };
    this.rebuildPreview();
    this.bindAvatarDrag();
  }
  rebuildPreview() {
    if (this.preview) this.avScene.remove(this.preview);
    this.preview = buildAvatar(this.avatarCfg); this.avScene.add(this.preview);
  }
  bindAvatarDrag() {
    if (this._avDrag) return; this._avDrag = true;
    let last = null;
    $('hub').addEventListener('pointerdown', e => { if (this.hubTab === 'avatar' && !e.target.closest('.avatar-panel,.topbar')) last = e.clientX; });
    addEventListener('pointermove', e => { if (last !== null) { this.avSpin = 0; this.preview.rotation.y += (e.clientX - last) * .012; last = e.clientX; } });
    addEventListener('pointerup', () => last = null);
  }
  unlock(item) {
    const u = this.avatarCfg.unlocked ||= [];
    if (u.includes(item)) return false;
    u.push(item); store.set('avatar', this.avatarCfg);
    toast({ plonksun: '☀ SECRET HAT UNLOCKED: Plonk Sun!', pord: '🌡 SECRET HAT UNLOCKED: Pord!' }[item] || 'Unlocked ' + item, 3500);
    sfx('win'); return true;
  }

  // ================= PLAY =================
  play(game, { fromStudio = false } = {}) {
    if (this.mode === 'studio') this.studio.close();
    this.closeModal();
    this.playing = { game, fromStudio, time: 0, coins: 0, done: false };
    this.setScreen('playHud');
    this.world = new World(this.scene);
    this.world.load(game);
    const r = game.rules || {};
    if (r.fogNear) this.scene.fog = new THREE.Fog(this.scene.background, r.fogNear, r.fogFar || 100);
    this.totalCoins = this.world.parts.filter(P => P.d.b === 'coin' && !(P.d.a && P.d.a.unlock)).length;
    this.player = new Player(this.scene, this.avatarCfg);
    this.input = new Input(this.renderer.domElement);
    this.checkpoint = this.world.spawnPoint();
    this.player.spawn(this.checkpoint);
    this.input.yaw = 0;
    $('hudTitle').textContent = game.name;
    $('winPanel').classList.add('hidden');
    $('hudTime').classList.toggle('hidden', !!r.hangout);
    this.updateHud();
    $('exitPlay').onclick = () => this.exitPlay();
    $('winAgain').onclick = () => this.play(game, { fromStudio });
    $('winExit').onclick = () => this.exitPlay();
    toast(game.name, 1500);
  }
  exitPlay() {
    const p = this.playing; if (!p) return;
    this.player.dispose(); this.input.dispose(); this.world.clear(); this.scene.remove(this.world.root);
    this.playing = null;
    if (p.fromStudio) { const g = this.myGames[p.game.id] || p.game; this.studio.open(g); }
    else this.showHub(this.hubTab || 'discover');
  }
  updateHud() {
    $('hudCoins').textContent = this.totalCoins ? `🪙 ${this.playing.coins}/${this.totalCoins}` : '';
    $('hudTime').textContent = this.playing.time.toFixed(1) + 's';
    $('hudCoins').parentNode.classList.toggle('hidden', !this.totalCoins && !!(this.playing.game.rules || {}).hangout);
  }
  win() {
    const p = this.playing; if (p.done) return; p.done = true; sfx('win');
    const key = 'best_' + p.game.id; const best = store.get(key);
    const isBest = !best || p.time < best; if (isBest) store.set(key, p.time);
    $('winTitle').textContent = ['You win! 🎉', 'Plonktastic! 🏆', 'GG! ⭐'][Math.floor(Math.random() * 3)];
    $('winText').textContent = `Time: ${p.time.toFixed(2)}s` + (isBest ? ' — new personal best!' : ` · best ${best.toFixed(2)}s`);
    $('winPanel').classList.remove('hidden');
  }
  playUpdate(dt) {
    const p = this.playing;
    if (!p.done) p.time += dt;
    this.world.update(dt);
    this.player.update(dt, this.input, this.world, this.input.yaw);
    if (this.input.jump() && this.player.vel.y > 30 && !this._jumpSnd) { sfx('jump'); this._jumpSnd = true; }
    if (this.player.grounded) this._jumpSnd = false;
    const deaths = ['Oof!', 'Plonk!', 'Ouch!', 'Splat!', 'Bonk!', 'Yeowch!'];
    for (const ev of this.player.events) {
      if (ev.type === 'kill') { sfx('die'); toast(deaths[Math.floor(Math.random() * deaths.length)], 900); this.player.spawn(this.checkpoint); break; }
      if (ev.type === 'coin') {
        sfx('coin');
        const u = ev.part.d.a && ev.part.d.a.unlock;
        if (u) { if (!this.unlock(u)) toast('✨ You already found this secret'); continue; }
        p.coins++;
        if (this.totalCoins && p.game.rules && p.game.rules.winOnAllCoins && p.coins >= this.totalCoins) this.win();
      }
      if (ev.type === 'checkpoint') {
        const P = ev.part, cp = new THREE.Vector3(P.pos.x, P.pos.y + P.d.s[1] / 2 + .05, P.pos.z);
        if (cp.distanceTo(this.checkpoint) > 1) { this.checkpoint = cp; sfx('cp'); toast('✔ Checkpoint', 900); }
      }
      if (ev.type === 'bounce') sfx('bounce');
      if (ev.type === 'win') this.win();
    }
    this.player.events.length = 0;
    // deadly movers/spinners
    for (const P of this.world.parts) if (P.d.a && P.d.a.deadly && P.alive && this.player.resolve(P, new THREE.Vector3(this.player.pos.x, this.player.pos.y + 2.4, this.player.pos.z))) { sfx('die'); toast('Bonk!', 900); this.player.spawn(this.checkpoint); break; }
    followCamera(this.camera, this.player, this.input, dt, this.world);
    // keep shadow camera around the player
    const s = this.lights.sun; s.position.set(this.player.pos.x + 60, this.player.pos.y + 120, this.player.pos.z + 40); s.target.position.copy(this.player.pos);
    this.updateHud();
  }

  // ================= LOOP =================
  frame() {
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    if (this.mode === 'play' && this.playing) { this.playUpdate(dt); this.renderer.render(this.scene, this.camera); }
    else if (this.mode === 'studio') {
      this.studio.update(dt);
      const t = this.studio.cam.target; this.lights.sun.position.set(t.x + 60, t.y + 120, t.z + 40); this.lights.sun.target.position.copy(t);
      this.renderer.render(this.scene, this.camera);
    } else if (this.mode === 'hub' && this.hubTab === 'avatar' && this.preview) {
      this.preview.rotation.y += dt * this.avSpin;
      animateAvatar(this.preview, dt, 0, false);
      this.renderer.render(this.avScene, this.avCam);
    } else if (this.mode === 'hub') {
      this.renderer.setClearColor('#14122b'); this.renderer.clear();
    }
  }

  // Android back button: returns true if handled
  handleBack() {
    if (!$('modal').classList.contains('hidden')) { this.closeModal(); return true; }
    if (this.mode === 'play') { this.exitPlay(); return true; }
    if (this.mode === 'studio') { $('stExit').click(); return true; }
    if (this.hubTab && this.hubTab !== 'discover') { this.showHub('discover'); return true; }
    return false;
  }

  // ================= SECRETS =================
  easterEggs() {
    let clicks = 0, timer;
    $('logo').onclick = () => {
      clicks++; clearTimeout(timer); timer = setTimeout(() => clicks = 0, 1500);
      if (clicks >= 7) { clicks = 0; if (!this.unlock('pord')) toast('🌡 It is currently 3 pords outside.'); }
    };
    const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
    let seq = [], typed = '';
    addEventListener('keydown', e => {
      if (this.mode !== 'hub' || e.target.tagName === 'INPUT') return;
      seq = seq.concat(e.code).slice(-10); typed = (typed + (e.key.length === 1 ? e.key : '')).slice(-6).toLowerCase();
      if (seq.join() === konami.join() || typed === 'noclip') { seq = []; typed = ''; this.openLevel0(); }
    });
    // touch version: long-press the logo for 3 seconds
    let lp; $('logo').addEventListener('pointerdown', () => lp = setTimeout(() => this.openLevel0(), 3000));
    addEventListener('pointerup', () => clearTimeout(lp));
  }
  openLevel0() {
    if (!this.secrets.level0) { this.secrets.level0 = true; store.set('secrets', this.secrets); }
    toast('You noclipped out of reality…', 2200); setTimeout(() => this.play(level0()), 800);
  }
}

window.plonk = new App();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => { });
}
