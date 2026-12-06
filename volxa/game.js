// Volxa: a voxel sandbox that does things Minecraft would never.
import * as THREE from './three.module.min.js';

const CS = 16, H = 96, SEA = 32;
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

// ---------------------------------------------------------------- random + noise
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash3(x, y, z, s) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(s | 0, 982451653); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const hash2 = (x, z, s) => hash3(x, 7, z, s);
function strHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

const GR = [1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1];
class Noise {
  constructor(seed) {
    const r = mulberry32(seed), p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
    this.p = new Uint8Array(512); for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
  }
  n2(xin, yin) {
    const F2 = 0.36602540378, G2 = 0.2113248654, P = this.p;
    const s = (xin + yin) * F2, i = Math.floor(xin + s), j = Math.floor(yin + s), t = (i + j) * G2;
    const x0 = xin - (i - t), y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255; let n = 0, tt, g;
    tt = 0.5 - x0 * x0 - y0 * y0; if (tt > 0) { g = (P[ii + P[jj]] % 12) * 3; tt *= tt; n += tt * tt * (GR[g] * x0 + GR[g + 1] * y0); }
    tt = 0.5 - x1 * x1 - y1 * y1; if (tt > 0) { g = (P[ii + i1 + P[jj + j1]] % 12) * 3; tt *= tt; n += tt * tt * (GR[g] * x1 + GR[g + 1] * y1); }
    tt = 0.5 - x2 * x2 - y2 * y2; if (tt > 0) { g = (P[ii + 1 + P[jj + 1]] % 12) * 3; tt *= tt; n += tt * tt * (GR[g] * x2 + GR[g + 1] * y2); }
    return 70 * n;
  }
  n3(xin, yin, zin) {
    const F3 = 1 / 3, G3 = 1 / 6, P = this.p;
    const s = (xin + yin + zin) * F3, i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
    const t = (i + j + k) * G3, x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
    else { if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } }
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let n = 0;
    const c = (x, y, z, gi) => { let tt = 0.6 - x * x - y * y - z * z; if (tt < 0) return 0; const g = (gi % 12) * 3; tt *= tt; return tt * tt * (GR[g] * x + GR[g + 1] * y + GR[g + 2] * z); };
    n += c(x0, y0, z0, P[ii + P[jj + P[kk]]]);
    n += c(x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, P[ii + i1 + P[jj + j1 + P[kk + k1]]]);
    n += c(x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, P[ii + i2 + P[jj + j2 + P[kk + k2]]]);
    n += c(x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3, P[ii + 1 + P[jj + 1 + P[kk + 1]]]);
    return 32 * n;
  }
}
function fbm(N, x, z, oct) { let a = 1, f = 1, s = 0, t = 0; for (let i = 0; i < oct; i++) { s += a * N.n2(x * f, z * f); t += a; a *= 0.5; f *= 2; } return s / t; }

// ---------------------------------------------------------------- tiles (Kenney Voxel Pack if present, else painted)
const TS = 64, AC = 8; // tile size, atlas columns
const TILES = {}, TILE_LIST = [];
function px(c, x, y, col, w = 1, h = 1) { c.fillStyle = col; c.fillRect(x * 4, y * 4, w * 4, h * 4); }
function grain(c, r, cols) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(c, x, y, cols[(r() * cols.length) | 0]); }
function blobs(c, r, n, cols, size = 2) { for (let i = 0; i < n; i++) { const x = (r() * (16 - size)) | 0, y = (r() * (16 - size)) | 0; for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) if (r() < 0.8) px(c, x + a, y + b, cols[(r() * cols.length) | 0]); } }
const DIRT = ['#8a5a36', '#7d5130', '#95623b', '#6f472a'], STONEC = ['#8f8f8f', '#868686', '#9a9a9a', '#7c7c7c'], GRASS = ['#5fae3c', '#68b843', '#57a236', '#71c04a'];
function tile(name, kenney, paint, anim = false) { const t = { i: TILE_LIST.length, name, kenney, paint, anim, img: null }; TILES[name] = t; TILE_LIST.push(t); }
function ore(col) { return (c, r) => { grain(c, r, STONEC); blobs(c, r, 5, col, 2); }; }

