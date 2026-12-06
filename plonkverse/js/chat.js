// Safe Chat — old-school menu chat: pick a phrase from categories, no typing.
export const SAFE_CHAT = {
  '👋 Hello': ['Hi!', 'Hello!', 'Hey there!', "G'day!", 'Howdy!', 'Hiya!', 'Good morning!', 'Good evening!'],
  '🚪 Goodbye': ['Bye!', 'See ya!', 'Gotta go!', 'Good game!', 'Thanks for playing!', 'Brb'],
  '🤝 Friends': ['Wanna be friends?', "You're cool!", 'Follow me!', 'Nice avatar!', 'Wanna team up?', 'Love your hat!'],
  '❓ Questions': ["What's up?", 'Need help?', 'Where do I go?', 'How do I win?', 'Where are the coins?', 'Is this your game?', 'Can you jump that?'],
  '💬 Answers': ['Yes', 'No', 'Maybe', 'OK!', 'Thanks!', 'No thanks', 'Sorry!', "I don't know", 'Sure!'],
  '🎮 Game': ["Let's go!", 'Wait for me!', 'Almost there!', 'I won!', 'Oof!', 'That was hard!', 'This is fun!', 'Over here!', 'Watch out!', 'Nice jump!', 'Again!'],
  '🛠️ Building': ['Check out my build!', 'Cool game!', 'How did you make that?', 'I made this!', 'Try my obby!'],
  '😀 Emotes': ['😀', '😂', '😎', '😢', '😡', '😱', '❤️', '👍', '👋', '🎉'],
  '🌡️ Silly': ['Plonk!', "It's 3 pords outside", 'I am a Plonkling', 'Beep boop', 'Bonk!', 'Where did my legs go?'],
};

export class SafeChat {
  constructor({ menu, button, log, bubble, onSay }) {
    Object.assign(this, { menu, button, log, bubble, onSay });
    this.lines = [];
    button.onclick = e => { e.stopPropagation(); this.toggle(); };
    menu.addEventListener('pointerdown', e => e.stopPropagation());
    this.keyHandler = e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === '/' || e.key === 't' || e.key === 'T') { e.preventDefault(); this.toggle(); }
      else if (e.key === 'Escape') this.close();
    };
    addEventListener('keydown', this.keyHandler);
  }
  dispose() { removeEventListener('keydown', this.keyHandler); this.close(); }
  toggle() { this.menu.classList.contains('hidden') ? this.openRoot() : this.close(); }
  close() { this.menu.classList.add('hidden'); }
  openRoot() {
    this.menu.innerHTML = '<div class="chat-head">Safe Chat</div>' + Object.keys(SAFE_CHAT).map(k => `<button data-cat="${k}">${k} ›</button>`).join('');
    this.menu.classList.remove('hidden');
    this.menu.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => this.openCat(b.dataset.cat));
  }
  openCat(cat) {
    this.menu.innerHTML = `<button class="chat-back">‹ ${cat}</button>` + SAFE_CHAT[cat].map((t, i) => `<button data-i="${i}">${t}</button>`).join('');
    this.menu.querySelector('.chat-back').onclick = () => this.openRoot();
    this.menu.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { this.say(SAFE_CHAT[cat][+b.dataset.i]); this.close(); });
  }
  say(text, who = 'You') {
    this.bubble.textContent = text; this.bubble.classList.remove('hidden');
    clearTimeout(this.bubbleT); this.bubbleT = setTimeout(() => this.bubble.classList.add('hidden'), 5000);
    this.lines.push({ who, text, t: Date.now() }); if (this.lines.length > 6) this.lines.shift();
    this.renderLog();
    if (this.onSay) this.onSay(text);
  }
  renderLog() {
    this.log.innerHTML = '';
    for (const l of this.lines) { const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = l.who + ': '; d.append(b, l.text); this.log.appendChild(d); }
  }
  // keep the bubble over the avatar's head
  place(worldPos, camera, w, h) {
    if (this.bubble.classList.contains('hidden')) return;
    const p = worldPos.clone().project(camera);
    if (p.z > 1) { this.bubble.style.display = 'none'; return; }
    this.bubble.style.display = '';
    this.bubble.style.left = ((p.x + 1) / 2 * w) + 'px';
    this.bubble.style.top = ((1 - p.y) / 2 * h) + 'px';
  }
}
