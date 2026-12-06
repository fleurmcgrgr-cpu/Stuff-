// GitHub as the "server": every published game is a GitHub Issue in the community repo.
// Anyone can browse/play with no login (public API). Publishing and liking use the player's own token.
const API = 'https://api.github.com';
const TAG = '[Plonk] ';
const CACHE = 'pv_community_cache';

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

export function parseIssue(issue) {
  if (!issue.title.startsWith(TAG) || issue.pull_request) return null;
  const m = /```json\s*([\s\S]*?)```/.exec(issue.body || '');
  if (!m) return null;
  try {
    const game = JSON.parse(m[1]);
    if (!Array.isArray(game.parts)) return null;
    game.author = issue.user.login;
    game.id = 'gh-' + issue.number;
    return { number: issue.number, game, likes: (issue.reactions && issue.reactions['+1']) || 0, url: issue.html_url, author: issue.user.login, avatarUrl: issue.user.avatar_url, updated: issue.updated_at };
  } catch { return null; }
}

export async function listGames(repo, token) {
  if (!repo) throw new Error('No games repo set yet — add one in ⚙ Settings.');
  const out = [];
  for (let page = 1; page <= 3; page++) {
    const issues = await gh(`/repos/${repo}/issues?state=open&per_page=100&page=${page}&sort=updated`, { token });
    for (const i of issues) { const g = parseIssue(i); if (g) out.push(g); }
    if (issues.length < 100) break;
  }
  out.sort((a, b) => b.likes - a.likes || (a.updated < b.updated ? 1 : -1));
  try { localStorage.setItem(CACHE, JSON.stringify(out)); } catch { }
  return out;
}
export function cachedGames() { try { return JSON.parse(localStorage.getItem(CACHE) || '[]'); } catch { return []; } }

export async function whoAmI(token) { return (await gh('/user', { token })).login; }

export async function publishGame(repo, token, game) {
  const clean = Object.assign({}, game); delete clean.meta;
  let json = JSON.stringify(clean);
  if (json.length > 60000) { delete clean.thumb; json = JSON.stringify(clean); }
  if (json.length > 64000) throw new Error('Game is too big to publish (' + clean.parts.length + ' parts). Try removing some parts.');
  const body = `**${game.name}**\n\n${game.desc || ''}\n\n▶ Play it in Plonkverse. 👍 this issue to like the game!\n\n<details><summary>Game data</summary>\n\n\`\`\`json\n${json}\n\`\`\`\n</details>`;
  const title = TAG + game.name;
  const n = game.meta && game.meta.issue;
  if (n) {
    try { const r = await gh(`/repos/${repo}/issues/${n}`, { token, method: 'PATCH', body: { title, body } }); return r.number; }
    catch (e) { if (!/not found|403|Must have/i.test(e.message)) throw e; }
  }
  const r = await gh(`/repos/${repo}/issues`, { token, method: 'POST', body: { title, body } });
  return r.number;
}

export async function likeGame(repo, token, number) {
  return gh(`/repos/${repo}/issues/${number}/reactions`, { token, method: 'POST', body: { content: '+1' } });
}