tile('grass_top', ['grass_top'], (c, r) => grain(c, r, GRASS));
tile('grass_side', ['dirt_grass', 'grass_side'], (c, r) => { grain(c, r, DIRT); for (let x = 0; x < 16; x++) { const d = 3 + (r() < 0.45 ? 1 : 0) + (r() < 0.15 ? 1 : 0); for (let y = 0; y < d; y++) px(c, x, y, GRASS[(r() * 4) | 0]); } });
tile('dirt', ['dirt'], (c, r) => grain(c, r, DIRT));
tile('stone', ['stone'], (c, r) => { grain(c, r, STONEC); blobs(c, r, 6, ['#777', '#a3a3a3'], 2); });
tile('cobble', ['greystone', 'stone_grey', 'cobblestone'], (c, r) => { grain(c, r, ['#6d6d6d', '#8a8a8a', '#5a5a5a', '#9c9c9c']); for (let i = 0; i < 16; i += 4) for (let j = 0; j < 16; j++) if (r() < 0.5) px(c, j, i + ((j >> 2) & 1) * 2, '#4b4b4b'); });
tile('sand', ['sand'], (c, r) => grain(c, r, ['#e6d59a', '#ddcb8c', '#efdfa6', '#d6c283']));
tile('redsand', ['redsand', 'sand_red', 'red_sand'], (c, r) => grain(c, r, ['#c86b36', '#bd6130', '#d4773f', '#b35a2c']));
tile('gravel', ['gravel_stone', 'gravel_dirt', 'gravel'], (c, r) => { grain(c, r, ['#8b8580', '#6f6a66', '#a19b95', '#5e5a57']); });
tile('log_side', ['trunk_side', 'tree_side'], (c, r) => { for (let x = 0; x < 16; x++) { const b = ['#6b4a2b', '#5c3f24', '#7a5633'][(x * 7 + (r() * 2 | 0)) % 3]; for (let y = 0; y < 16; y++) px(c, x, y, r() < 0.15 ? '#4e351e' : b); } });
tile('log_top', ['trunk_top', 'tree_top'], (c, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); px(c, x, y, d > 6.5 ? '#5c3f24' : (Math.floor(d) % 2 ? '#b98a55' : '#a7784a')); } });
tile('leaves', ['leaves_transparent', 'leaves'], (c, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (r() > 0.22) px(c, x, y, ['#3f8f2c', '#4aa036', '#367d26', '#56ad3f'][(r() * 4) | 0]); });
tile('planks', ['wood', 'planks', 'wood_red'], (c, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const seam = (y % 4 === 3) || (x === ((y >> 2) * 5 + 3) % 16); px(c, x, y, seam ? '#7a5631' : ['#b4874f', '#a97e49', '#bd9058'][(r() * 3) | 0]); } });
tile('glass', ['glass'], (c, r) => { c.clearRect(0, 0, TS, TS); for (let i = 0; i < 16; i++) { px(c, i, 0, '#dff4ff'); px(c, i, 15, '#bfe6ff'); px(c, 0, i, '#dff4ff'); px(c, 15, i, '#bfe6ff'); } for (let i = 3; i < 7; i++) px(c, i, 9 - i, '#ffffff'); px(c, 10, 11, '#ffffff'); px(c, 11, 10, '#ffffff'); });
tile('water', ['water'], (c, r) => { grain(c, r, ['#3a74d6', '#3f7fe0', '#356bc7']); for (let i = 0; i < 6; i++) { const x = (r() * 12) | 0, y = (r() * 16) | 0; px(c, x, y, '#6ea2f0', 3, 1); } });
tile('snow', ['snow'], (c, r) => grain(c, r, ['#f4f8fb', '#e8eef4', '#ffffff', '#eef3f8']));
tile('snow_side', ['dirt_snow', 'snow_side'], (c, r) => { grain(c, r, DIRT); for (let x = 0; x < 16; x++) { const d = 3 + (r() < 0.5 ? 1 : 0); for (let y = 0; y < d; y++) px(c, x, y, ['#f4f8fb', '#ffffff'][(r() * 2) | 0]); } });
tile('brick', ['brick_red'], (c, r) => { c.fillStyle = '#b9b1a6'; c.fillRect(0, 0, TS, TS); for (let row = 0; row < 4; row++) for (let b = -1; b < 3; b++) { const ox = b * 8 + (row % 2) * 4; px(c, ox, row * 4, ['#a8452f', '#9c3d29', '#b24c33'][(r() * 3) | 0], 7, 3); } });
tile('coal', ['stone_coal', 'coal'], ore(['#2b2b2b', '#1c1c1c']));
tile('iron', ['stone_iron', 'iron'], ore(['#d8a47f', '#c48b62']));
tile('gold', ['stone_gold', 'gold'], ore(['#f5d442', '#ffe874']));
tile('diamond', ['stone_diamond', 'diamond'], ore(['#5de0e6', '#a6f6f9']));
tile('cactus_side', ['cactus_side'], (c, r) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) px(c, x, y, x % 4 === 0 ? '#2f6f22' : ['#3f8f2c', '#469a32'][(r() * 2) | 0]); for (let i = 0; i < 10; i++) px(c, (r() * 16) | 0, (r() * 16) | 0, '#e9f0c8'); });
tile('cactus_top', ['cactus_top'], (c, r) => { grain(c, r, ['#4aa036', '#56ad3f']); for (let i = 1; i < 15; i++) { px(c, i, 1, '#2f6f22'); px(c, i, 14, '#2f6f22'); px(c, 1, i, '#2f6f22'); px(c, 14, i, '#2f6f22'); } });
tile('bedrock', ['bedrock'], (c, r) => grain(c, r, ['#2a2a2a', '#4a4a4a', '#161616', '#5e5e5e']));
tile('ice', ['ice'], (c, r) => { grain(c, r, ['#a9d4ff', '#bfe0ff', '#9fcbf5']); for (let i = 0; i < 5; i++) { const y = (r() * 14) | 0, x = (r() * 10) | 0; for (let k = 0; k < 4; k++) px(c, x + k, y + (k >> 1), '#eaf6ff'); } });
tile('lava', ['lava'], (c, r) => { grain(c, r, ['#ff6a00', '#ff9a1f', '#e54b00', '#ff7f10']); blobs(c, r, 6, ['#ffd24a', '#ffc23d'], 2); });
tile('moondust', [], (c, r) => { grain(c, r, ['#c4c4c9', '#b8b8be', '#cfcfd3', '#adadb3']); for (let i = 0; i < 4; i++) { const x = (r() * 13) | 0, y = (r() * 13) | 0; px(c, x, y, '#8d8d94', 2, 2); px(c, x, y, '#7a7a80'); } });
tile('moonrock', [], (c, r) => { grain(c, r, ['#9d9da4', '#8f8f96', '#a9a9af', '#85858c']); blobs(c, r, 5, ['#6f6f76'], 2); });
tile('cheese', [], (c, r) => { grain(c, r, ['#f3c84b', '#f6d25c', '#eebd3a']); for (let i = 0; i < 6; i++) { const x = 1 + (r() * 12) | 0, y = 1 + (r() * 12) | 0, s = 1 + (r() < 0.4 ? 1 : 0); px(c, x, y, '#c99620', s + 1, s + 1); px(c, x, y, '#a57812', s, s); } });
tile('jelly', [], (c, r) => { grain(c, r, ['#ff6fb5', '#ff7fbe', '#ff5fa9']); for (let i = 1; i < 15; i++) { px(c, i, 0, '#ffb3d9'); px(c, 0, i, '#ffb3d9'); px(c, i, 15, '#d94b8f'); px(c, 15, i, '#d94b8f'); } px(c, 2, 2, '#ffffff', 3, 1); px(c, 2, 3, '#ffffff'); px(c, 5, 7, '#3a1030', 2, 2); px(c, 10, 7, '#3a1030', 2, 2); px(c, 6, 11, '#3a1030', 5, 1); px(c, 5, 10, '#3a1030'); px(c, 11, 10, '#3a1030'); });
tile('rocket_side', [], (c, r) => { c.fillStyle = '#eef0f4'; c.fillRect(0, 0, TS, TS); px(c, 0, 0, '#d22d2d', 16, 3); px(c, 0, 13, '#d22d2d', 16, 3); c.fillStyle = '#2b3d66'; c.beginPath(); c.arc(32, 30, 11, 0, 7); c.fill(); c.fillStyle = '#7fc3ff'; c.beginPath(); c.arc(32, 30, 8, 0, 7); c.fill(); px(c, 6, 5, '#ffffff', 2, 1); c.fillStyle = '#222'; c.font = 'bold 9px monospace'; c.fillText('LLSP', 22, 50); });
tile('rocket_top', [], (c, r) => { c.fillStyle = '#d22d2d'; c.fillRect(0, 0, TS, TS); c.fillStyle = '#ff5a4a'; c.beginPath(); c.arc(32, 32, 18, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(32, 32, 6, 0, 7); c.fill(); });
tile('rocket_bottom', [], (c, r) => { c.fillStyle = '#444'; c.fillRect(0, 0, TS, TS); c.fillStyle = '#ff9a1f'; c.beginPath(); c.arc(32, 32, 14, 0, 7); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(32, 32, 8, 0, 7); c.fill(); });
tile('nuke', [], (c, r) => { c.fillStyle = '#f2d33a'; c.fillRect(0, 0, TS, TS); c.fillStyle = '#e3c021'; for (let i = 0; i < 16; i += 2) c.fillRect(0, i * 4, TS, 4); c.fillStyle = '#1b1b1b'; for (let k = 0; k < 3; k++) { const a = k * 2.094 - 1.571; c.beginPath(); c.moveTo(32, 32); c.arc(32, 32, 24, a - 0.52, a + 0.52); c.fill(); } c.fillStyle = '#f2d33a'; c.beginPath(); c.arc(32, 32, 8, 0, 7); c.fill(); c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(32, 32, 5, 0, 7); c.fill(); c.strokeStyle = '#1b1b1b'; c.lineWidth = 4; c.strokeRect(2, 2, 60, 60); });
tile('blackhole', [], (c, r, t) => { c.fillStyle = '#05010c'; c.fillRect(0, 0, TS, TS); for (let i = 0; i < 90; i++) { const a = i * 0.21 + t * 3, d = 8 + (i % 30) * 0.8; c.fillStyle = i % 3 ? '#7b3cff' : '#ff9a3c'; c.fillRect(32 + Math.cos(a) * d - 2, 32 + Math.sin(a) * d - 2, 4, 4); } c.fillStyle = '#000'; c.beginPath(); c.arc(32, 32, 9, 0, 7); c.fill(); }, true);
tile('disco', [], (c, r, t) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = `hsl(${((x + y * 2) * 47 + t * 400) % 360},95%,${(x + y + Math.floor(t * 6)) % 2 ? 60 : 45}%)`; c.fillRect(x * 16, y * 16, 16, 16); } c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(6, 6, 8, 4); }, true);
tile('portal', [], (c, r, t) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const dx = x - 7.5, dy = y - 7.5, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy); const v = Math.sin(a * 3 + d * 0.9 - t * 7); px(c, x, y, v > 0.3 ? '#d79bff' : v > -0.3 ? '#8b3dff' : '#3b0f7a'); } }, true);
tile('birch_side', ['trunk_white_side'], (c, r) => { grain(c, r, ['#e8e4da', '#f1eee6', '#dcd7cb']); for (let i = 0; i < 9; i++) px(c, (r() * 14) | 0, (r() * 16) | 0, '#3a3a3a', 2 + (r() * 2 | 0), 1); });
tile('birch_top', ['trunk_white_top'], (c, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); px(c, x, y, d > 6.5 ? '#e8e4da' : (Math.floor(d) % 2 ? '#d9c08f' : '#c9ae7c')); } });
tile('leaves_orange', ['leaves_orange_transparent', 'leaves_orange'], (c, r) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (r() > 0.22) px(c, x, y, ['#e07a1f', '#f09a2c', '#c9601a', '#f2b43a'][(r() * 4) | 0]); });
tile('rock_moss', [], (c, r) => { grain(c, r, STONEC); blobs(c, r, 8, ['#5f8f3a', '#4d7a2e'], 3); });
tile('brick_grey', ['brick_grey'], (c, r) => { c.fillStyle = '#5c5c5c'; c.fillRect(0, 0, TS, TS); for (let row = 0; row < 4; row++) for (let b = -1; b < 3; b++) px(c, b * 8 + (row % 2) * 4, row * 4, ['#9a9a9a', '#8c8c8c', '#a6a6a6'][(r() * 3) | 0], 7, 3); });
tile('wool_red', ['cotton_red'], (c, r) => grain(c, r, ['#d23c3c', '#c83434', '#db4747']));
tile('wool_blue', ['cotton_blue'], (c, r) => grain(c, r, ['#3c6cd2', '#3462c8', '#4778db']));
tile('wool_green', ['cotton_green'], (c, r) => grain(c, r, ['#46a83c', '#3e9c34', '#52b447']));
tile('wool_tan', ['cotton_tan'], (c, r) => grain(c, r, ['#e6d2a8', '#dcc79a', '#efdcb4']));
tile('emerald', ['redstone_emerald', 'stone_emerald'], ore(['#2fd36b', '#7bf0a3']));
tile('ruby', ['greystone_ruby'], ore(['#d8264a', '#ff6b86']));
tile('frame_glass', ['glass_frame'], (c, r) => { c.clearRect(0, 0, TS, TS); c.strokeStyle = '#7a5631'; c.lineWidth = 6; c.strokeRect(3, 3, 58, 58); c.beginPath(); c.moveTo(32, 3); c.lineTo(32, 61); c.moveTo(3, 32); c.lineTo(61, 32); c.stroke(); });
tile('pord', [], (c, r) => { grain(c, r, ['#ff9f43', '#ffa94f', '#f5953a']); px(c, 3, 6, '#ffffff', 4, 3); px(c, 9, 6, '#ffffff', 4, 3); px(c, 3, 6, '#d97b20', 4, 1); px(c, 9, 6, '#d97b20', 4, 1); px(c, 5, 7, '#1a1a1a', 2, 2); px(c, 11, 7, '#1a1a1a', 2, 2); px(c, 5, 11, '#1a1a1a', 6, 1); px(c, 11, 10, '#1a1a1a'); px(c, 12, 9, '#1a1a1a'); });

// ---------------------------------------------------------------- blocks
// kind: 0 opaque, 1 cutout, 2 liquid
const B = {}; const BLOCKS = [];
function blk(id, key, name, top, side, bottom, o = {}) {
  B[key] = id;
  BLOCKS[id] = { id, key, name, t: [TILES[top].i, TILES[side ?? top].i, TILES[bottom ?? top].i], kind: o.kind || 0, solid: o.solid ?? true, hidden: !!o.hidden, weird: !!o.weird, tip: o.tip || '' };
}
blk(1, 'GRASS', 'Grass', 'grass_top', 'grass_side', 'dirt');
blk(2, 'DIRT', 'Dirt', 'dirt');
blk(3, 'STONE', 'Stone', 'stone');
blk(4, 'SAND', 'Sand', 'sand');
blk(5, 'LOG', 'Log', 'log_top', 'log_side', 'log_top');
blk(6, 'LEAVES', 'Leaves', 'leaves', null, null, { kind: 1 });
blk(7, 'PLANKS', 'Planks', 'planks');
blk(8, 'COBBLE', 'Cobblestone', 'cobble');
blk(9, 'GLASS', 'Glass', 'glass', null, null, { kind: 1 });
blk(10, 'WATER', 'Water', 'water', null, null, { kind: 2, solid: false });
blk(11, 'SNOW', 'Snowy Grass', 'snow', 'snow_side', 'dirt');
blk(12, 'BRICK', 'Bricks', 'brick');
blk(13, 'COAL', 'Coal Ore', 'coal');
blk(14, 'IRON', 'Iron Ore', 'iron');
blk(15, 'GOLD', 'Gold Ore', 'gold');
blk(16, 'DIAMOND', 'Diamond Ore', 'diamond');
blk(17, 'CACTUS', 'Cactus', 'cactus_top', 'cactus_side', 'cactus_top');
blk(18, 'BEDROCK', 'Bedrock', 'bedrock');
blk(19, 'ICE', 'Ice', 'ice');
blk(20, 'LAVA', 'Lava', 'lava', null, null, { solid: false });
blk(21, 'REDSAND', 'Red Sand', 'redsand');
blk(22, 'GRAVEL', 'Gravel', 'gravel');
blk(23, 'MOON', 'Moon Rock', 'moondust', 'moonrock', 'moonrock');
blk(32, 'BIRCH', 'Birch Log', 'birch_top', 'birch_side', 'birch_top');
blk(33, 'AUTUMN', 'Autumn Leaves', 'leaves_orange', null, null, { kind: 1 });
blk(34, 'MOSSY', 'Mossy Rock', 'rock_moss');
blk(35, 'GREYBRICK', 'Stone Bricks', 'brick_grey');
blk(36, 'WOOLR', 'Red Wool', 'wool_red');
blk(37, 'WOOLB', 'Blue Wool', 'wool_blue');
blk(38, 'WOOLG', 'Green Wool', 'wool_green');
blk(39, 'WOOLT', 'Tan Wool', 'wool_tan');
blk(40, 'EMERALD', 'Emerald Ore', 'emerald');
blk(41, 'RUBY', 'Ruby Ore', 'ruby');
blk(42, 'FRAMEGLASS', 'Window', 'frame_glass', null, null, { kind: 1 });
blk(24, 'JELLY', 'Jelly', 'jelly', null, null, { weird: true, tip: 'Bouncy. Very bouncy.' });
blk(25, 'ROCKET', 'Rocket', 'rocket_top', 'rocket_side', 'rocket_bottom', { weird: true, tip: 'Place it, stand on it, hold on.' });
blk(26, 'BLACKHOLE', 'Black Hole', 'blackhole', null, null, { weird: true, tip: 'Eats everything. Keep your distance.' });
blk(27, 'NUKE', 'Nuke', 'nuke', null, null, { weird: true, tip: 'Four second fuse. Run.' });
blk(28, 'DISCO', 'Disco', 'disco', null, null, { weird: true, tip: 'It parties.' });
blk(29, 'PORTAL', 'Moon Portal', 'portal', null, null, { kind: 1, solid: false, weird: true, tip: 'Walk into it.' });
blk(30, 'PORD', 'Pord', 'pord', null, null, { hidden: true, weird: true, tip: "It's not hot, it's not cold. It's Pord." });
blk(31, 'CHEESE', 'Moon Cheese', 'cheese', null, null, { hidden: true, weird: true, tip: 'So it WAS true.' });
const OPAQUE = new Uint8Array(256), SOLID = new Uint8Array(256);
for (const b of BLOCKS) if (b) { OPAQUE[b.id] = b.kind === 0 ? 1 : 0; SOLID[b.id] = b.solid ? 1 : 0; }

