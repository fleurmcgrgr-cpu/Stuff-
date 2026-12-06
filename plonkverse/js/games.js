// Built-in featured games, generated in code so they stay tiny.
import { newId } from './engine.js';

function P(t, p, s, c, m = 'plastic', b = 'none', a = {}, ry = 0) { return { id: newId(), t, p, s, ry, c, m, b, a }; }
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function tree(parts, x, z, y = 0, k = 1) {
  parts.push(P('cyl', [x, y + 3 * k, z], [1.2 * k, 6 * k, 1.2 * k], '#8b5a2b', 'wood'));
  parts.push(P('sphere', [x, y + 7.5 * k, z], [6 * k, 5.5 * k, 6 * k], rnd() > .5 ? '#2e9e5b' : '#3fbf6a'));
}
function house(parts, x, z, ry, wall, roof) {
  const r = ry * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  const at = (lx, ly, lz) => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  parts.push(P('box', at(0, 5, 0), [14, 10, 12], wall, 'brick', 'none', {}, ry));
  parts.push(P('wedge', at(0, 12.5, 3), [14.6, 5, 6.3], roof, 'plastic', 'none', {}, ry));
  parts.push(P('wedge', at(0, 12.5, -3), [14.6, 5, 6.3], roof, 'plastic', 'none', {}, ry + 180));
  parts.push(P('box', at(0, 3, 6.05), [3.4, 6, .3], '#5a3825', 'wood', 'ghost', {}, ry));
  for (const wx of [-4.5, 4.5]) parts.push(P('box', at(wx, 6, 6.05), [2.6, 2.6, .3], '#8ad7ff', 'glass', 'none', {}, ry));
}

export function neonObby() {
  seed = 7; const parts = [];
  parts.push(P('box', [0, 0, 0], [16, 1, 16], '#2a2654'));
  parts.push(P('cyl', [0, .6, 3], [5, .2, 5], '#5ce1e6', 'neon', 'spawn'));
  parts.push(P('box', [0, -14, -90], [70, 1, 260], '#ff4d00', 'neon', 'kill'));
  let z = -14, y = 0;
  for (let i = 0; i < 4; i++) { y += 1.6; parts.push(P('box', [(i % 2 ? 3 : -3), y, z], [5, 1, 5], ['#ff5fb6', '#7b4dff', '#3b7df0', '#5ce1e6'][i], 'neon')); z -= 9; }
  parts.push(P('box', [0, y, z - 2], [10, 1, 10], '#2a2654'));
  parts.push(P('cyl', [0, y + .6, z - 2], [4, .2, 4], '#59e08a', 'neon', 'checkpoint'));
  z -= 9;
  parts.push(P('box', [0, y, z - 14], [7, 1, 30], '#2a2654'));
  for (let k = 0; k < 4; k++) parts.push(P('box', [0, y + .8, z - 4 - k * 7], [7, .6, 1.2], '#ff2a2a', 'neon', 'kill'));
  z -= 32;
  parts.push(P('box', [0, y, z - 10], [6, 1, 6], '#f8c537', 'neon', 'move', { axis: 'z', dist: 14, speed: .7 }));
  z -= 24;
  parts.push(P('cyl', [0, y, z - 8], [18, 1, 18], '#2a2654'));
  parts.push(P('box', [0, y + 1.5, z - 8], [17, 1.2, 1.2], '#ff2a2a', 'neon', 'spin', { speed: .8, deadly: true }));
  z -= 22;
  parts.push(P('box', [0, y, z - 4], [10, 1, 10], '#2a2654'));
  parts.push(P('cyl', [0, y + .6, z - 4], [4, .2, 4], '#59e08a', 'neon', 'checkpoint'));
  z -= 14;
  for (let i = 0; i < 3; i++) parts.push(P('box', [(i - 1) * 5, y + 1 + i * 2, z - i * 6], [4, 1, 4], '#7b4dff', 'neon', 'none', {}, i * 25));
  z -= 20;
  parts.push(P('cyl', [0, y + 5, z], [5, 1, 5], '#59e08a', 'neon', 'bounce', { power: 72 }));
  z -= 10; y += 22;
  parts.push(P('box', [0, y, z - 4], [12, 1, 12], '#2a2654'));
  parts.push(P('box', [0, y, z - 22], [2, 1, 24], '#5ce1e6', 'neon'));
  parts.push(P('box', [0, y + 1.2, z - 22], [8, .8, .8], '#ff2a2a', 'neon', 'spin', { speed: 1, deadly: true }));
  parts.push(P('box', [0, y, z - 40], [12, 1, 12], '#2a2654'));
  parts.push(P('cyl', [0, y + .6, z - 40], [6, .2, 6], '#f8c537', 'neon', 'win'));
  parts.push(P('cyl', [0, y + 3, z - 46], [1.5, 6, 1.5], '#f8c537', 'metal'));
  parts.push(P('sphere', [0, y + 7, z - 46], [3, 3, 3], '#f8c537', 'metal', 'spin', { speed: 1 }));
  // a secret coin hidden under the start
  parts.push(P('cyl', [0, -2.4, 0], [2, .4, 2], '#f8c537', 'metal', 'coin'));
  parts.push(P('box', [0, 2.5, -6], [.3, 4, .3], '#5ce1e6', 'neon', 'sign', { text: 'NEON OBBY\nDon\'t touch red!', color: '#5ce1e6' }));
  return { v: 1, id: 'feat-obby', name: 'Neon Obby', desc: 'Jump, dodge and bounce through a glowing obstacle course. Don\'t touch red!', author: 'Plonkverse', sky: '#1a1438', parts, rules: {},
    ui: [{ text: 'Reach the golden pad at the end!', pos: 'top', size: 'm', when: 'start', bg: 'dark', color: '#5ce1e6' }, { text: '🏆 {name} beat the Neon Obby in {time}!', pos: 'center', size: 'l', when: 'win', bg: 'dark', color: '#f8c537' }] };
}

