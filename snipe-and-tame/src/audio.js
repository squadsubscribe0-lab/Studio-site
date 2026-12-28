// Sound: CC0 sample files in assets/audio (see CREDITS.md), loaded at start. Every sound and the music
// fall back to the WebAudio synth below if a file is missing or still loading, so the game is never silent.
import { S } from './state.js';

let ctx = null, master, sfxBus, musicBus, sampBus, songBus, verb, verbSend, noiseBuf, started = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  master.connect(comp); comp.connect(ctx.destination);
  // reverb: short bright room built from decaying noise
  verb = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  verb.buffer = ir;
  verbSend = ctx.createGain(); verbSend.gain.value = 0.22;
  verbSend.connect(verb); verb.connect(master);
  sfxBus = ctx.createGain(); sfxBus.connect(master); sfxBus.connect(verbSend);
  musicBus = ctx.createGain(); musicBus.connect(master); musicBus.connect(verbSend);
  sampBus = ctx.createGain(); sampBus.connect(master);
  songBus = ctx.createGain(); songBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolumes();
  startMusic();
  loadSamples();
}
export function applyVolumes() {
  if (!ctx) return;
  const s = S.settings;
  master.gain.value = s.master * (muted ? 0 : 1);
  sfxBus.gain.value = s.sfx;
  musicBus.gain.value = s.music * 0.5;
  sampBus.gain.value = s.sfx;
  songBus.gain.value = s.music * 0.6;
}
let muted = false;
export function setMuted(m) { muted = m; applyVolumes(); }
export function suspend(on) { if (!ctx) return; on ? ctx.suspend() : ctx.resume(); }

function tone(freq, dur, { type = 'square', vol = 0.2, attack = 0.005, slide = 0, delay = 0, bus = sfxBus, filter = 0, pan = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); node = f; }
  node.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus); } else g.connect(bus);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { vol = 0.2, freq = 1200, q = 1, type = 'bandpass', delay = 0, slide = 0, bus = sfxBus, attack = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (slide) f.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  const g = ctx.createGain();
  if (attack) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); } else g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
const N = n => 440 * Math.pow(2, (n - 69) / 12);