// ---------------------------------------------------------------- atlas
const atlas = document.createElement('canvas'); atlas.width = atlas.height = TS * AC;
const actx = atlas.getContext('2d', { willReadFrequently: true });
const tex = new THREE.CanvasTexture(atlas);
tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
const tileAvg = [];
let usingKenney = false; const waterTint = [1, 1, 1];
function paintTile(t, time = 0) {
  const x = (t.i % AC) * TS, y = Math.floor(t.i / AC) * TS;
  actx.save(); actx.translate(x, y); actx.beginPath(); actx.rect(0, 0, TS, TS); actx.clip(); actx.clearRect(0, 0, TS, TS);
  if (t.img) { actx.imageSmoothingEnabled = true; actx.drawImage(t.img, 0, 0, TS, TS); }
  else t.paint(actx, mulberry32(strHash(t.name)), time);
  actx.restore();
}
function buildAtlas() {
  for (const t of TILE_LIST) paintTile(t);
  for (const t of TILE_LIST) {
    const d = actx.getImageData((t.i % AC) * TS, Math.floor(t.i / AC) * TS, TS, TS).data; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 128) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    tileAvg[t.i] = n ? [r / n / 255, g / n / 255, b / n / 255] : [1, 1, 1];
  }
  tex.needsUpdate = true;
}
buildAtlas();
async function loadKenney() {
  try {
    const res = await fetch('kenney/manifest.json', { cache: 'no-cache' }); if (!res.ok) return;
    const names = new Set((await res.json()).map(s => s.toLowerCase()));
    const jobs = [];
    for (const t of TILE_LIST) {
      const hit = t.kenney.find(k => names.has(k)); if (!hit) continue;
      jobs.push(new Promise(ok => { const im = new Image(); im.onload = () => { t.img = im; ok(); }; im.onerror = ok; im.src = 'kenney/' + hit + '.png'; }));
    }
    await Promise.all(jobs);
    if (jobs.length) { usingKenney = true; if (TILES.water.img) { waterTint[0] = 0.42; waterTint[1] = 0.68; waterTint[2] = 1; matWater.opacity = 0.8; } buildAtlas(); refreshIcons(); $('#credits').textContent = 'Textures: Kenney Voxel Pack (kenney.nl, CC0). Not affiliated with Mojang or Microsoft.'; }
  } catch (e) { /* no pack, painted textures it is */ }
}

// ---------------------------------------------------------------- three setup
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 1, 0.08, 400);
camera.rotation.order = 'YXZ';
scene.fog = new THREE.Fog(0x8ec5ff, 40, 80);
const matOpaque = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5 });
const matWater = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// sky bits
const skyGroup = new THREE.Group(); scene.add(skyGroup);
const sun = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0xfff2a8, fog: false }));
const moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ color: 0xdfe6f5, fog: false }));
skyGroup.add(sun, moonMesh);
const starGeo = new THREE.BufferGeometry(); { const p = []; const r = mulberry32(99); for (let i = 0; i < 1400; i++) { const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u); p.push(Math.cos(a) * s * 300, u * 300, Math.sin(a) * s * 300); } starGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); }
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true }));
skyGroup.add(stars);
const earthCanvas = document.createElement('canvas'); earthCanvas.width = earthCanvas.height = 128;
{ const c = earthCanvas.getContext('2d'), r = mulberry32(5); c.fillStyle = '#2a64d8'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 26; i++) { c.fillStyle = r() < 0.7 ? '#4aa036' : '#d8c27a'; c.beginPath(); c.arc(r() * 128, r() * 128, 6 + r() * 16, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 30; i++) c.fillRect(r() * 128, r() * 128, 10 + r() * 30, 3 + r() * 4); }
const earthTex = new THREE.CanvasTexture(earthCanvas); earthTex.colorSpace = THREE.SRGBColorSpace;
const earth = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ map: earthTex, fog: false }));
skyGroup.add(earth);
const highlight = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6 }));
highlight.visible = false; scene.add(highlight);

// ---------------------------------------------------------------- particles
const PMAX = 2500;
const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3), pVel = new Float32Array(PMAX * 3), pLife = new Float32Array(PMAX), pGrav = new Float32Array(PMAX);
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true }));
particles.frustumCulled = false; scene.add(particles);
let pNext = 0;
for (let i = 0; i < PMAX; i++) pPos[i * 3 + 1] = -9999;
function spawnP(x, y, z, vx, vy, vz, r, g, b, life, grav = 1) {
  const i = pNext; pNext = (pNext + 1) % PMAX;
  pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z; pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz;
  pCol[i * 3] = r; pCol[i * 3 + 1] = g; pCol[i * 3 + 2] = b; pLife[i] = life; pGrav[i] = grav;
}
function updateParticles(dt) {
  const g = gravity();
  for (let i = 0; i < PMAX; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt; if (pLife[i] <= 0) { pPos[i * 3 + 1] = -9999; continue; }
    pVel[i * 3 + 1] -= g * pGrav[i] * dt;
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}
function burst(x, y, z, id, n = 14) {
  const c = tileAvg[BLOCKS[id].t[1]] || [1, 1, 1];
  for (let i = 0; i < n; i++) spawnP(x + Math.random(), y + Math.random(), z + Math.random(), (Math.random() - .5) * 4, Math.random() * 4, (Math.random() - .5) * 4, c[0], c[1], c[2], 0.5 + Math.random() * 0.5);
}

// ---------------------------------------------------------------- sound (tiny synth)
let actxA = null;
function au() { if (!actxA) { try { actxA = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (actxA && actxA.state === 'suspended') actxA.resume(); return actxA; }
function tone(f, dur, type = 'square', vol = 0.06, slide = 0) { const a = au(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, a.currentTime); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), a.currentTime + dur); g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur); }
function noiseS(dur, vol = 0.2, lp = 1800) { const a = au(); if (!a) return; const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len); const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; const g = a.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(a.destination); s.start(); }
const sfx = {
  place: () => tone(220, 0.07, 'square', 0.05, -80),
  dig: () => noiseS(0.12, 0.25, 1400),
  boing: n => tone(180 + n * 30, 0.35, 'sine', 0.12, 500 + n * 60),
  beep: () => tone(880, 0.12, 'square', 0.05),
  boom: () => { noiseS(2.2, 0.9, 380); tone(60, 1.6, 'sine', 0.4, -40); },
  whoosh: () => noiseS(3.5, 0.35, 900),
  pop: () => { for (let i = 0; i < 6; i++) setTimeout(() => noiseS(0.25, 0.25, 3000), i * 120); },
  portal: () => tone(300, 0.8, 'sine', 0.1, 900),
};

