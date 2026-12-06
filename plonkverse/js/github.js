// GitHub as the "server": every published game is a GitHub Issue in the community repo.
// Anyone can browse/play with no login (public API).
// Publishing works two ways:
//   1. No token: we open GitHub's "New issue" page already filled in. You just press "Create".
//   2. Token in ⚙ Settings: publish/update instantly from inside the app.
const API = 'https://api.github.com';
const TAG = '[Plonk] ';
const CACHE = 'pv_community_cache2';
export const URL_LIMIT = 7600; // GitHub rejects much longer prefilled URLs

function headers(token) {
  const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) h.Authorization = 'Bearer ' + token;
  return h;
}
async function gh(path, { token, method = 'GET', body } = {}) {
  const r = await fetch(API + path, { method, headers: Object.assign(headers(token), body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) {
    let msg = r.status + ' ' + r.statusText;
    try { const j = await r.json(); if (j.message) msg = j.message; } catch { }
    if (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') msg = 'GitHub rate limit hit — try again in a bit (or add a token in ⚙ for a higher limit).';
    if (r.status === 404) msg = 'Repo not found — check the games repo name in ⚙ Settings.';
    if (r.status === 401) msg = 'GitHub token was rejected — check it in ⚙ Settings.';
    throw new Error(msg);
  }
  return r.status === 204 ? null : r.json();
}

// ---------- compact encoding: JSON -> deflate -> base64 ----------
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }

export function cleanGame(game) {
  const g = JSON.parse(JSON.stringify(game));
  delete g.meta; delete g.thumb; delete g.updated;
  // round numbers to keep it small
  for (const p of g.parts) { p.p = p.p.map(v => +(+v).toFixed(2)); p.s = p.s.map(v => +(+v).toFixed(2)); delete p.id; if (!p.ry) delete p.ry; if (p.a && !Object.keys(p.a).length) delete p.a; }
  return g;
}
export async function encodeGame(game) {
  const json = new TextEncoder().encode(JSON.stringify(cleanGame(game)));
  if (typeof CompressionStream === 'undefined') return { fmt: 'json', data: JSON.stringify(cleanGame(game)) };
  return { fmt: 'plonkz', data: b64(await pipe(json, new CompressionStream('deflate-raw'))) };
}
async function decodeBlock(fmt, data) {
  if (fmt === 'json') return JSON.parse(data);
  const bytes = await pipe(unb64(data.replace(/\s+/g, '')), new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function issueBody(game) {
  const { fmt, data } = await encodeGame(game);
  const desc = (game.desc || '').slice(0, 500);
  return `### ${game.name}\n${desc ? '\n' + desc + '\n' : ''}\n🎮 Play it in **Plonkverse** · 👍 this issue to like it · 💬 comment to leave feedback\n\n<details><summary>Game data (don't edit)</summary>\n\n\`\`\`${fmt}\n${data}\n\`\`\`\n</details>`;
}

let uidN = 0;
export async function parseIssue(issue) {
  if (!issue.title.startsWith(TAG) || issue.pull_request) return null;
  const m = /```(json|plonkz)\s*([\s\S]*?)```/.exec(issue.body || '');
  if (!m) return null;
  try {
    const game = await decodeBlock(m[1], m[2]);
    if (!Array.isArray(game.parts)) return null;
    for (const p of game.parts) { p.id ||= 'r' + (uidN++).toString(36); p.a ||= {}; p.ry ||= 0; }
    game.author = issue.user.login;
    game.id = 'gh-' + issue.number;
    game.name = issue.title.slice(TAG.length).trim() || game.name;
    return { number: issue.number, game, likes: (issue.reactions && issue.reactions['+1']) || 0, comments: issue.comments || 0, url: issue.html_url, author: issue.user.login, created: issue.created_at, updated: issue.updated_at };
  } catch { return null; }
}

export async function listGames(repo, token) {
  if (!repo) throw new Error('No games repo set yet — add one in ⚙ Settings.');
  const out = [];
  for (let page = 1; page <= 3; page++) {
    const issues = await gh(`/repos/${repo}/issues?state=open&per_page=100&page=${page}&sort=updated`, { token });
    const parsed = await Promise.all(issues.map(parseIssue));
    out.push(...parsed.filter(Boolean));
    if (issues.length < 100) break;
  }
  try { localStorage.setItem(CACHE, JSON.stringify(out)); } catch { }
  return out;
}
export function cachedGames() { try { return JSON.parse(localStorage.getItem(CACHE) || '[]'); } catch { return []; } }

// No-token publishing: a prefilled "New issue" page on github.com
export async function newIssueLink(repo, game) {
  const title = TAG + game.name;
  const body = await issueBody(game);
  const base = `https://github.com/${repo}/issues/new?title=${encodeURIComponent(title)}`;
  const full = base + '&body=' + encodeURIComponent(body);
  return { full, base, body, fits: full.length <= URL_LIMIT };
}

export async function publishGame(repo, token, game) {
  const body = await issueBody(game);
  if (body.length > 65000) throw new Error('Game is too big to publish (' + game.parts.length + ' parts). Try removing some parts.');
  const title = TAG + game.name;
  const n = game.meta && game.meta.issue;
  if (n) {
    try { const r = await gh(`/repos/${repo}/issues/${n}`, { token, method: 'PATCH', body: { title, body, state: 'open' } }); return { number: r.number, updated: true }; }
    catch (e) { if (!/not found|403|Must have|Resource/i.test(e.message)) throw e; }
  }
  const r = await gh(`/repos/${repo}/issues`, { token, method: 'POST', body: { title, body } });
  return { number: r.number, updated: false };
}

export async function likeGame(repo, token, number) {
  return gh(`/repos/${repo}/issues/${number}/reactions`, { token, method: 'POST', body: { content: '+1' } });
}