export function coinRush() {
  seed = 42; const parts = [];
  parts.push(P('cyl', [0, -1, 0], [130, 2, 130], '#59b85c', 'grass'));
  parts.push(P('cyl', [0, -2.5, 0], [136, 2, 136], '#e6c98f', 'sand'));
  parts.push(P('box', [0, -4, 0], [600, 1, 600], '#3b7df0', 'glass', 'kill'));
  parts.push(P('cyl', [0, .2, 0], [6, .4, 6], '#f2f2f2', 'plastic', 'spawn'));
  for (let i = 0; i < 18; i++) { const a = rnd() * 6.28, r = 18 + rnd() * 40; tree(parts, Math.cos(a) * r, Math.sin(a) * r, 0, .8 + rnd() * .6); }
  parts.push(P('sphere', [30, 0, -20], [30, 18, 30], '#4ea551'));
  parts.push(P('sphere', [-32, 0, 22], [26, 14, 26], '#4ea551'));
  parts.push(P('box', [-20, 6, -30], [10, 12, 10], '#a3a2a5', 'stone'));
  parts.push(P('wedge', [-20, 6, -16], [10, 12, 18], '#a3a2a5', 'stone'));
  parts.push(P('cyl', [12, .4, 28], [5, .4, 5], '#ff5fb6', 'neon', 'bounce', { power: 75 }));
  parts.push(P('box', [12, 20, 38], [8, 1, 8], '#7b4dff'));
  parts.push(P('box', [0, .15, -45], [6, .3, 20], '#5ce1e6', 'neon', 'speed'));
  parts.push(P('box', [40, 3, 30], [8, 1, 8], '#f8c537', 'plastic', 'move', { axis: 'y', dist: 12, speed: .6 }));
  const spots = [[0, 2, -12], [8, 2, -8], [-10, 2, 6], [20, 2, 10], [-25, 2, -8], [30, 11, -20], [-32, 9, 22], [-20, 14, -30], [12, 23, 38],
    [0, 2, -40], [0, 2, -50], [45, 2, -10], [-45, 2, -30], [50, 2, 35], [-50, 2, 40], [40, 18, 30], [0, 2, 55], [25, 2, -50], [-15, 2, 45], [-55, 2, 0]];
  for (const s of spots) parts.push(P('cyl', s, [2.2, .4, 2.2], '#f8c537', 'metal', 'coin'));
  return { v: 1, id: 'feat-coins', name: 'Coin Rush', desc: 'Grab all 20 coins on the island as fast as you can.', author: 'Plonkverse', sky: '#8fd3ff', parts, rules: { winOnAllCoins: true },
    ui: [{ text: 'Find all {total} coins! 🪙', pos: 'top', size: 'l', when: 'start', bg: 'dark', color: '#f8c537' }, { text: 'All coins in {time}! 🎉', pos: 'center', size: 'l', when: 'win', bg: 'dark', color: '#ffffff' }] };
}