// ---------------------------------------------------------------- world
const world = { seed: 1, dim: 'earth', chunks: new Map(), edits: { earth: {}, moon: {} }, rd: isTouch ? 4 : 6 };
let N = {};
function setSeed(seed) { world.seed = seed; N = { a: new Noise(seed), b: new Noise(seed + 1), m: new Noise(seed + 2), t: new Noise(seed + 3), f: new Noise(seed + 4), c1: new Noise(seed + 5), c2: new Noise(seed + 6) }; }
const ck = (cx, cz) => cx + ',' + cz;
function column(wx, wz) {
  const cont = fbm(N.a, wx * 0.0025, wz * 0.0025, 3), hills = fbm(N.b, wx * 0.011, wz * 0.011, 4);
  let m = N.m.n2(wx * 0.005, wz * 0.005); m = m > 0 ? m * m : 0;
  const h = clamp(Math.floor(SEA + 2 + cont * 16 + hills * 7 + m * 48), 4, H - 14);
  return { h, temp: fbm(N.t, wx * 0.002, wz * 0.002, 2), forest: N.f.n2(wx * 0.01, wz * 0.01) > 0.05 };
}
function tree(d, lx, y, lz, snowy, r, wood = B.LOG, leaf = B.LEAVES) {
  const set = (x, yy, z, id, soft) => { if (x < 0 || x > 15 || z < 0 || z > 15 || yy >= H) return; const i = (yy * CS + z) * CS + x; if (soft && d[i]) return; d[i] = id; };
  const th = 4 + ((r * 3) | 0);
  if (snowy) { for (let y2 = 2; y2 <= th + 1; y2++) { const rad = Math.max(0, Math.floor((th + 1 - y2) / 2)); for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) if (Math.abs(a) + Math.abs(b) <= rad + 1) set(lx + a, y + y2, lz + b, leaf, true); } set(lx, y + th + 2, lz, leaf, true); }
  else { for (let y2 = th - 2; y2 <= th + 1; y2++) { const rad = y2 > th - 1 ? 1 : 2; for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) if (!(Math.abs(a) === rad && Math.abs(b) === rad && (r * 10 + a + b) % 2 < 1)) set(lx + a, y + y2, lz + b, leaf, true); } }
  for (let y2 = 1; y2 <= th; y2++) set(lx, y + y2, lz, wood);
}
function genEarth(cx, cz) {
  const d = new Uint8Array(CS * CS * H);
  const cols = [];
  for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
    const wx = cx * 16 + lx, wz = cz * 16 + lz, { h, temp, forest } = column(wx, wz);
    const desert = temp > 0.3, snowy = temp < -0.3, mesa = temp > 0.5, beach = h <= SEA + 1 && h >= SEA - 3 && !snowy;
    const sandy = desert || beach;
    for (let y = 0; y < H; y++) {
      let id = 0;
      if (y === 0 || (y === 1 && hash3(wx, y, wz, 1) < 0.5)) id = B.BEDROCK;
      else if (y < h - 3) {
        id = B.STONE; const o = hash3(wx, y, wz, world.seed);
        if (o < 0.012) id = B.COAL; else if (o < 0.019 && y < 44) id = B.IRON; else if (o < 0.0215 && y < 26) id = B.GOLD; else if (o < 0.023 && y < 15) id = B.DIAMOND; else if (o < 0.0237 && y < 30) id = B.EMERALD; else if (o < 0.0244 && y < 20) id = B.RUBY;
        if (y > 2 && y < h - 5) { const a = N.c1.n3(wx * 0.045, y * 0.07, wz * 0.045), b = N.c2.n3(wx * 0.045, y * 0.07, wz * 0.045); if (a * a + b * b < 0.007) id = y < 7 ? B.LAVA : 0; }
      }
      else if (y < h) id = sandy ? (mesa ? B.REDSAND : B.SAND) : B.DIRT;
      else if (y === h) id = h < SEA - 4 ? B.GRAVEL : h < SEA ? B.SAND : sandy ? (mesa ? B.REDSAND : B.SAND) : snowy ? B.SNOW : B.GRASS;
      else if (y <= SEA) id = (snowy && y === SEA) ? B.ICE : B.WATER;
      if (id) d[(y * CS + lz) * CS + lx] = id;
    }
    cols.push([lx, lz, h, wx, wz, desert && !beach, snowy, forest]);
  }
  for (const [lx, lz, h, wx, wz, desert, snowy, forest] of cols) {
    if (lx < 2 || lx > 13 || lz < 2 || lz > 13 || h <= SEA) continue;
    const r = hash2(wx, wz, world.seed + 7);
    if (desert) { if (r < 0.006) { const n = 1 + ((r * 1000) % 3 | 0); for (let i = 1; i <= n; i++) d[((h + i) * CS + lz) * CS + lx] = B.CACTUS; } }
    else if (r < (forest ? 0.03 : 0.003)) { const k = hash2(wx, wz, 21); tree(d, lx, h, lz, snowy, r * 37 % 1, !snowy && k < 0.25 ? B.BIRCH : B.LOG, !snowy && k > 0.85 ? B.AUTUMN : B.LEAVES); }
    else if (!snowy && r < 0.034 && d[(h * CS + lz) * CS + lx] === B.GRASS && hash2(wx, wz, 23) < 0.15) d[(h * CS + lz) * CS + lx] = B.MOSSY;
  }
  return d;
}
function genMoon(cx, cz) {
  const d = new Uint8Array(CS * CS * H), CELL = 44;
  for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
    const wx = cx * 16 + lx, wz = cz * 16 + lz;
    let h = 40 + fbm(N.a, wx * 0.012, wz * 0.012, 4) * 6;
    const gx = Math.floor(wx / CELL), gz = Math.floor(wz / CELL);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const X = gx + a, Z = gz + b; if (hash2(X, Z, 11) > 0.75) continue;
      const ccx = X * CELL + hash2(X, Z, 12) * CELL, ccz = Z * CELL + hash2(X, Z, 13) * CELL, r = 5 + hash2(X, Z, 14) * 14;
      const k = Math.hypot(wx - ccx, wz - ccz) / r;
      if (k < 1) h -= (1 - k * k) * r * 0.55; else if (k < 1.3) h += (1 - (k - 1) / 0.3) * r * 0.13;
    }
    h = clamp(Math.floor(h), 6, H - 10);
    for (let y = 0; y <= h; y++) {
      let id = y === 0 ? B.BEDROCK : B.MOON;
      if (y < h - 3 && y > 1) { const o = hash3(wx, y, wz, 77); if (o < 0.006) id = B.CHEESE; else if (o < 0.01) id = B.IRON; }
      d[(y * CS + lz) * CS + lx] = id;
    }
  }
  return d;
}
function ensureData(cx, cz) {
  const k = ck(cx, cz); let c = world.chunks.get(k);
  if (c) return c;
  const d = world.dim === 'moon' ? genMoon(cx, cz) : genEarth(cx, cz);
  const e = world.edits[world.dim][k]; if (e) for (const i in e) d[i] = e[i];
  c = { cx, cz, k, data: d, mesh: null, wmesh: null, dirty: true };
  world.chunks.set(k, c); return c;
}
function getB(x, y, z) {
  if (y < 0) return B.BEDROCK; if (y >= H) return 0;
  const c = world.chunks.get(ck(x >> 4, z >> 4)); if (!c) return 0;
  return c.data[(y * CS + (z & 15)) * CS + (x & 15)];
}
const dirtySet = new Set();
function setB(x, y, z, id, defer = false) {
  if (y < 0 || y >= H) return;
  const cx = x >> 4, cz = z >> 4, c = ensureData(cx, cz), lx = x & 15, lz = z & 15, i = (y * CS + lz) * CS + lx;
  if (c.data[i] === id) return;
  c.data[i] = id;
  (world.edits[world.dim][c.k] ||= {})[i] = id; saveDirty = true;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if ((a === -1 && lx !== 0) || (a === 1 && lx !== 15) || (b === -1 && lz !== 0) || (b === 1 && lz !== 15)) continue;
    const n = world.chunks.get(ck(cx + a, cz + b)); if (n) { n.dirty = true; dirtySet.add(n); }
  }
  if (!defer) flushDirty();
}
function flushDirty() { for (const c of dirtySet) if (c.mesh || c.wmesh) meshChunk(c); dirtySet.clear(); }
// water finds its level: fills holes next to water, sideways and down only
function flood(cells) {
  const q = [];
  for (const [x, y, z] of cells) {
    if (getB(x, y, z)) continue;
    let lvl = -1;
    if (getB(x, y + 1, z) === B.WATER) lvl = y + 1;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (getB(x + a, y, z + b) === B.WATER) lvl = Math.max(lvl, y);
    if (lvl >= 0) q.push([x, y, z, lvl]);
  }
  let n = 0;
  while (q.length && n < 6000) {
    const [x, y, z, lvl] = q.shift();
    if (y > lvl || y <= 0 || getB(x, y, z)) continue;
    setB(x, y, z, B.WATER, true); n++;
    q.push([x + 1, y, z, lvl], [x - 1, y, z, lvl], [x, y, z + 1, lvl], [x, y, z - 1, lvl], [x, y - 1, z, lvl]);
  }
  if (n) flushDirty();
}

// ---------------------------------------------------------------- meshing
const PW = 18, PH = H + 2, pad = new Uint8Array(PW * PW * PH);
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: 0.62, t: 1 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 0.62, t: 1 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1.0, t: 0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 0.32, t: 2 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 0.5, t: 1 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: 0.5, t: 1 },
];
for (const F of FACES) { F.ax = []; for (let k = 0; k < 3; k++) if (F.n[k] === 0) F.ax.push(k); }
const AO = [0.28, 0.5, 0.72, 1];
const UVC = [[0, 0], [1, 0], [1, 1], [0, 1]];
function meshChunk(c) {
  // padded copy incl. neighbours
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const n = world.chunks.get(ck(c.cx + a, c.cz + b));
    const x0 = a === -1 ? 15 : 0, x1 = a === 1 ? 0 : 15, z0 = b === -1 ? 15 : 0, z1 = b === 1 ? 0 : 15;
    for (let y = 0; y < H; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const px_ = x + a * 16 + 1, pz = z + b * 16 + 1;
      pad[((y + 1) * PW + pz) * PW + px_] = n ? n.data[(y * CS + z) * CS + x] : 0;
    }
  }
  for (let z = 0; z < PW; z++) for (let x = 0; x < PW; x++) { pad[(0 * PW + z) * PW + x] = B.BEDROCK; pad[((PH - 1) * PW + z) * PW + x] = 0; }
  const P = (x, y, z) => pad[((y + 1) * PW + z + 1) * PW + x + 1];
  const O = { pos: [], uv: [], col: [], idx: [] }, W = { pos: [], uv: [], col: [], idx: [] };
  const d = c.data;
  for (let y = 0; y < H; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const id = d[(y * CS + z) * CS + x]; if (!id) continue;
    const bl = BLOCKS[id];
    for (let f = 0; f < 6; f++) {
      const F = FACES[f], nx = x + F.n[0], ny = y + F.n[1], nz = z + F.n[2], nb = P(nx, ny, nz);
      if (OPAQUE[nb]) continue;
      if (bl.kind !== 0 && nb === id) continue;
      if (bl.kind === 2 && nb !== 0 && BLOCKS[nb].kind === 2) continue;
      const T = bl.t[F.t], tu = (T % AC) * TS, tv = Math.floor(T / AC) * TS, A = atlas.width;
      const u0 = (tu + 0.5) / A, u1 = (tu + TS - 0.5) / A, v0 = 1 - (tv + TS - 0.5) / A, v1 = 1 - (tv + 0.5) / A;
      const M = bl.kind === 2 ? W : O, base = M.pos.length / 3;
      const ao = [3, 3, 3, 3];
      const lowTop = bl.kind === 2 && P(x, y + 1, z) !== id;
      for (let v = 0; v < 4; v++) {
        const C = F.c[v];
        if (bl.kind !== 2) {
          const ax = F.ax;
          const o1 = [nx, ny, nz], o2 = [nx, ny, nz], o3 = [nx, ny, nz];
          const d1 = C[ax[0]] ? 1 : -1, d2 = C[ax[1]] ? 1 : -1;
          o1[ax[0]] += d1; o2[ax[1]] += d2; o3[ax[0]] += d1; o3[ax[1]] += d2;
          const s1 = OPAQUE[P(o1[0], o1[1], o1[2])], s2 = OPAQUE[P(o2[0], o2[1], o2[2])], s3 = OPAQUE[P(o3[0], o3[1], o3[2])];
          ao[v] = s1 && s2 ? 0 : 3 - s1 - s2 - s3;
        }
        M.pos.push(c.cx * 16 + x + C[0], y + (lowTop && C[1] ? 0.875 : C[1]), c.cz * 16 + z + C[2]);
        M.uv.push(UVC[v][0] ? u1 : u0, UVC[v][1] ? v1 : v0);
        const s = F.s * AO[ao[v]]; M.col.push(s, s, s);
      }
      if (ao[1] + ao[3] > ao[0] + ao[2]) M.idx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
      else M.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  c.mesh = buildMesh(c.mesh, O, matOpaque);
  c.wmesh = buildMesh(c.wmesh, W, matWater);
  if (c.wmesh) c.wmesh.renderOrder = 1;
  c.dirty = false;
}
function buildMesh(old, M, mat) {
  if (old) { scene.remove(old); old.geometry.dispose(); }
  if (!M.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(M.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(M.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(M.col, 3));
  g.setIndex(M.idx); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; scene.add(m); return m;
}
function dropMeshes(c) { for (const k of ['mesh', 'wmesh']) if (c[k]) { scene.remove(c[k]); c[k].geometry.dispose(); c[k] = null; } c.dirty = true; }
function clearWorld() { for (const c of world.chunks.values()) dropMeshes(c); world.chunks.clear(); dirtySet.clear(); }

let need = [], needKey = '';
function updateChunks(budgetMs) {
  const pcx = Math.floor(player.pos.x / 16), pcz = Math.floor(player.pos.z / 16), rd = world.rd;
  const key = pcx + ',' + pcz + ',' + rd + world.dim;
  if (key !== needKey) {
    needKey = key; need = [];
    for (let a = -rd; a <= rd; a++) for (let b = -rd; b <= rd; b++) if (a * a + b * b <= rd * rd + 1) need.push([pcx + a, pcz + b, a * a + b * b]);
    need.sort((p, q) => p[2] - q[2]);
    for (const c of world.chunks.values()) {
      const dd = Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz));
      if (dd > rd + 1 && (c.mesh || c.wmesh)) dropMeshes(c);
      if (dd > rd + 4) world.chunks.delete(c.k);
    }
  }
  const t0 = performance.now();
  for (const [cx, cz] of need) {
    const c = ensureData(cx, cz);
    if (!c.dirty) continue;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) ensureData(cx + a, cz + b);
    meshChunk(c);
    if (performance.now() - t0 > budgetMs) break;
  }
}
function preload() { const rd = world.rd; world.rd = Math.min(2, rd); needKey = ''; updateChunks(1e9); world.rd = rd; needKey = ''; }
function surfaceY(x, z) { ensureData(x >> 4, z >> 4); for (let y = H - 1; y > 0; y--) { const id = getB(x, y, z); if (SOLID[id] && id !== B.LEAVES && id !== B.AUTUMN) return y + 1; if (id === B.WATER) return y + 1; } return H - 4; }