// ---- instruments ----
function mallet(n, delay = 0, vol = 0.12, bus = sfxBus, dur = 0.45) {
  const f = N(n);
  tone(f, dur, { type: 'sine', vol, delay, bus, attack: 0.002 });
  tone(f * 4, dur * 0.18, { type: 'sine', vol: vol * 0.35, delay, bus, attack: 0.001 });
  tone(f * 2, dur * 0.4, { type: 'triangle', vol: vol * 0.2, delay, bus, attack: 0.002 });
}
function bell(n, delay = 0, vol = 0.12, dur = 0.7, bus = sfxBus) {
  const f = N(n);
  tone(f, dur, { type: 'sine', vol, delay, bus, attack: 0.001 });
  tone(f * 2.76, dur * 0.5, { type: 'sine', vol: vol * 0.45, delay, bus, attack: 0.001 });
  tone(f * 5.4, dur * 0.25, { type: 'sine', vol: vol * 0.25, delay, bus, attack: 0.001 });
}
function pluck(n, delay = 0, vol = 0.08, bus = sfxBus, dur = 0.3, bright = 3200) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.value = N(n);
  f.type = 'lowpass'; f.Q.value = 4; f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(300, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
function kick(delay = 0, vol = 0.45, bus = sfxBus, low = 45) { tone(150, 0.22, { type: 'sine', vol, slide: low / 150, delay, bus, attack: 0.002 }); noise(0.02, { vol: vol * 0.3, freq: 3000, q: 0.7, delay, bus }); }
function snare(delay = 0, vol = 0.18, bus = sfxBus) { noise(0.14, { vol, freq: 1900, q: 0.7, delay, bus }); tone(210, 0.08, { type: 'triangle', vol: vol * 0.7, slide: 0.7, delay, bus }); }
function hat(delay = 0, vol = 0.05, bus = sfxBus, open = false) { noise(open ? 0.14 : 0.035, { vol, freq: 8500, q: 0.6, type: 'highpass', delay, bus }); }
function whooshN(dur = 0.5, vol = 0.2, from = 400, to = 3, delay = 0) { noise(dur, { vol, freq: from, q: 1.6, slide: to, delay, attack: dur * 0.4 }); }

let stepAlt = 0;
const synth = {
  // layered air-rifle: sharp pop, spring twang, low thump, puff of air
  fire() {
    noise(0.05, { vol: 0.42, freq: 5200, q: 0.5, type: 'highpass' });
    noise(0.16, { vol: 0.22, freq: 1600, q: 0.7, slide: 0.3 });
    tone(140, 0.12, { type: 'sine', vol: 0.32, slide: 0.35 });
    tone(980, 0.07, { type: 'triangle', vol: 0.09, slide: 0.45, delay: 0.005 });
  },
  hit(k = 0) {
    tone(260, 0.1, { type: 'sine', vol: 0.3, slide: 0.5 });
    noise(0.06, { vol: 0.18, freq: 900, q: 1.2 });
    bell(79 + Math.round(k * 7), 0.02, 0.07, 0.25);
  },
  headshot(k = 0) { tone(180, 0.1, { type: 'sine', vol: 0.3, slide: 0.5 }); bell(91 + Math.round(k * 5), 0, 0.16, 0.6); bell(98, 0.07, 0.09, 0.5); },
  armored() { tone(1900, 0.18, { type: 'square', vol: 0.05, filter: 5000 }); tone(2870, 0.14, { type: 'sine', vol: 0.08 }); noise(0.06, { vol: 0.24, freq: 4200, q: 6 }); },
  miss() { noise(0.07, { vol: 0.14, freq: 700, q: 1.4 }); tone(160, 0.06, { type: 'sine', vol: 0.12, slide: 0.6 }); },
  capture(r = 0) {
    const base = 72 + r;
    whooshN(0.35, 0.12, 600, 5);
    [0, 4, 7, 12, 16].forEach((s, i) => mallet(base + s, 0.08 + i * 0.06, 0.13));
    bell(base + 24, 0.4, 0.1, 0.9);
  },
  vortex(r = 0) { whooshN(0.9, 0.2, 200, 12); tone(220, 0.9, { type: 'sawtooth', vol: 0.05, slide: 4, filter: 1800, attack: 0.3 }); for (let i = 0; i < 6; i++) bell(84 + r + i * 2, 0.1 + i * 0.09, 0.05, 0.3); },
  rare(r = 0) {
    const b = 67;
    kick(0, 0.4);
    [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]].forEach((ch, i) => ch.forEach(s => pluck(b + s + r, i * 0.14, 0.06, sfxBus, 0.5, 4200)));
    [0, 4, 7, 12].forEach((s, i) => mallet(b + 12 + s + r, i * 0.14, 0.1));
    bell(b + 24 + r, 0.56, 0.2, 1.4); bell(b + 31 + r, 0.62, 0.1, 1.2);
    noise(1.2, { vol: 0.08, freq: 7000, q: 0.4, delay: 0.5, attack: 0.1 });
  },
  coin(i = 0) { bell(88 + (i % 4) * 3, i * 0.045, 0.07, 0.35); },
  collect() { noise(0.05, { vol: 0.2, freq: 6000, q: 0.6 }); for (let i = 0; i < 6; i++) this.coin(i); bell(96, 0.3, 0.12, 0.8); tone(N(60), 0.25, { type: 'triangle', vol: 0.15, delay: 0.28 }); },
  deposit() { kick(0, 0.25); [0, 7, 12, 16].forEach((s, i) => mallet(76 + s, i * 0.07, 0.14)); },
  buy() { noise(0.04, { vol: 0.25, freq: 5000, q: 0.6 }); bell(91, 0.02, 0.12, 0.5); bell(96, 0.09, 0.12, 0.7); tone(N(55), 0.2, { type: 'triangle', vol: 0.15, delay: 0.04 }); },
  deny() { tone(200, 0.14, { type: 'square', vol: 0.09, filter: 900, slide: 0.8 }); tone(150, 0.2, { type: 'square', vol: 0.09, filter: 800, delay: 0.1, slide: 0.8 }); },
  click() { tone(1500, 0.03, { type: 'sine', vol: 0.14 }); tone(700, 0.05, { type: 'triangle', vol: 0.07 }); },
  pop() { tone(420, 0.09, { type: 'sine', vol: 0.18, slide: 2.4 }); noise(0.03, { vol: 0.08, freq: 3000 }); },
  open() { whooshN(0.18, 0.12, 900, 2.5); tone(500, 0.12, { type: 'sine', vol: 0.12, slide: 2 }); },
  close() { whooshN(0.15, 0.1, 2000, 0.4); tone(700, 0.1, { type: 'sine', vol: 0.1, slide: 0.5 }); },
  hover() { tone(1700, 0.02, { type: 'sine', vol: 0.035 }); },
  whoosh() { whooshN(0.6, 0.22, 300, 8); },
  swell() { [48, 55, 60, 64, 67].forEach((n, i) => tone(N(n), 3.2, { type: 'sawtooth', vol: 0.025, attack: 1.4, filter: 1400, delay: i * 0.05, bus: musicBus })); bell(84, 1.6, 0.08, 1.6); },
  alert() { tone(880, 0.06, { type: 'square', vol: 0.05, filter: 3000 }); tone(1320, 0.09, { type: 'square', vol: 0.05, filter: 3000, delay: 0.06 }); },
  stomp(h = 10) { tone(90, 0.35, { type: 'sine', vol: Math.min(0.45, 0.1 + h * 0.012), slide: 0.4 }); noise(0.25, { vol: 0.12, freq: 240, type: 'lowpass' }); },
  step() { stepAlt ^= 1; noise(0.04, { vol: 0.05, freq: stepAlt ? 900 : 700, q: 1.2 }); },
  jump() { whooshN(0.16, 0.08, 500, 3); tone(320, 0.12, { type: 'sine', vol: 0.09, slide: 2 }); },
  land() { tone(110, 0.12, { type: 'sine', vol: 0.18, slide: 0.5 }); noise(0.09, { vol: 0.12, freq: 400 }); },
  reload() { noise(0.04, { vol: 0.2, freq: 2400, q: 5 }); tone(480, 0.05, { type: 'square', vol: 0.05, filter: 2500, delay: 0.02 }); noise(0.05, { vol: 0.25, freq: 1500, q: 5, delay: 0.25 }); tone(900, 0.06, { type: 'square', vol: 0.06, delay: 0.27, filter: 3000 }); },
  empty() { tone(1600, 0.03, { type: 'square', vol: 0.06 }); },
  stormWarn() { for (let i = 0; i < 3; i++) tone(440, 0.3, { type: 'sawtooth', vol: 0.08, slide: 1.6, delay: i * 0.42, filter: 2200 }); },
  storm() { noise(2.4, { vol: 0.3, freq: 300, q: 0.7, slide: 5, type: 'lowpass', attack: 0.5 }); kick(0, 0.5, sfxBus, 30); for (let i = 0; i < 10; i++) tone(200 + Math.random() * 1400, 0.05, { type: 'square', vol: 0.05, delay: Math.random() * 1.6, filter: 3000 }); },
  caught() { tone(600, 0.7, { type: 'sawtooth', vol: 0.12, slide: 0.12, filter: 2500 }); for (let i = 0; i < 7; i++) noise(0.05, { vol: 0.15, freq: 500 + Math.random() * 4000, q: 3, delay: i * 0.06 }); whooshN(0.8, 0.2, 3000, 0.1, 0.3); },
  quest() { kick(0, 0.2); [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => mallet(81 + s, i * 0.065, 0.12)); bell(105, 0.46, 0.08, 0.9); },
  level() { [0, 7, 12, 19].forEach((s, i) => bell(76 + s, i * 0.05, 0.11, 0.6)); },
  gift() { [0, 4, 7, 11, 14].forEach((s, i) => mallet(84 + s, i * 0.08, 0.12)); bell(98, 0.42, 0.12, 1); },
  rebirth() { tone(N(36), 2, { type: 'sawtooth', vol: 0.12, slide: 4, filter: 2200, attack: 0.6 }); whooshN(1.6, 0.2, 150, 20); setTimeout(() => this.rare(5), 600); },
  zone() { kick(0, 0.35); [0, 5, 9, 12].forEach((s, i) => mallet(72 + s, i * 0.1, 0.15)); bell(96, 0.42, 0.12, 1.2); noise(0.8, { vol: 0.1, freq: 5000, q: 0.4, delay: 0.3, attack: 0.1 }); },
  spawnRare() { bell(96, 0, 0.14, 1); bell(100, 0.14, 0.12, 1.2); bell(103, 0.28, 0.1, 1.4); },
  killcam() { whooshN(1.2, 0.2, 140, 14); tone(110, 1.1, { type: 'sine', vol: 0.14, slide: 0.5, attack: 0.05 }); },
  summon(r = 3) { tone(N(48), 1.4, { type: 'triangle', vol: 0.1, slide: 2, attack: 0.2 }); whooshN(1.3, 0.18, 120, 20); for (let i = 0; i < 5; i++) bell(88 + r + i * 3, 0.15 + i * 0.12, 0.08, 1.2); },
  scope() { tone(1800, 0.03, { type: 'sine', vol: 0.05 }); noise(0.05, { vol: 0.05, freq: 3000, q: 2 }); },
};

