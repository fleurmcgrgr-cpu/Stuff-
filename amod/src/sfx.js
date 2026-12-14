// Tiny synthesised sound effects (no audio files needed).
let ctx = null, master = null, noiseBuf = null;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ctx = null; }
}

function noise(dur, freq, q, gain, type = 'lowpass', attack = 0.005) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
  return f;
}
function tone(type, f0, f1, dur, gain) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  boom(big = 1) { const f = noise(1.4 * big, 900, 0.7, 1.0); if (f) f.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 1.2); tone('sine', 90, 30, 0.6, 0.8); },
  zap() { tone('sawtooth', 1800, 300, 0.12, 0.15); },
  click() { tone('square', 900, 700, 0.04, 0.08); },
  spawn() { tone('sine', 500, 900, 0.08, 0.15); },
  undo() { tone('sine', 700, 300, 0.12, 0.15); },
  punt() { noise(0.25, 2500, 1, 0.5, 'bandpass'); tone('square', 300, 80, 0.2, 0.2); },
  splash(v = 1) { noise(0.35 + v * 0.2, 1200 + v * 800, 0.8, Math.min(0.5, 0.12 * v), 'bandpass', 0.01); },
  hiss() { noise(0.6, 4000, 0.5, 0.15, 'highpass', 0.05); },
  pop() { tone('sine', 1200, 200, 0.08, 0.3); noise(0.06, 3000, 1, 0.3, 'bandpass'); },
  quack() { tone('square', 620, 380, 0.18, 0.18); setTimeout(() => tone('square', 560, 340, 0.15, 0.15), 170); },
  squelch() { noise(0.3, 600, 4, 0.4, 'bandpass'); },
  fuse() { noise(0.15, 6000, 1, 0.08, 'highpass'); },
};