// ---------------------------------------------------------------- player
const player = { pos: new THREE.Vector3(8, 60, 8), vel: new THREE.Vector3(), yaw: 0, pitch: 0, onGround: false, flying: false, chute: false, inWater: false, riding: null, portalArmed: true, bounces: 0 };
const gravity = () => world.dim === 'moon' ? 4.7 : 28;
function boxHits(x, y, z) {
  const x0 = Math.floor(x - 0.3), x1 = Math.floor(x + 0.3 - 1e-6), y0 = Math.floor(y), y1 = Math.floor(y + 1.8 - 1e-6), z0 = Math.floor(z - 0.3), z1 = Math.floor(z + 0.3 - 1e-6);
  for (let yy = y0; yy <= y1; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) if (SOLID[getB(xx, yy, zz)]) return true;
  return false;
}
function touching(id) {
  const p = player.pos;
  for (let yy = Math.floor(p.y); yy <= Math.floor(p.y + 1.7); yy++) for (let zz = Math.floor(p.z - 0.3); zz <= Math.floor(p.z + 0.3); zz++) for (let xx = Math.floor(p.x - 0.3); xx <= Math.floor(p.x + 0.3); xx++) if (getB(xx, yy, zz) === id) return true;
  return false;
}
function moveAxis(ax, amt) {
  const p = player.pos; p[ax] += amt;
  if (!boxHits(p.x, p.y, p.z)) return false;
  if (ax === 'y') { if (amt < 0) p.y = Math.floor(p.y) + 1; else p.y = Math.floor(p.y + 1.8) - 1.8 - 0.001; }
  else if (amt > 0) p[ax] = Math.floor(p[ax] + 0.3) - 0.3 - 0.001; else p[ax] = Math.floor(p[ax] - 0.3) + 1.3 + 0.001;
  return true;
}
const input = { mx: 0, mz: 0, jump: false, down: false, sprint: false };
let lastJumpTap = 0;
function toggleFly(on = !player.flying) { player.flying = on; player.vel.y = 0; $('#btnFly').classList.toggle('on', on); $('#btnDown').classList.toggle('hidden', !on || !isTouch); toast(on ? 'Flying' : 'Walking', 900); }
function respawn(msg) { const s = spawnPoint(); player.pos.copy(s); player.vel.set(0, 0, 0); player.chute = false; player.riding = null; if (msg) toast(msg, 2600); }
function spawnPoint() { return new THREE.Vector3(world.spawn.x + 0.5, surfaceY(world.spawn.x, world.spawn.z) + 0.01, world.spawn.z + 0.5); }

function updatePlayer(dt) {
  const p = player.pos, v = player.vel;
  ensureData(Math.floor(p.x) >> 4, Math.floor(p.z) >> 4);
  if (player.riding) return;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
  const mag = Math.hypot(input.mx, input.mz);
  player.inWater = touching(B.WATER) || touching(B.LAVA);
  let speed = player.flying ? (input.sprint || mag > 0.95 ? 16 : 10) : (input.sprint || mag > 0.95 ? 5.8 : 4.3);
  if (player.inWater && !player.flying) speed *= 0.55;
  const wx = (fx * input.mz + rx * input.mx) * speed, wz = (fz * input.mz + rz * input.mx) * speed;
  const k = player.flying ? 10 : player.onGround ? 14 : 4;
  v.x += (wx - v.x) * Math.min(1, k * dt); v.z += (wz - v.z) * Math.min(1, k * dt);
  const g = gravity();
  if (player.flying) { v.y += (((input.jump ? 1 : 0) - (input.down ? 1 : 0)) * 9 - v.y) * Math.min(1, 10 * dt); }
  else if (player.inWater) { v.y -= g * 0.25 * dt; v.y = Math.max(v.y, -3); if (input.jump) v.y = 3.6; }
  else {
    v.y -= g * dt; if (player.chute) v.y = Math.max(v.y, -3.2);
    if (input.jump && player.onGround) { v.y = 8.6; player.onGround = false; }
  }
  const vyBefore = v.y;
  const steps = Math.ceil(Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) * dt / 0.4) || 1, sdt = dt / steps;
  let hitX = false, hitZ = false, landed = false;
  for (let s = 0; s < steps; s++) {
    if (moveAxis('x', v.x * sdt)) { hitX = true; }
    if (moveAxis('z', v.z * sdt)) { hitZ = true; }
    if (moveAxis('y', v.y * sdt)) { if (v.y < 0) landed = true; v.y = 0; }
  }
  player.onGround = landed || (!player.flying && boxHits(p.x, p.y - 0.05, p.z));
  if (landed) {
    if (player.flying && !input.down) {} else if (player.flying) toggleFly(false);
    const under = getB(Math.floor(p.x), Math.floor(p.y - 0.5), Math.floor(p.z));
    if (under === B.JELLY && !player.flying) {
      player.bounces++; v.y = Math.max(-vyBefore * 0.9, 13) + Math.min(player.bounces, 12) * 0.6; player.onGround = false; sfx.boing(player.bounces);
      burst(Math.floor(p.x), Math.floor(p.y - 1), Math.floor(p.z), B.JELLY, 8);
      if (player.bounces === 10) toast('🏆 Boing Professional', 2500);
    } else player.bounces = 0;
    if (player.chute) { player.chute = false; toast('🏆 Lithobraking avoided', 2200); }
  }
  // auto-jump (one block steps) for thumbs
  if (!player.flying && player.onGround && (hitX || hitZ) && mag > 0.2 && isTouch) {
    const ahead = new THREE.Vector3(p.x + fx * input.mz * 0.6 + rx * input.mx * 0.6, p.y, p.z + fz * input.mz * 0.6 + rz * input.mx * 0.6);
    if (!boxHits(ahead.x, p.y + 1.05, ahead.z)) v.y = 7.4;
  }
  if (p.y < -30) respawn('You fell out of the world. Classic.');
  // portal
  const inPortal = touching(B.PORTAL);
  if (inPortal && player.portalArmed) { player.portalArmed = false; switchDim(); }
  else if (!inPortal) player.portalArmed = true;
  if (touching(B.LAVA) && Math.random() < dt * 3) { spawnP(p.x, p.y + 1, p.z, 0, 2, 0, 1, .4, 0, .6, -0.3); }
}

// ---------------------------------------------------------------- raycast
function raycast(o, d, max = 8) {
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
  const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const tdx = d.x ? Math.abs(1 / d.x) : Infinity, tdy = d.y ? Math.abs(1 / d.y) : Infinity, tdz = d.z ? Math.abs(1 / d.z) : Infinity;
  let tx = d.x ? (d.x > 0 ? x + 1 - o.x : o.x - x) * tdx : Infinity, ty = d.y ? (d.y > 0 ? y + 1 - o.y : o.y - y) * tdy : Infinity, tz = d.z ? (d.z > 0 ? z + 1 - o.z : o.z - z) * tdz : Infinity;
  let px_ = x, py = y, pz = z;
  for (let i = 0; i < 64; i++) {
    const id = getB(x, y, z);
    if (id && id !== B.WATER && id !== B.LAVA) return { x, y, z, px: px_, py, pz, id };
    px_ = x; py = y; pz = z;
    let t;
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; } else if (ty < tz) { y += sy; t = ty; ty += tdy; } else { z += sz; t = tz; tz += tdz; }
    if (t > max) return null;
  }
  return null;
}
const tmpV = new THREE.Vector3();
function rayFromScreen(cx, cy) {
  if (cx == null) { camera.getWorldDirection(tmpV); return tmpV.clone(); }
  tmpV.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
  return tmpV.clone();
}

// ---------------------------------------------------------------- actions
const hotbar = [B.GRASS, B.PLANKS, B.GLASS, B.JELLY, B.ROCKET, B.BLACKHOLE, B.NUKE, B.DISCO, B.PORTAL];
let sel = 0;
const unlocked = new Set();
function breakAt(cx, cy) {
  const h = raycast(camera.position, rayFromScreen(cx, cy)); if (!h) return;
  if (h.id === B.BEDROCK) { toast('Bedrock says no.', 900); return; }
  setB(h.x, h.y, h.z, 0); burst(h.x, h.y, h.z, h.id); sfx.dig(); flood([[h.x, h.y, h.z]]);
  if (h.id === B.PORD) { setB(h.x, h.y + 1, h.z, B.PORD); toast("You can't kill a Pord.", 1800); }
  if (h.id === B.CHEESE && !unlocked.has(B.CHEESE)) { unlock(B.CHEESE); toast('🧀 The Moon IS made of cheese! (added to your blocks)', 3200); }
  // a cut-off log or a removed nuke cancels nothing; simple and honest
}
function useAt(cx, cy) {
  const h = raycast(camera.position, rayFromScreen(cx, cy)); if (!h) return;
  if (h.id === B.PORTAL) { switchDim(); return; }
  if (h.id === B.PORD) { toast('The Pord stares back.', 1400); return; }
  const id = hotbar[sel]; if (!id) return;
  if (getB(h.px, h.py, h.pz) && getB(h.px, h.py, h.pz) !== B.WATER) return;
  if (SOLID[id]) {
    const p = player.pos;
    if (h.px + 1 > p.x - 0.3 && h.px < p.x + 0.3 && h.pz + 1 > p.z - 0.3 && h.pz < p.z + 0.3 && h.py + 1 > p.y && h.py < p.y + 1.8) return;
  }
  setB(h.px, h.py, h.pz, id); sfx.place();
  onPlaced(h.px, h.py, h.pz, id);
}
function onPlaced(x, y, z, id) {
  if (id === B.ROCKET) entities.push(new Rocket(x, y, z));
  else if (id === B.BLACKHOLE) entities.push(new BlackHole(x, y, z));
  else if (id === B.NUKE) entities.push(new Nuke(x, y, z, 4));
  if (id === B.NUKE && world.dim === 'moon' && !player._moonNuke) { player._moonNuke = true; setTimeout(() => toast('The Moon has filed a formal complaint.', 2600), 4600); }
}