export function skyTower() {
  seed = 9; const parts = [];
  parts.push(P('cyl', [0, -1, 0], [80, 2, 80], '#a3a2a5', 'concrete'));
  parts.push(P('cyl', [0, 70, 0], [10, 144, 10], '#f2f2f2', 'metal'));
  parts.push(P('cyl', [0, .2, 20], [5, .4, 5], '#3b7df0', 'neon', 'spawn'));
  const colors = ['#e8433a', '#ff7a3d', '#f8c537', '#59e08a', '#5ce1e6', '#3b7df0', '#7b4dff', '#ff5fb6'];
  let y = 1;
  for (let i = 0; i < 60; i++) {
    const a = i * .42, r = 12;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    y += 2.3;
    let b = 'none', at = {};
    if (i % 15 === 14) b = 'checkpoint';
    else if (i % 11 === 7) { b = 'move'; at = { axis: 'y', dist: 3, speed: 1 }; }
    else if (i === 30) { b = 'bounce'; at = { power: 55 }; }
    parts.push(P(i % 4 === 3 ? 'cyl' : 'box', [x, y, z], [5, 1, 5], colors[i % 8], b === 'checkpoint' ? 'neon' : 'studs', b, at, a * 57.3));
  }
  parts.push(P('cyl', [0, y + 3, 0], [16, 1, 16], '#f8c537', 'metal'));
  parts.push(P('cyl', [0, y + 3.6, 0], [6, .2, 6], '#f8c537', 'neon', 'win'));
  return { v: 1, id: 'feat-tower', name: 'Sky Tower', desc: 'Climb the spiral to the very top. Falling is the only punishment… and it\'s a long way down.', author: 'Plonkverse', sky: '#ffb38a', parts, rules: {} };
}

export function sunsetPlaza() {
  seed = 3; const parts = [];
  parts.push(P('box', [0, -1, 0], [220, 2, 220], '#6ab04c', 'grass'));
  parts.push(P('box', [0, .05, 0], [16, .1, 220], '#6b6b75', 'concrete'));
  parts.push(P('box', [0, .05, 0], [220, .1, 16], '#6b6b75', 'concrete'));
  parts.push(P('cyl', [0, .2, 0], [30, .4, 30], '#e8d6b0', 'tiles'));
  parts.push(P('box', [0, 9, 0], [.3, .3, .3], '#ffffff', 'neon', 'sign', { text: 'Welcome to Sunset Plaza!', color: '#ffd36b' }));
  parts.push(P('box', [38.2, 7.5, 30], [1.6, 15, 1.6], '#a3a2a5', 'truss', 'climb'));
  parts.push(P('box', [38.2, 16.5, 30], [.2, .2, .2], '#ffffff', 'neon', 'sign', { text: 'Climb me!', color: '#ffffff' }));
  parts.push(P('cyl', [-60, .35, 36], [6, .1, 6], '#bfe9ff', 'neon', 'message', { text: '⚠ Careful — the pond is slippery!' }));
  parts.push(P('box', [0, .4, 10], [4, .2, 4], '#f2f2f2', 'plastic', 'spawn'));
  // fountain
  parts.push(P('cyl', [0, 1, 0], [12, 2, 12], '#a3a2a5'));
  parts.push(P('cyl', [0, 1.8, 0], [10.5, .6, 10.5], '#5ce1e6', 'glass', 'ghost'));
  parts.push(P('cyl', [0, 4, 0], [1.5, 6, 1.5], '#a3a2a5'));
  parts.push(P('sphere', [0, 7.4, 0], [3, 2, 3], '#5ce1e6', 'glass'));
  // houses
  const cols = [['#f2e3c6', '#e8433a'], ['#c6e2f2', '#3b7df0'], ['#f2c6dc', '#7b4dff'], ['#e5f2c6', '#2e9e5b']];
  [[-30, -30, 0], [30, -30, 0], [-30, 30, 180], [30, 30, 180], [-60, -30, 0], [60, 30, 180]].forEach(([x, z, r], i) => house(parts, x, z, r, cols[i % 4][0], cols[i % 4][1]));
  for (let i = 0; i < 14; i++) tree(parts, (rnd() - .5) * 190, (rnd() > .5 ? 1 : -1) * (70 + rnd() * 30), 0, .9 + rnd() * .5);
  // playground
  parts.push(P('cyl', [55, .5, -55], [16, 1, 16], '#ff7a3d', 'plastic', 'spin', { speed: .5 }));
  parts.push(P('cyl', [75, .3, -50], [7, .4, 7], '#ff5fb6', 'neon', 'bounce', { power: 60 }));
  parts.push(P('cyl', [75, .3, -65], [7, .4, 7], '#5ce1e6', 'neon', 'bounce', { power: 90 }));
  parts.push(P('wedge', [45, 4, -78], [6, 8, 14], '#f8c537'));
  parts.push(P('box', [45, 7.5, -88], [6, 1, 6], '#f8c537'));
  // frozen pond
  parts.push(P('cyl', [-60, .1, 60], [40, .4, 40], '#bfe9ff', 'ice'));
  parts.push(P('box', [-60, .2, -60], [20, .2, 20], '#3a2a2a', 'lava', 'kill'));
  parts.push(P('box', [-60, 6, -48], [.2, .2, .2], '#ffffff', 'neon', 'sign', { text: 'Do NOT touch the lava', color: '#ff7a3d' }));
  // speed loop road
  parts.push(P('box', [-40, .15, -60], [8, .2, 40], '#5ce1e6', 'neon', 'speed'));
  // benches
  for (const [x, z] of [[18, 18], [-18, 18], [18, -18], [-18, -18]]) {
    parts.push(P('box', [x, 1.2, z], [6, .4, 2], '#8b5a2b', 'wood'));
    parts.push(P('box', [x, .5, z], [5, 1, 1], '#4b4b55', 'metal'));
  }
  // easter egg: something shiny on a rooftop
  parts.push(P('sphere', [30, 16.4, 30], [1.6, 1.6, 1.6], '#ffcc33', 'neon', 'coin', { unlock: 'plonksun' }));
  return { v: 1, id: 'feat-plaza', name: 'Sunset Plaza', desc: 'Hang out, bounce, skate on the pond and explore the rooftops. Something glows up high…', author: 'Plonkverse', sky: '#ffa37a', parts, rules: { hangout: true } };
}