// ---------- procedural music: bouncy island loop with mallets, plucks, bass and soft drums ----------
let musicTimer = null, nextNote = 0, step = 0, mood = 'base';
const PROG = [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [67, 71, 74, 77]]; // Cmaj7 Am7 Fmaj7 G7
const STORM = [[57, 60, 64, 67], [53, 57, 60, 64], [55, 58, 62, 65], [52, 56, 59, 62]];  // darker loop for the storm
const MEL = [76, 79, 81, 79, 76, 74, 72, 74, 76, 0, 79, 0, 81, 83, 84, 0];
const MEL2 = [72, 0, 76, 79, 0, 76, 74, 0, 72, 74, 76, 0, 79, 81, 79, 0];
export function setMood(m) { if (m === mood) return; mood = m; songMood(); }
function startMusic() {
  if (started) return; started = true;
  nextNote = ctx.currentTime + 0.1;
  musicTimer = setInterval(scheduler, 50);
}
function scheduler() {
  if (!ctx || ctx.state !== 'running') return;
  if (song) { nextNote = ctx.currentTime + 0.1; return; } // a sample track is playing
  const bpm = mood === 'storm' ? 126 : mood === 'wild' ? 112 : 100;
  const spb = 60 / bpm / 2; // eighth notes
  while (nextNote < ctx.currentTime + 0.25) {
    const delay = nextNote - ctx.currentTime;
    const bar = Math.floor(step / 8) % 4, phrase = Math.floor(step / 32) % 2;
    const ch = (mood === 'storm' ? STORM : PROG)[bar];
    const s8 = step % 8;
    const B = musicBus;
    // bass: round pluck
    if (s8 === 0 || s8 === 3 || s8 === 6) pluck(ch[0] - 24 + (s8 === 6 ? 7 : 0), delay, 0.11, B, 0.32, 900);
    // mallet chord stabs on the off-beats
    if (s8 === 2 || s8 === 5) ch.slice(1).forEach(n => mallet(n, delay, 0.03, B, 0.3));
    // melody: mallet in the base, bright pluck in the wild
    const mn = (phrase ? MEL2 : MEL)[(step + (bar % 2) * 3) % 16];
    if (mn && (mood === 'base' ? step % 2 === 0 : true)) {
      if (mood === 'base') mallet(mn, delay, 0.05, B, 0.4);
      else pluck(mn + (mood === 'storm' ? -3 : 0), delay, 0.04, B, 0.22, 3600);
    }
    // arpeggio sparkle on the second phrase
    if (phrase && mood !== 'storm' && s8 % 2 === 1) mallet(ch[(step >> 1) % 4] + 12, delay, 0.02, B, 0.2);
    // drums
    if (s8 === 0 || (s8 === 5 && mood !== 'base')) kick(delay, mood === 'storm' ? 0.32 : 0.22, B);
    if (s8 === 4 && mood !== 'base') snare(delay, mood === 'storm' ? 0.12 : 0.08, B);
    if (s8 === 4 && mood === 'base') noise(0.05, { vol: 0.05, freq: 2500, q: 2, delay, bus: B }); // soft clap
    hat(delay, s8 % 2 === 0 ? 0.03 : 0.015, B, s8 === 7 && mood !== 'base');
    nextNote += spb; step++;
  }
}