// ---------------------------------------------------------------- weird entities
const entities = [];
class Rocket {
  constructor(x, y, z) {
    this.c = [x, y, z]; this.t = 0; this.flying = false; this.vy = 0; this.pos = new THREE.Vector3(x + 0.5, y, z + 0.5); this.rider = false; this.lastCount = 4;
    const g = new THREE.Group();
    const white = new THREE.MeshBasicMaterial({ color: 0xeef0f4 }), red = new THREE.MeshBasicMaterial({ color: 0xd22d2d });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.4, 12), white); body.position.y = 0.7;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 12), red); nose.position.y = 1.75;
    g.add(body, nose);
    for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.45), red); const a = i * 2.094; f.position.set(Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5); f.rotation.y = -a; g.add(f); }
    g.visible = false; this.g = g; scene.add(g);
  }
  update(dt) {
    this.t += dt; const [x, y, z] = this.c;
    if (!this.flying) {
      if (getB(x, y, z) !== B.ROCKET) { scene.remove(this.g); return false; }
      const n = Math.ceil(3 - this.t);
      if (n !== this.lastCount && n > 0) { this.lastCount = n; sfx.beep(); const near = player.pos.distanceTo(this.pos) < 12; if (near) toast(`Launch in ${n}…`, 800); }
      if (Math.random() < dt * 20) spawnP(x + 0.5, y, z + 0.5, (Math.random() - .5) * 2, 0.5, (Math.random() - .5) * 2, .8, .8, .8, .6, -0.2);
      if (this.t >= 3) {
        const p = player.pos;
        this.rider = Math.abs(p.x - this.pos.x) < 0.95 && Math.abs(p.z - this.pos.z) < 0.95 && p.y > y + 0.7 && p.y < y + 2.2;
        setB(x, y, z, 0); this.flying = true; this.g.visible = true; this.g.position.copy(this.pos); sfx.whoosh();
        if (this.rider) { player.riding = this; player.flying = false; toast('🚀 Hold on!', 1500); }
      }
      return true;
    }
    this.vy = Math.min(this.vy + 24 * dt, 60); this.pos.y += this.vy * dt; this.g.position.copy(this.pos); this.g.rotation.y += dt * 2;
    for (let i = 0; i < 6; i++) spawnP(this.pos.x + (Math.random() - .5) * .4, this.pos.y - 0.1, this.pos.z + (Math.random() - .5) * .4, (Math.random() - .5) * 3, -8 - Math.random() * 6, (Math.random() - .5) * 3, 1, .5 + Math.random() * .4, .1, .7, 0.2);
    if (this.rider) { player.pos.set(this.pos.x, this.pos.y + 2.1, this.pos.z); player.vel.set(0, this.vy, 0); }
    if (this.pos.y > H + 90 || this.t > 11) {
      const cols = [[1, .3, .3], [.3, 1, .4], [.4, .6, 1], [1, .9, .3], [1, .4, 1]];
      for (let i = 0; i < 400; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), sp = 9 + Math.random() * 5, c = cols[i % 5]; spawnP(this.pos.x, this.pos.y + 1, this.pos.z, Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, c[0], c[1], c[2], 1.6 + Math.random(), 0.15); }
      sfx.pop(); scene.remove(this.g);
      if (this.rider) { player.riding = null; player.chute = true; player.vel.set(0, 2, 0); toast('🪂 Parachute deployed', 2200); }
      return false;
    }
    return true;
  }
}
class BlackHole {
  constructor(x, y, z) {
    this.c = [x, y, z]; this.ctr = new THREE.Vector3(x + .5, y + .5, z + .5); this.t = 0; this.acc = 0; this.started = false; this.gone = [];
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12), new THREE.MeshBasicMaterial({ color: 0x000000 })));
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.18, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ring.rotation.x = 1.25; g.add(this.ring);
    this.ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.08, 6, 40), new THREE.MeshBasicMaterial({ color: 0x8b3dff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ring2.rotation.x = 1.4; g.add(this.ring2);
    g.position.copy(this.ctr); this.g = g;
  }
  update(dt) {
    const [x, y, z] = this.c;
    if (!this.started) { this.started = true; setB(x, y, z, 0); scene.add(this.g); toast('⚫ Black hole! Get away from it.', 1800); tone(70, 3, 'sawtooth', 0.08, -30); }
    this.t += dt; const life = 10, r = Math.min(7.5, 1.2 + this.t * 1.1), sc = this.t > life ? Math.max(0, 1 - (this.t - life) * 2) : Math.min(1, 0.3 + this.t * 0.4) * (1 + r * 0.12);
    this.g.scale.setScalar(sc); this.ring.rotation.z += dt * 4; this.ring2.rotation.z -= dt * 2.5;
    if (this.t < life) {
      this.acc += dt;
      while (this.acc > 0.03) {
        this.acc -= 0.03;
        for (let k = 0; k < 5; k++) {
          const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), d = r * Math.cbrt(Math.random());
          const bx = Math.floor(this.ctr.x + Math.cos(a) * s * d), by = Math.floor(this.ctr.y + u * d), bz = Math.floor(this.ctr.z + Math.sin(a) * s * d);
          const id = getB(bx, by, bz); if (!id || id === B.BEDROCK || by <= 0) continue;
          setB(bx, by, bz, 0, true); this.gone.push([bx, by, bz]);
          const c = tileAvg[BLOCKS[id].t[1]];
          for (let q = 0; q < 2; q++) { const px0 = bx + Math.random(), py0 = by + Math.random(), pz0 = bz + Math.random(); spawnP(px0, py0, pz0, (this.ctr.x - px0) * 2.2, (this.ctr.y - py0) * 2.2, (this.ctr.z - pz0) * 2.2, c[0], c[1], c[2], 0.45, 0); }
        }
      }
      if (Math.floor(this.t * 6) !== Math.floor((this.t - dt) * 6)) flushDirty();
      // gravity on the player
      tmpV.copy(this.ctr).sub(player.pos).sub({ x: 0, y: 0.9, z: 0 }); const dist = tmpV.length();
      if (dist < 14 && !player.riding) { player.vel.addScaledVector(tmpV.normalize(), (50 / (dist + 1)) * dt); if (player.flying) player.pos.addScaledVector(tmpV, 2 * dt / (dist + .5)); }
      if (dist < 1.3) { respawn('🍝 You got spaghettified.'); }
      return true;
    }
    if (sc <= 0) { flushDirty(); flood(this.gone); scene.remove(this.g); for (let i = 0; i < 120; i++) spawnP(this.ctr.x, this.ctr.y, this.ctr.z, (Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14, .7, .5, 1, .8, 0); sfx.pop(); return false; }
    return true;
  }
}
let shake = 0;
class Nuke {
  constructor(x, y, z, fuse) { this.c = [x, y, z]; this.t = 0; this.fuse = fuse; this.blink = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.06, 1.06), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); this.blink.position.set(x + .5, y + .5, z + .5); scene.add(this.blink); this.lastBeep = -1; }
  update(dt) {
    const [x, y, z] = this.c; this.t += dt;
    if (getB(x, y, z) !== B.NUKE) { scene.remove(this.blink); return false; }
    const rate = this.t > this.fuse - 1 ? 10 : 3, ph = Math.floor(this.t * rate);
    this.blink.material.opacity = ph % 2 ? 0.75 : 0;
    if (ph !== this.lastBeep && ph % 2 && this.fuse > 1) { this.lastBeep = ph; sfx.beep(); }
    if (this.t >= this.fuse) { scene.remove(this.blink); explode(x, y, z, 10); return false; }
    return true;
  }
}
function explode(x, y, z, R) {
  const cx = x + .5, cy = y + .5, cz = z + .5, gone = [];
  for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const d2 = dx * dx + dy * dy * 1.15 + dz * dz, rr = R + hash3(x + dx, y + dy, z + dz, 3) * 1.6 - 0.8;
    if (d2 > rr * rr) continue;
    const bx = x + dx, by = y + dy, bz = z + dz, id = getB(bx, by, bz);
    if (!id || id === B.BEDROCK || by <= 0) continue;
    if (id === B.NUKE && !(dx === 0 && dy === 0 && dz === 0)) { if (!entities.some(e => e instanceof Nuke && e.c[0] === bx && e.c[1] === by && e.c[2] === bz)) entities.push(new Nuke(bx, by, bz, 0.25 + Math.random() * 0.3)); continue; }
    setB(bx, by, bz, 0, true); gone.push([bx, by, bz]);
    if (Math.random() < 0.04) { const c = tileAvg[BLOCKS[id].t[1]]; spawnP(bx + .5, by + .5, bz + .5, dx * 2.2 + (Math.random() - .5) * 4, dy * 2 + 8, dz * 2.2 + (Math.random() - .5) * 4, c[0], c[1], c[2], 2.5, 1); }
  }
  flushDirty(); flood(gone);
  // mushroom cloud
  for (let i = 0; i < 500; i++) { const a = Math.random() * 6.283, s = Math.random(); const stem = i < 200; spawnP(cx + Math.cos(a) * s * (stem ? 2 : 3), cy, cz + Math.sin(a) * s * (stem ? 2 : 3), Math.cos(a) * (stem ? 1 : 9) * s, stem ? 14 + Math.random() * 8 : 10 + Math.random() * 4, Math.sin(a) * (stem ? 1 : 9) * s, 1, .45 + Math.random() * .45, .1 + Math.random() * .2, 2.2 + Math.random(), -0.05); }
  const d = player.pos.distanceTo(tmpV.set(cx, cy, cz));
  if (d < 26) { tmpV.subVectors(player.pos, tmpV).normalize(); player.vel.addScaledVector(tmpV, 34 * (1 - d / 26)); player.vel.y += 12 * (1 - d / 26); }
  shake = Math.max(shake, d < 60 ? 1.2 * (1 - d / 60) + 0.25 : 0.2);
  const fl = $('#flash'); fl.style.transition = 'none'; fl.style.opacity = d < 80 ? 1 : 0.4; requestAnimationFrame(() => { fl.style.transition = 'opacity 1.6s'; fl.style.opacity = 0; });
  sfx.boom();
}