export function level0() {
  seed = 1337; const parts = [];
  const N = 14, C = 10;
  parts.push(P('box', [0, -.5, 0], [N * C + 4, 1, N * C + 4], '#c9b458'));
  parts.push(P('box', [0, 9.5, 0], [N * C + 4, 1, N * C + 4], '#e8e0a8', 'plastic', 'ghost'));
  for (let i = 0; i < 40; i++) parts.push(P('box', [(rnd() - .5) * N * C, 8.9, (rnd() - .5) * N * C], [3, .2, 1.5], '#fffbe0', 'neon', 'ghost'));
  const half = N * C / 2;
  for (let i = -1; i < N; i++) for (let j = -1; j < N; j++) {
    const x = -half + (i + 1) * C, z = -half + (j + 1) * C;
    if (i === -1 || rnd() < .55) parts.push(P('box', [x, 4.5, z - C / 2], [1, 9, C], '#d8c76a'));
    if (j === -1 || rnd() < .55) parts.push(P('box', [x - C / 2, 4.5, z], [C, 9, 1], '#d8c76a'));
  }
  parts.push(P('box', [-half + 5, .1, -half + 5], [4, .2, 4], '#c9b458', 'plastic', 'spawn'));
  parts.push(P('box', [half - 5, .2, half - 5], [5, .4, 5], '#ffffff', 'neon', 'win'));
  return { v: 1, id: 'secret-level0', name: 'Level 0', desc: 'You noclipped out of reality. Find the exit.', author: '???', sky: '#5a5228', parts, rules: { fogNear: 10, fogFar: 70 } };
}

export const FEATURED = [neonObby, coinRush, skyTower, sunsetPlaza];

export function blankGame(author) {
  const parts = [
    P('box', [0, -1, 0], [200, 2, 200], '#59b85c'),
    P('box', [0, .2, 0], [6, .4, 6], '#a3a2a5', 'plastic', 'spawn'),
  ];
  return { v: 1, id: 'g' + Date.now().toString(36), name: 'My Awesome Game', desc: '', author: author || 'Plonkling', sky: '#8fd3ff', parts, rules: {} };
}