// ---------- sample layer ----------
const SFX_FILES = ['dart_fire', 'dart_hit', 'headshot_ding', 'armor_clink', 'miss', 'tame_success', 'capture_vortex', 'rare_fanfare',
  'coin', 'collect_big', 'deposit', 'buy', 'deny', 'ui_click', 'ui_open', 'ui_close', 'whoosh', 'alert', 'stomp', 'jump', 'land',
  'reload', 'storm_siren', 'storm_wind_loop', 'caught', 'quest_done', 'boost', 'gift', 'rebirth', 'zone_unlock', 'spawn_rare', 'scope'];
// loop: seconds after which the next copy starts; xf: crossfade length. base and wild carry a 0.5 s tail
// that repeats their opening, so the join is seamless; the storm track crossfades over its ending.
const SONGS = { base: { loop: 75.1304, xf: 0.06 }, wild: { loop: 72, xf: 0.06 }, storm: { loop: 91.5, xf: 2 } };
const buf = {};
function loadOne(path, key) {
  return fetch(path).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
    .then(a => new Promise((res, rej) => ctx.decodeAudioData(a, res, rej)))
    .then(b => { buf[key] = b; }).catch(() => {});
}
function loadSamples() {
  if (typeof fetch !== 'function') return;
  SFX_FILES.forEach(n => loadOne('assets/audio/sfx/' + n + '.mp3', n));
  // current mood first so music swaps in quickly
  const order = [mood, ...Object.keys(SONGS).filter(m => m !== mood)];
  order.reduce((p, m) => p.then(() => loadOne('assets/audio/music/' + m + '.mp3', 'm_' + m).then(() => { if (m === mood) songMood(); })), Promise.resolve());
}
function play(name, { vol = 0.55, rate = 1, delay = 0 } = {}) {
  const b = buf[name];
  if (!ctx || !b) return false;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g); g.connect(sampBus); s.start(ctx.currentTime + delay);
  return true;
}
const vary = (a = 0.04) => 1 + (Math.random() * 2 - 1) * a;
// which file each game sound uses; returns false to fall back to the synth
const MAP = {
  fire: () => play('dart_fire', { vol: 0.6, rate: vary() }),
  hit: (k = 0) => play('dart_hit', { vol: 0.6, rate: 1 + k * 0.12 }),
  headshot: () => play('headshot_ding', { vol: 0.6 }) && play('dart_hit', { vol: 0.4 }),
  armored: () => play('armor_clink', { vol: 0.55, rate: vary() }),
  miss: () => play('miss', { vol: 0.45, rate: vary(0.08) }),
  capture: () => play('tame_success', { vol: 0.6 }),
  vortex: () => play('capture_vortex', { vol: 0.5 }),
  rare: () => play('rare_fanfare', { vol: 0.6 }),
  coin: (i = 0) => play('coin', { vol: 0.32, rate: 1 + (i % 4) * 0.06, delay: i * 0.045 }),
  collect: () => play('collect_big', { vol: 0.6 }),
  deposit: () => play('deposit', { vol: 0.55 }),
  buy: () => play('buy', { vol: 0.55 }),
  deny: () => play('deny', { vol: 0.5 }),
  click: () => play('ui_click', { vol: 0.45 }),
  open: () => play('ui_open', { vol: 0.45 }),
  close: () => play('ui_close', { vol: 0.45 }),
  whoosh: () => play('whoosh', { vol: 0.45 }),
  alert: () => play('alert', { vol: 0.45 }),
  stomp: (h = 10) => play('stomp', { vol: Math.min(0.8, 0.25 + h * 0.02), rate: Math.max(0.7, 1.1 - h * 0.01) }),
  jump: () => play('jump', { vol: 0.35, rate: vary() }),
  land: () => play('land', { vol: 0.4, rate: vary() }),
  reload: () => play('reload', { vol: 0.5 }),
  stormWarn: () => play('storm_siren', { vol: 0.45 }),
  caught: () => play('caught', { vol: 0.6 }),
  quest: () => play('quest_done', { vol: 0.55 }),
  level: () => play('boost', { vol: 0.55 }),
  gift: () => play('gift', { vol: 0.55 }),
  rebirth: () => play('rebirth', { vol: 0.6 }),
  zone: () => play('zone_unlock', { vol: 0.55 }),
  spawnRare: () => play('spawn_rare', { vol: 0.55 }),
  killcam: () => play('whoosh', { vol: 0.55, rate: 0.55 }) && play('scope', { vol: 0.35, rate: 0.7, delay: 0.05 }),
  summon: () => play('spawn_rare', { vol: 0.6, rate: 0.85 }) && play('capture_vortex', { vol: 0.35, rate: 1.3, delay: 0.15 }),
  scope: () => play('scope', { vol: 0.35 }),
};
export const sfx = {};
for (const k of Object.keys(synth)) sfx[k] = (...a) => { if (!(MAP[k] && MAP[k](...a))) synth[k](...a); };
// synth.collect and synth.rebirth call this.coin / this.rare, so keep `this` pointing at the synth
for (const k of Object.keys(synth)) synth[k] = synth[k].bind(synth);