// ---------------------------------------------------------------- dimensions
function switchDim() {
  const to = world.dim === 'earth' ? 'moon' : 'earth';
  saveGame();
  const fl = $('#flash'); fl.style.background = '#a35cff'; fl.style.transition = 'none'; fl.style.opacity = 1; requestAnimationFrame(() => { fl.style.transition = 'opacity 1.2s'; fl.style.opacity = 0; setTimeout(() => fl.style.background = '#fff', 1300); });
  sfx.portal();
  clearWorld(); world.dim = to; needKey = '';
  const fx = Math.round(-Math.sin(player.yaw) * 3), fz = Math.round(-Math.cos(player.yaw) * 3);
  const px_ = Math.floor(player.pos.x) + fx, pz = Math.floor(player.pos.z) + fz;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) ensureData((px_ >> 4) + a, (pz >> 4) + b);
  const sy = surfaceY(px_, pz); player.pos.set(px_ + .5, sy + .01, pz + .5); player.vel.set(0, 0, 0); player.flying = false; toggleFlyUI();
  // a way home, right behind you
  const bx = Math.floor(player.pos.x) - fx, bz = Math.floor(player.pos.z) - fz;
  if (getB(bx, surfaceY(bx, bz) - 1, bz) !== B.PORTAL) { const y2 = surfaceY(bx, bz); setB(bx, y2, bz, B.PORTAL); setB(bx, y2 + 1, bz, B.PORTAL); }
  player.portalArmed = false;
  preload();
  toast(to === 'moon' ? '🌕 Welcome to the Moon. Low gravity!' : '🌍 Back on Earth', 2500);
}
function toggleFlyUI() { $('#btnFly').classList.toggle('on', player.flying); $('#btnDown').classList.toggle('hidden', !player.flying || !isTouch); }

// ---------------------------------------------------------------- sky + time
let dayTime = 0.3; // 0..1, 0.25 = noon-ish rising
const cSky = new THREE.Color(), cDay = new THREE.Color(0x8ec5ff), cNight = new THREE.Color(0x070b1f), cSet = new THREE.Color(0xff9a5a);
function updateSky(dt) {
  dayTime = (dayTime + dt / 600) % 1;
  const ang = dayTime * Math.PI * 2, sunH = Math.sin(ang);
  const cp = camera.position; skyGroup.position.copy(cp);
  if (world.dim === 'moon') {
    cSky.set(0x000000); scene.background = cSky; scene.fog.color.set(0x000000); scene.fog.near = world.rd * 16; scene.fog.far = world.rd * 16 + 60;
    matOpaque.color.setScalar(1); matWater.color.setRGB(...waterTint);
    stars.material.opacity = 1; earth.visible = true; earth.position.set(-120, 140, -180); earth.rotation.y += dt * 0.05;
    sun.position.set(Math.cos(0.9) * 250, Math.sin(0.9) * 250, 60); sun.lookAt(cp); moonMesh.visible = false;
    return;
  }
  earth.visible = false; moonMesh.visible = true;
  const day = clamp(sunH * 2.2 + 0.35, 0, 1);
  cSky.copy(cNight).lerp(cDay, day);
  const setAmt = clamp(1 - Math.abs(sunH) * 4, 0, 1) * 0.55; cSky.lerp(cSet, setAmt * day);
  if (player.pos.y < 30 && surfaceY(Math.floor(player.pos.x), Math.floor(player.pos.z)) > player.pos.y + 6) cSky.multiplyScalar(0.25);
  scene.background = cSky; scene.fog.color.copy(cSky);
  scene.fog.near = world.rd * 16 * 0.55; scene.fog.far = world.rd * 16 - 2;
  const light = 0.22 + 0.78 * day; matOpaque.color.setScalar(light); matWater.color.setRGB(light * waterTint[0], light * waterTint[1], light * waterTint[2]);
  sun.position.set(Math.cos(ang) * 250, sunH * 250, 30); sun.lookAt(cp);
  moonMesh.position.set(-Math.cos(ang) * 250, -sunH * 250, -30); moonMesh.lookAt(cp);
  stars.material.opacity = clamp(1 - day * 1.6, 0, 1);
}

// ---------------------------------------------------------------- UI
let toastT = 0;
function toast(msg, ms = 1500) { const t = $('#toast'); t.textContent = msg; t.style.opacity = 1; toastT = performance.now() + ms; }
const iconCache = {};
function iconFor(id) {
  if (iconCache[id]) return iconCache[id];
  const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'), b = BLOCKS[id];
  const src = (ti) => [(ti % AC) * TS, Math.floor(ti / AC) * TS];
  const face = (ti, m, shade) => { x.setTransform(...m); const [sx, sy] = src(ti); x.drawImage(atlas, sx, sy, TS, TS, 0, 0, TS, TS); if (shade) { x.fillStyle = `rgba(0,0,0,${shade})`; x.fillRect(0, 0, TS, TS); } };
  face(b.t[1], [22 / 64, 11 / 64, 0, 22 / 64, 2, 13], 0.18);
  face(b.t[1], [22 / 64, -11 / 64, 0, 22 / 64, 24, 24], 0.36);
  face(b.t[0], [22 / 64, 11 / 64, -22 / 64, 11 / 64, 24, 2], 0);
  return iconCache[id] = c.toDataURL();
}
function refreshIcons() { for (const k in iconCache) delete iconCache[k]; drawHotbar(); if (!$('#inv').classList.contains('hidden')) drawInv(); }
function drawHotbar() {
  const hb = $('#hotbar'); hb.innerHTML = '';
  hotbar.forEach((id, i) => {
    const s = document.createElement('div'); s.className = 'slot' + (i === sel ? ' sel' : '');
    s.innerHTML = (id ? `<img src="${iconFor(id)}" alt="">` : '') + (isTouch ? '' : `<span class="k">${i + 1}</span>`);
    s.addEventListener('pointerdown', e => { e.stopPropagation(); select(i); });
    hb.appendChild(s);
  });
}
let nameT = 0;
function select(i) { sel = i; drawHotbar(); const id = hotbar[i]; const n = $('#name'); n.textContent = id ? BLOCKS[id].name : ''; n.style.opacity = 1; nameT = performance.now() + 1500; }
function drawInv() {
  const g = $('#invGrid'); g.innerHTML = '';
  for (const b of [...BLOCKS].filter(Boolean).sort((p, q) => (p.weird - q.weird) || (p.id - q.id))) {
    if (!b || (b.hidden && !unlocked.has(b.id)) || b.id === B.BEDROCK) continue;
    const s = document.createElement('div'); s.className = 'slot' + (b.weird ? ' weird' : ''); s.innerHTML = `<img src="${iconFor(b.id)}" alt="${b.name}">`; s.title = b.name;
    s.addEventListener('pointerdown', e => { e.stopPropagation(); hotbar[sel] = b.id; drawHotbar(); $('#invTip').textContent = b.name + (b.tip ? ' — ' + b.tip : ''); });
    g.appendChild(s);
  }
}
function unlock(id) { unlocked.add(id); try { localStorage.setItem('volxa:unlocked', JSON.stringify([...unlocked])); } catch (e) { } }

// ---------------------------------------------------------------- state / screens
let state = 'title';
const show = (id, on) => $(id).classList.toggle('hidden', !on);
function setState(s) {
  state = s;
  show('#title', s === 'title'); show('#pause', s === 'pause'); show('#inv', s === 'inv'); show('#help', s === 'help');
  show('#hud', s === 'play' || s === 'inv' || s === 'pause');
  if (s === 'inv') { drawInv(); $('#invTip').textContent = 'Tap a block to put it in your hand'; }
  if (s !== 'play' && document.pointerLockElement) document.exitPointerLock();
  for (const k in input) input[k] = typeof input[k] === 'number' ? 0 : false;
}
const SPLASHES = ['Minecraft would never!', 'Contains one (1) black hole!', 'Pords not included. Or are they?', 'Rockets are a safe way to travel!', 'Now with a Moon!', 'Nukes set off nukes!', 'Bouncy!', 'Also try Stardust!', 'Also try Ampersaber!', 'Built from 100% cubes!', 'Is the Moon cheese? Go find out!', 'Spaghettification included!', 'Disco forever!', 'Parachute sold separately! (Not really, it is free.)'];
$('#splash').textContent = SPLASHES[(Math.random() * SPLASHES.length) | 0];
let logoTaps = 0, logoT = 0;
$('#logo').addEventListener('pointerdown', () => {
  const now = performance.now(); logoTaps = now - logoT < 700 ? logoTaps + 1 : 1; logoT = now; tone(400 + logoTaps * 60, 0.08, 'square', 0.05);
  if (logoTaps === 7) { unlock(B.PORD); $('#splash').textContent = 'A Pord has entered the chat.'; tone(500, 0.6, 'sine', 0.12, 700); }
});

const SAVE = 'volxa:save:v1';
let saveDirty = false;
let inGame = false;
function saveGame(force) {
  if (!inGame || (!force && !saveDirty)) return;
  try {
    localStorage.setItem(SAVE, JSON.stringify({ seed: world.seed, dim: world.dim, spawn: world.spawn, edits: world.edits, pos: [player.pos.x, player.pos.y, player.pos.z], yaw: player.yaw, pitch: player.pitch, time: dayTime, hotbar, rd: world.rd, sens, flying: player.flying }));
    saveDirty = false;
  } catch (e) { toast('Could not save (storage full?)', 2000); }
}
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch (e) { return null; } }
let sens = isTouch ? 6 : 6;
try { JSON.parse(localStorage.getItem('volxa:unlocked') || '[]').forEach(i => unlocked.add(i)); } catch (e) { }
{ const s = loadSave(); if (s) { if (s.rd) world.rd = s.rd; if (s.sens) sens = s.sens; } }

function startGame(fresh) {
  au();
  const s = fresh ? null : loadSave();
  $('#loading').classList.remove('hidden');
  setTimeout(() => {
    clearWorld(); entities.length = 0; needKey = '';
    if (s) {
      setSeed(s.seed); world.edits = s.edits || { earth: {}, moon: {} }; world.edits.earth ||= {}; world.edits.moon ||= {};
      world.dim = s.dim || 'earth'; world.spawn = s.spawn || { x: 8, z: 8 }; dayTime = s.time ?? 0.3;
      if (s.hotbar) s.hotbar.forEach((v, i) => hotbar[i] = v);
      player.pos.set(...s.pos); player.yaw = s.yaw || 0; player.pitch = s.pitch || 0; player.flying = !!s.flying;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) ensureData((Math.floor(player.pos.x) >> 4) + a, (Math.floor(player.pos.z) >> 4) + b);
    } else {
      setSeed((Math.random() * 1e9) | 0); world.edits = { earth: {}, moon: {} }; world.dim = 'earth'; dayTime = 0.3;
      // find a dry spawn
      let sx = 8, sz = 8;
      for (let r = 0; r < 400; r += 12) { let ok = false; for (let a = 0; a < 6.28 && !ok; a += 0.6) { const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r); if (column(x, z).h > SEA + 1) { sx = x; sz = z; ok = true; } } if (ok) break; }
      world.spawn = { x: sx, z: sz }; player.flying = false; player.yaw = 0; player.pitch = -0.1;
      player.pos.copy(spawnPoint());
      saveDirty = true;
    }
    player.vel.set(0, 0, 0); player.riding = null; player.chute = false; player.portalArmed = !touching(B.PORTAL);
    toggleFlyUI(); preload(); inGame = true;
    $('#loading').classList.add('hidden');
    drawHotbar(); setState('play');
    if (!s) toast(isTouch ? 'Left thumb: move · Right: look · Tap: place · Hold: break' : 'Click to look · WASD · Left: break · Right: place · E: blocks', 4000);
    saveGame(true);
  }, 30);
}

