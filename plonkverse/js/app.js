// Plonkverse — main app: hub, avatar editor, play mode, studio glue, PWA.
import * as THREE from './three.module.min.js';
import { World, makeLights, renderThumb } from './engine.js';
import { buildAvatar, animateAvatar, defaultAvatar, AVATAR_OPTIONS, SKIN, CLOTH, HAIR, ITEM_INFO } from './avatar.js';
import { Player, Input, followCamera } from './player.js';
import { Studio } from './studio.js';
import { FEATURED, level0, blankGame } from './games.js';
import * as GH from './github.js';
import { SafeChat } from './chat.js';

const VERSION = '1.2.0';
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
    $('commSearch').oninput = () => this.showCommunity();
    document.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { this.commSort = b.dataset.sort; document.querySelectorAll('[data-sort]').forEach(x => x.classList.toggle('on', x === b)); this.showCommunity(); });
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
      store.set('settings', this.settings); toast('Settings saved'); this.community = null;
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
    if (tab === 'discover') { this.renderFeatured(); this.loadCommunity(); }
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
    if (!force && this.community) return this.showCommunity();
    if (!this.community) { this.community = GH.cachedGames(); this.showCommunity(); }
    try {
      this.community = await GH.listGames(this.settings.repo, this.settings.token);
      this.communityError = null;
    } catch (e) { this.communityError = '⚠ ' + e.message + (navigator.onLine ? '' : ' (you\'re offline — showing saved list)'); }
    this.showCommunity();
  }
  showCommunity() {
    const el = $('community'); el.innerHTML = '';
    const q = ($('commSearch').value || '').trim().toLowerCase();
    const sort = this.commSort || 'top';
    let list = (this.community || []).filter(it => !q || it.game.name.toLowerCase().includes(q) || it.author.toLowerCase().includes(q) || (it.game.desc || '').toLowerCase().includes(q));
    list.sort(sort === 'new' ? (a, b) => (a.created < b.created ? 1 : -1) : (a, b) => b.likes - a.likes || (a.updated < b.updated ? 1 : -1));
    if (this.communityError) { const p = document.createElement('p'); p.className = 'muted small'; p.style.gridColumn = '1/-1'; p.textContent = this.communityError; el.appendChild(p); }
    if (!list.length && !this.communityError) el.innerHTML = q ? '<p class="muted">No games match that search.</p>' : '<p class="muted">No community games yet — be the first to publish one from 🛠️ Create!</p>';
    for (const it of list) {
      const c = this.card(it.game, { sub: `<span>by ${esc(it.author)}</span><span>👍 ${it.likes}</span>`, onPlay: () => this.gameDetails(it) });
      el.appendChild(c);
      this.queueThumb(c, it);
    }
  }
  // community games don't ship thumbnails (keeps them small), so we render them here, one at a time
  queueThumb(cardEl, it) {
    const key = 'cthumb_' + it.number + '_' + it.updated;
    const put = t => { const th = cardEl.querySelector('.gthumb'); if (t && th) { th.style.backgroundImage = `url('${t}')`; th.textContent = ''; } };
    const cached = sessionStorage.getItem(key);
    if (cached) return put(cached);
    (this.thumbQueue ||= []).push(() => { try { const sc = new THREE.Scene(); makeLights(sc); const w = new World(sc); w.load(it.game); w.update(0); const t = this.thumbFor(w, sc); try { sessionStorage.setItem(key, t); } catch { } put(t); } catch { } });
    if (!this.thumbBusy) this.drainThumbs();
  }
  drainThumbs() {
    const job = this.thumbQueue.shift();
    if (!job) { this.thumbBusy = false; return; }
    this.thumbBusy = true; job();
    setTimeout(() => this.drainThumbs(), 30);
  }
  gameDetails(it) {
    const g = it.game, best = store.get('best_' + g.id);
    const thumb = sessionStorage.getItem('cthumb_' + it.number + '_' + it.updated);
    this.modal(`${safeThumb(thumb) ? `<div class="gthumb" style="border-radius:10px;background-image:url('${thumb}')"></div>` : ''}
      <h2 style="margin:12px 0 4px">${esc(g.name)}</h2>
      <p class="muted small" style="margin:0 0 8px">by <b>${esc(it.author)}</b> · 👍 ${it.likes} · 💬 ${it.comments} · ${g.parts.length} parts${best ? ` · your best ${best.toFixed(2)}s` : ''}</p>
      <p>${esc(g.desc || 'No description.')}</p>
      <div><button class="btn accent" id="gdPlay">▶ Play</button><button class="btn" id="gdLike">👍 Like</button><button class="btn" id="gdRemix">🔁 Remix</button><button class="btn ghost" id="gdGh">💬 Comments</button></div>`);
    $('gdPlay').onclick = () => this.play(g);
    $('gdLike').onclick = () => this.like(it);
    $('gdGh').onclick = () => this.openExternal(it.url);
    $('gdRemix').onclick = () => { const r = JSON.parse(JSON.stringify(g)); r.id = 'g' + Date.now().toString(36); r.name += ' (remix)'; r.author = this.settings.name; delete r.meta; this.saveMyGame(r); this.closeModal(); toast('Copied to My games — edit away!'); this.showHub('create'); };
  }
  async like(it) {
    if (!this.settings.token) { toast('Opening GitHub — tap 👍 on the game to like it', 2500); return this.openExternal(it.url); }
    try { await GH.likeGame(this.settings.repo, this.settings.token, it.number); it.likes++; sfx('coin'); toast('Liked! 👍'); this.showCommunity(); }
    catch (e) { toast(e.message, 3000); }
  }
  openExternal(url) {
    if (window.PlonkAndroid) location.href = url; // the Android app sends outside links to the browser
    else if (!window.open(url, '_blank', 'noopener')) location.href = url;
  }
  async copyText(text) {
    if (window.PlonkAndroid && window.PlonkAndroid.copyText) { window.PlonkAndroid.copyText(text); return true; }
    try { await navigator.clipboard.writeText(text); return true; } catch { }
    try { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch { return false; }
  }

  renderMyGames() {
    const el = $('mygames'); el.innerHTML = '';
    const list = Object.values(this.myGames).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    if (!list.length) el.innerHTML = '<p class="muted">No games yet. Hit <b>＋ New game</b> to open Plonk Studio.</p>';
    for (const g of list) {
      const c = this.card(g, {
        sub: `<span>${g.parts.length} parts</span><span>${g.meta && g.meta.issue ? '🌍 #' + g.meta.issue : g.meta && g.meta.submitted ? '🌍 sent' : 'local'}</span>`,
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
  publish(g) {
    if (!this.settings.repo) return toast('Set the games repo in ⚙ first', 2500);
    const hasToken = !!this.settings.token, updating = !!(g.meta && g.meta.issue);
    this.modal(`<h2>🚀 Publish “${esc(g.name)}”</h2>
      <div class="form"><label>Description <small>(shows on the game page)</small><textarea id="pbDesc" rows="3" maxlength="500" placeholder="What's the goal? Any tips?"></textarea></label></div>
      ${hasToken
        ? `<p class="muted small">Your GitHub token is set, so this publishes instantly${updating ? ` and <b>updates game #${g.meta.issue}</b>` : ''}.</p><button class="btn accent" id="pbGo">🚀 ${updating ? 'Update' : 'Publish'} now</button>`
        : `<p class="muted small">This opens GitHub with your game already filled in — sign in if asked, then press the green <b>Create</b> button. That's it!</p><button class="btn accent" id="pbGo">🚀 Publish with GitHub</button>
           <p class="muted small" style="margin-top:12px">Want one-tap publishing and updates inside the app? Add a GitHub token in <a href="#" id="pbSet" style="color:var(--accent2)">⚙ Settings</a>.</p>`}
      <button class="btn ghost" id="pbCancel">Cancel</button>`);
    $('pbDesc').value = g.desc || '';
    $('pbCancel').onclick = () => this.closeModal();
    if ($('pbSet')) $('pbSet').onclick = e => { e.preventDefault(); this.closeModal(); if (this.mode === 'studio') this.studio.close(); this.showHub('settings'); };
    $('pbGo').onclick = async () => {
      g.desc = $('pbDesc').value.trim(); g.author = this.settings.name; this.saveMyGame(g);
      if (hasToken) return this.publishWithToken(g);
      const link = await GH.newIssueLink(this.settings.repo, g);
      g.meta = Object.assign(g.meta || {}, { submitted: Date.now() }); this.saveMyGame(g);
      if (link.fits) {
        this.openExternal(link.full);
        this.modal(`<h2>Almost there! 🎉</h2><p>GitHub should be open with your game filled in. Press <b>Create</b> (or <b>Submit new issue</b>) and it's live for everyone.</p><p class="muted small">Come back and hit ↻ Refresh in Community to see it.</p><button class="btn" id="pbOk">Done</button>`);
      } else {
        const ok = await this.copyText(link.body);
        this.modal(`<h2>Big game! 📋</h2><p>It's too big to fill in automatically, so ${ok ? 'the game data is <b>copied</b>' : 'copy the box below'}.</p>
          <ol class="small"><li>Press <b>Open GitHub</b></li><li>Long-press the description box → <b>Paste</b></li><li>Press <b>Create</b></li></ol>
          ${ok ? '' : '<textarea readonly style="width:100%;height:90px">' + esc(link.body) + '</textarea>'}
          <button class="btn accent" id="pbOpen">Open GitHub</button><button class="btn" id="pbCopy">📋 Copy again</button><button class="btn ghost" id="pbOk">Done</button>`);
        $('pbOpen').onclick = () => this.openExternal(link.base);
        $('pbCopy').onclick = async () => toast((await this.copyText(link.body)) ? 'Copied!' : 'Copy failed — select the text manually');
      }
      $('pbOk').onclick = () => { this.closeModal(); this.community = null; };
    };
  }
  async publishWithToken(g) {
    this.modal(`<h2>🚀 Publishing…</h2><p class="muted">Sending “${esc(g.name)}” to ${esc(this.settings.repo)}</p>`);
    try {
      const r = await GH.publishGame(this.settings.repo, this.settings.token, g);
      g.meta = Object.assign(g.meta || {}, { issue: r.number }); this.saveMyGame(g);
      const url = `https://github.com/${this.settings.repo}/issues/${r.number}`;
      this.modal(`<h2>🎉 ${r.updated ? 'Updated' : 'Published'}!</h2><p>“${esc(g.name)}” is live as game #${r.number}. Everyone can play it from the Community list.</p><button class="btn" id="cNo">Nice</button><button class="btn ghost" id="cGh">View on GitHub</button>`);
      $('cNo').onclick = () => this.closeModal(); $('cGh').onclick = () => this.openExternal(url);
      sfx('win'); this.community = null;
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
      : `<button class="${cfg[key] === o ? 'active' : ''}" data-k="${key}" data-v="${o}" title="${esc((ITEM_INFO[key] || {})[o] || '')}">${o === 'plonksun' ? '☀ Plonk Sun' : o === 'pord' ? '🌡 Pord' : o}</button>`).join('')}</div>${!swatch && ITEM_INFO[key] && ITEM_INFO[key][cfg[key]] ? `<p class="item-info">${esc(ITEM_INFO[key][cfg[key]])}</p>` : ''}</div>`;
    el.innerHTML = `<h2>Your Plonkling</h2>
      <div class="card form" style="margin-bottom:12px"><label>Name<input id="avName" maxlength="20" value="${esc(this.settings.name)}"></label>
      <button class="btn small" id="avRandom">🎲 Randomise</button></div>
      ${group('Body', 'body', AVATAR_OPTIONS.body)}${group('Face', 'face', AVATAR_OPTIONS.face)}
      ${group('Skin', 'skin', SKIN, true)}${group('Hair', 'hair', AVATAR_OPTIONS.hair)}${group('Hair colour', 'hairColor', HAIR, true)}
      ${group('Shirt', 'shirt', CLOTH, true)}${group('Shirt style', 'shirtStyle', AVATAR_OPTIONS.shirtStyle)}${group('Jacket', 'jacket', AVATAR_OPTIONS.jacket)}${group('Jacket colour', 'jacketColor', CLOTH, true)}${group('Pants', 'pants', CLOTH, true)}${group('Shoes', 'shoes', CLOTH, true)}
      ${group('Hat', 'hat', hats)}${group('Hat colour', 'hatColor', CLOTH, true)}${group('Back', 'back', AVATAR_OPTIONS.back)}`;
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'avRandom') {
        const pick = a => a[Math.floor(Math.random() * a.length)];
        Object.assign(cfg, { body: pick(AVATAR_OPTIONS.body), face: pick(AVATAR_OPTIONS.face), skin: pick(SKIN), shirt: pick(CLOTH), pants: pick(CLOTH), shoes: pick(CLOTH), hat: Math.random() < .5 ? 'none' : pick(hats), hatColor: pick(CLOTH), back: pick(AVATAR_OPTIONS.back), hair: pick(AVATAR_OPTIONS.hair), hairColor: pick(HAIR), shirtStyle: pick(AVATAR_OPTIONS.shirtStyle), jacket: Math.random() < .6 ? 'none' : pick(AVATAR_OPTIONS.jacket), jacketColor: pick(CLOTH) });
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
    if (this.chat) this.chat.dispose();
    this.chat = new SafeChat({ menu: $('chatMenu'), button: $('chatBtn'), log: $('chatLog'), bubble: $('chatBubble') });
    this.chat.lines = [{ who: 'Plonkverse', text: 'Tap 💬 Chat (or press /) to say something!' }]; this.chat.renderLog();
    this.buildGameUi(game);
    this.msgCooldown = new Map();
  }
  buildGameUi(game) {
    const box = $('gameUi'); box.innerHTML = '';
    this.uiEls = (game.ui || []).slice(0, 12).map(u => {
      const el = document.createElement('div');
      el.className = `gui pos-${u.pos || 'top'} size-${u.size || 'm'} bg-${u.bg || 'dark'}`;
      el.style.color = /^#[0-9a-f]{6}$/i.test(u.color || '') ? u.color : '#ffffff';
      box.appendChild(el);
      return { u, el, last: '' };
    });
  }
  updateGameUi() {
    const p = this.playing; if (!this.uiEls) return;
    for (const it of this.uiEls) {
      const show = it.u.when === 'win' ? p.done : it.u.when === 'start' ? p.time < 5 : true;
      it.el.style.display = show ? '' : 'none';
      if (!show) continue;
      const txt = String(it.u.text || '').replace(/\{coins\}/g, p.coins).replace(/\{total\}/g, this.totalCoins).replace(/\{time\}/g, p.time.toFixed(1) + 's').replace(/\{name\}/g, this.settings.name);
      if (txt !== it.last) { it.el.textContent = txt; it.last = txt; }
    }
  }
  exitPlay() {
    const p = this.playing; if (!p) return;
    this.player.dispose(); this.input.dispose(); this.world.clear(); this.scene.remove(this.world.root);
    if (this.chat) { this.chat.dispose(); this.chat = null; } $('gameUi').innerHTML = ''; this.uiEls = null; $('chatBubble').classList.add('hidden');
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
      if (ev.type === 'kill') { sfx('die'); toast(this.avatarCfg.jacket === 'parka' && Math.random() < .5 ? 'Oh my plonk, they bonked you! 😱' : deaths[Math.floor(Math.random() * deaths.length)], 1100); this.player.spawn(this.checkpoint); break; }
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
      if (ev.type === 'message' && ev.part.d.a && ev.part.d.a.text) {
        const now = performance.now(), last = this.msgCooldown.get(ev.part) || 0;
        if (now - last > 2500) { toast(ev.part.d.a.text, 2600); sfx('cp'); }
        this.msgCooldown.set(ev.part, now);
      }
      if (ev.type === 'win') this.win();
    }
    this.player.events.length = 0;
    // deadly movers/spinners
    for (const P of this.world.parts) if (P.d.a && P.d.a.deadly && P.alive && this.player.resolve(P, new THREE.Vector3(this.player.pos.x, this.player.pos.y + 2.4, this.player.pos.z))) { sfx('die'); toast('Bonk!', 900); this.player.spawn(this.checkpoint); break; }
    followCamera(this.camera, this.player, this.input, dt, this.world);
    // keep shadow camera around the player
    const s = this.lights.sun; s.position.set(this.player.pos.x + 60, this.player.pos.y + 120, this.player.pos.z + 40); s.target.position.copy(this.player.pos);
    this.updateHud();
    this.updateGameUi();
    if (this.chat) this.chat.place(new THREE.Vector3(this.player.pos.x, this.player.pos.y + 6.2, this.player.pos.z), this.camera, innerWidth, innerHeight);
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
    if (this.mode === 'play' && !$('chatMenu').classList.contains('hidden')) { this.chat.close(); return true; }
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
