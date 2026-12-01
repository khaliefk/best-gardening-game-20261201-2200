// Tiny WebAudio synth: every sound is generated, no audio files ship with
// the game. Browsers require a user gesture before audio starts, so the
// context is created lazily on the first click or key press.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function setMuted(value) {
  muted = !!value;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gainValue, when, slideTo) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + (when || 0);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainValue || 0.12, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gainValue, filterFreq) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 900;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainValue || 0.1, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t0);
}

export function sfxPlant() {
  tone(320, 0.12, 'triangle', 0.14, 0, 520);
  noiseBurst(0.08, 0.05, 600);
}

export function sfxWater() {
  noiseBurst(0.45, 0.12, 1400);
  tone(700, 0.3, 'sine', 0.04, 0.05, 380);
}

export function sfxHarvest() {
  tone(660, 0.12, 'triangle', 0.13, 0);
  tone(880, 0.16, 'triangle', 0.13, 0.09);
  tone(1320, 0.2, 'sine', 0.09, 0.18);
}

export function sfxCoin() {
  tone(988, 0.09, 'square', 0.06, 0);
  tone(1319, 0.16, 'square', 0.06, 0.07);
}

export function sfxCompost() {
  noiseBurst(0.25, 0.1, 500);
  tone(220, 0.2, 'triangle', 0.1, 0.03, 300);
}

export function sfxDayEnd() {
  tone(523, 0.16, 'sine', 0.1, 0);
  tone(659, 0.16, 'sine', 0.1, 0.13);
  tone(784, 0.28, 'sine', 0.1, 0.26);
}

export function sfxDeny() {
  tone(180, 0.16, 'sawtooth', 0.05, 0, 130);
}

export function sfxWin() {
  [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, i * 0.12));
}

export function sfxLose() {
  [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, i * 0.16));
}