$('#btnPlay').onclick = () => startGame(false);
$('#btnNew').onclick = () => { if (!loadSave() || confirm('Start a new world? Your current world will be replaced.')) startGame(true); };
$('#btnHelp').onclick = () => setState('help');
$('#btnHelpBack').onclick = () => setState('title');
$('#btnPause').addEventListener('pointerdown', e => { e.stopPropagation(); setState('pause'); });
$('#btnResume').onclick = () => setState('play');
$('#btnQuit').onclick = () => { saveGame(true); inGame = false; setState('title'); };
$('#btnSpawn').onclick = () => { if (world.dim !== 'earth') { setState('play'); switchDim(); } respawn(); setState('play'); };
$('#btnTime').onclick = () => { dayTime = dayTime < 0.5 ? 0.5 : 0.98; setState('play'); };
$('#btnInv').addEventListener('pointerdown', e => { e.stopPropagation(); setState('inv'); });
$('#btnInvClose').onclick = () => setState('play');
const rdEl = $('#rd'), sensEl = $('#sens');
rdEl.value = world.rd; $('#rdv').textContent = world.rd; sensEl.value = sens; $('#sensv').textContent = sens;
rdEl.oninput = () => { world.rd = +rdEl.value; $('#rdv').textContent = world.rd; needKey = ''; camera.far = world.rd * 16 + 300; camera.updateProjectionMatrix(); };
sensEl.oninput = () => { sens = +sensEl.value; $('#sensv').textContent = sens; };

// ---------------------------------------------------------------- touch controls
const joy = $('#joy'), knob = $('#knob');
let joyId = null, joyO = [0, 0];
const looks = new Map();
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  au();
  if (state !== 'play') return;
  if (e.pointerType === 'mouse') { if (!document.pointerLockElement) { canvas.requestPointerLock?.(); return; } if (e.button === 0) { breakAt(); mouseBreak = performance.now() + 260; mouseDown = true; } else if (e.button === 2) useAt(); return; }
  canvas.setPointerCapture?.(e.pointerId);
  if (e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.25 && joyId === null) {
    joyId = e.pointerId; joyO = [e.clientX, e.clientY]; joy.style.display = 'block'; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; knob.style.transform = '';
    $('#joyHint').style.display = 'none';
    return;
  }
  looks.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, held: false, next: 0 });
});
canvas.addEventListener('pointermove', e => {
  if (state !== 'play') return;
  if (e.pointerType === 'mouse') { if (document.pointerLockElement) { player.yaw -= e.movementX * 0.0004 * sens; player.pitch = clamp(player.pitch - e.movementY * 0.0004 * sens, -1.55, 1.55); } return; }
  if (e.pointerId === joyId) {
    let dx = e.clientX - joyO[0], dy = e.clientY - joyO[1]; const m = Math.hypot(dx, dy), R = 55;
    if (m > R) { dx *= R / m; dy *= R / m; }
    knob.style.transform = `translate(${dx}px,${dy}px)`; input.mx = dx / R; input.mz = -dy / R; return;
  }
  const L = looks.get(e.pointerId); if (!L) return;
  const dx = e.clientX - L.x, dy = e.clientY - L.y; L.x = e.clientX; L.y = e.clientY;
  if (!L.moved && Math.hypot(e.clientX - L.sx, e.clientY - L.sy) > 11) L.moved = true;
  if (L.moved && !L.held) { player.yaw -= dx * 0.0011 * sens; player.pitch = clamp(player.pitch - dy * 0.0011 * sens, -1.55, 1.55); }
});
function endPointer(e) {
  if (e.pointerId === joyId) { joyId = null; joy.style.display = 'none'; input.mx = input.mz = 0; return; }
  const L = looks.get(e.pointerId); if (!L) return; looks.delete(e.pointerId);
  if (state === 'play' && !L.moved && !L.held && performance.now() - L.t < 350) useAt(e.clientX, e.clientY);
  highlight.visible = false;
}
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
let mouseDown = false, mouseBreak = 0;
addEventListener('mouseup', () => mouseDown = false);
function updateHolds() {
  const now = performance.now();
  for (const L of looks.values()) {
    if (L.moved) continue;
    if (now - L.t > 350) {
      L.held = true;
      const h = raycast(camera.position, rayFromScreen(L.x, L.y));
      if (h) { highlight.visible = true; highlight.position.set(h.x + .5, h.y + .5, h.z + .5); }
      if (now > L.next) { L.next = now + 240; breakAt(L.x, L.y); if (navigator.vibrate) navigator.vibrate(12); }
    }
  }
  if (mouseDown && now > mouseBreak) { mouseBreak = now + 240; breakAt(); }
}
function btnHold(el, on, off) { el.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); el.setPointerCapture?.(e.pointerId); on(); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); }
btnHold($('#btnJump'), () => { const now = performance.now(); if (now - lastJumpTap < 300) toggleFly(); lastJumpTap = now; input.jump = true; }, () => input.jump = false);
btnHold($('#btnDown'), () => input.down = true, () => input.down = false);
$('#btnFly').addEventListener('pointerdown', e => { e.stopPropagation(); toggleFly(); });
if (!isTouch) { for (const id of ['#joyHint', '#btnJump', '#btnDown', '#btnFly']) $(id).classList.add('hidden'); }
else $('#cross').classList.add('hidden');

// keyboard
const keys = {};
addEventListener('keydown', e => {
  if (e.repeat) return; keys[e.code] = true;
  if (state === 'play') {
    if (e.code >= 'Digit1' && e.code <= 'Digit9') select(+e.code.slice(5) - 1);
    if (e.code === 'KeyE') setState('inv');
    if (e.code === 'KeyF') toggleFly();
    if (e.code === 'Space') { const now = performance.now(); if (now - lastJumpTap < 300) toggleFly(); lastJumpTap = now; }
    if (e.code === 'Escape' || e.code === 'KeyP') setState('pause');
  } else if (state === 'inv' && (e.code === 'KeyE' || e.code === 'Escape')) setState('play');
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('wheel', e => { if (state === 'play') select((sel + (e.deltaY > 0 ? 1 : 8)) % 9); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && !isTouch) setState('pause'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveGame(true); if (state === 'play') setState('pause'); } });
function keyInput() {
  if (isTouch && !Object.values(keys).some(Boolean)) return;
  if (joyId !== null) return;
  input.mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0); input.mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const n = Math.hypot(input.mx, input.mz); if (n > 1) { input.mx /= n; input.mz /= n; }
  input.jump = !!keys.Space; input.down = !!(keys.ShiftLeft || keys.ShiftRight); input.sprint = !!(keys.ControlLeft || keys.KeyR);
}

// ---------------------------------------------------------------- HUD info (with an honest thermometer)
function pords() {
  if (world.dim === 'moon') return -173;
  for (const e of entities) if (e instanceof BlackHole && e.ctr.distanceTo(player.pos) < 16) return '∞';
  const t = fbm(N.t, player.pos.x * 0.002, player.pos.z * 0.002, 2);
  return Math.round(t * 40 + 20 + (touching(B.LAVA) ? 400 : 0));
}

// ---------------------------------------------------------------- loop
let last = performance.now(), fpsN = 0, fpsT = 0, fps = 0, animT = 0, saveT = 0, infoT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  fpsN++; fpsT += dt; if (fpsT > 1) { fps = fpsN; fpsN = 0; fpsT = 0; }
  if (state === 'play' || state === 'pause' || state === 'inv') {
    if (state === 'play') {
      keyInput(); updateHolds(); updatePlayer(dt);
      for (let i = entities.length - 1; i >= 0; i--) if (!entities[i].update(dt)) entities.splice(i, 1);
    }
    updateChunks(isTouch ? 6 : 10);
    camera.position.set(player.pos.x, player.pos.y + 1.62, player.pos.z);
    if (shake > 0) { camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; shake = Math.max(0, shake - dt * 0.9); }
    camera.rotation.set(player.pitch, player.yaw, 0);
    if (!isTouch && state === 'play') { const h = raycast(camera.position, rayFromScreen()); highlight.visible = !!h; if (h) highlight.position.set(h.x + .5, h.y + .5, h.z + .5); }
    updateSky(state === 'play' ? dt : 0); updateParticles(dt);
    animT += dt; if (animT > 0.16) { animT = 0; for (const t of TILE_LIST) if (t.anim) paintTile(t, now / 1000); tex.needsUpdate = true; }
    saveT += dt; if (saveT > 8) { saveT = 0; if (saveDirty) saveGame(); }
    infoT += dt; if (infoT > 0.25) { infoT = 0; const p = player.pos; $('#info').textContent = `${fps} fps  ${world.dim === 'moon' ? '🌕 Moon' : '🌍 Earth'}\nXYZ ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}\n🌡 ${pords()} Pords`; }
    if (toastT && performance.now() > toastT) { $('#toast').style.opacity = 0; toastT = 0; }
    if (nameT && performance.now() > nameT) { $('#name').style.opacity = 0; nameT = 0; }
  } else {
    // title screen: slow flyover of a demo world
    if (!world.spawn) { setSeed(12345); world.spawn = { x: 0, z: 0 }; player.pos.set(0, 70, 0); }
    player.yaw += dt * 0.05; player.pos.x += Math.sin(now / 9000) * dt * 2; player.pos.z -= dt * 3;
    const sy = surfaceY(Math.floor(player.pos.x), Math.floor(player.pos.z)); player.pos.y += (Math.max(sy + 26, SEA + 26) - player.pos.y) * dt * 0.5;
    updateChunks(6);
    camera.position.set(player.pos.x, player.pos.y, player.pos.z); camera.rotation.set(-0.35, player.yaw, 0);
    updateSky(dt * 4); updateParticles(dt);
  }
  renderer.render(scene, camera);
}
camera.far = world.rd * 16 + 300; camera.updateProjectionMatrix();
drawHotbar();
loadKenney();
requestAnimationFrame(frame);
window.__volxa = { world, player, B, setB, getB, entities, startGame, toast, onPlaced, surfaceY };