// ---------- sample music: one looping track per mood, crossfaded on mood change ----------
let song = null, songTimer = null, wind = null;
function songMood() {
  if (!ctx) return;
  const t = ctx.currentTime;
  // storm wind bed
  if (mood === 'storm' && buf.storm_wind_loop && !wind) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf.storm_wind_loop; s.loop = true; s.loopStart = 0.03; s.loopEnd = s.buffer.duration - 0.03;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 1.2);
    s.connect(g); g.connect(sampBus); s.start(t); wind = { s, g };
  } else if (mood !== 'storm' && wind) {
    const w = wind; wind = null;
    w.g.gain.cancelScheduledValues(t); w.g.gain.setValueAtTime(w.g.gain.value, t); w.g.gain.linearRampToValueAtTime(0, t + 1.5); w.s.stop(t + 1.6);
  }
  const b = buf['m_' + mood];
  if (song && song.mood === mood) return;
  if (song) { fadeOut(song.voices, t, 1.2); clearTimeout(songTimer); song = null; }
  if (!b) return; // synth music carries on until the file arrives
  song = { mood, voices: [] };
  startVoice(b, SONGS[mood], t + 0.05, 1.2);
}
function fadeOut(voices, t, len) {
  voices.forEach(v => { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + len); try { v.s.stop(t + len + 0.05); } catch (e) {} });
}
function startVoice(b, cfg, at, fadeIn) {
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = b; s.connect(g); g.connect(songBus);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + fadeIn);
  s.start(at);
  const v = { s, g }, cur = song;
  cur.voices.push(v);
  const next = at + cfg.loop;
  // queue the next copy a little before it is due
  songTimer = setTimeout(() => {
    if (song !== cur) return;
    startVoice(b, cfg, next, cfg.xf);
    fadeOut([v], next, cfg.xf);
    cur.voices = cur.voices.filter(x => x !== v);
  }, Math.max(0, (next - ctx.currentTime - 1.5) * 1000));
}
