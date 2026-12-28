import * as THREE from '../vendor/three.module.min.js';

export const HAS_DOM = typeof document !== 'undefined';
const FONT = '"Lilita One", "Fredoka", system-ui, sans-serif';

function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

// One stud per tile: subtle highlight/shadow ring so colours multiply gently.
export function studTexture(maxAniso = 4) {
  if (!HAS_DOM) return null;
  const [c, g] = canvas(64, 64);
  g.fillStyle = '#ececec'; g.fillRect(0, 0, 64, 64);
  // panel seam
  g.fillStyle = '#d4d4d4'; g.fillRect(0, 62, 64, 2); g.fillRect(62, 0, 2, 64);
  g.fillStyle = '#f7f7f7'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64);
  // stud shadow
  g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.arc(34, 35, 17, 0, Math.PI * 2); g.fill();
  const grd = g.createLinearGradient(14, 14, 50, 50);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#e2e2e2');
  g.fillStyle = grd; g.beginPath(); g.arc(32, 32, 16, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 13, Math.PI * 0.95, Math.PI * 1.6); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Soft horizontal strata for cliff sides.
export function sideTexture() {
  if (!HAS_DOM) return null;
  const [c, g] = canvas(32, 64);
  g.fillStyle = '#efefef'; g.fillRect(0, 0, 32, 64);
  g.fillStyle = '#dcdcdc'; g.fillRect(0, 31, 32, 2); g.fillRect(0, 63, 32, 1);
  g.fillStyle = '#f8f8f8'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 33, 32, 1);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function blobShadowTexture() {
  if (!HAS_DOM) return null;
  const [c, g] = canvas(64, 64);
  const grd = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Summoning circle: rings, ticks, a six-point star and small glyph dots (white, tinted in use).
export function runeTexture() {
  if (!HAS_DOM) return null;
  const [c, g] = canvas(256, 256);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff';
  const ring = (r, lw, a = 1) => { g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke(); };
  ring(120, 6); ring(104, 3); ring(84, 3, 0.8); ring(40, 4);
  g.globalAlpha = 1; g.lineWidth = 3;
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2, r0 = i % 3 ? 108 : 104, r1 = 117;
    g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1); g.stroke();
  }
  for (const off of [0, Math.PI / 3]) {
    g.beginPath();
    for (let i = 0; i <= 3; i++) { const a = off + i * Math.PI * 2 / 3 - Math.PI / 2; const x = 128 + Math.cos(a) * 84, y = 128 + Math.sin(a) * 84; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 - Math.PI / 2, x = 128 + Math.cos(a) * 94, y = 128 + Math.sin(a) * 94;
    g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.6; g.fillRect(128 + Math.cos(a + 0.26) * 94 - 3, 128 + Math.sin(a + 0.26) * 94 - 3, 6, 6); g.globalAlpha = 1;
  }
  const rg = g.createRadialGradient(128, 128, 0, 128, 128, 40);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(128, 128, 40, 0, Math.PI * 2); g.fill();
  return new THREE.CanvasTexture(c);
}

export function ringTexture() {
  if (!HAS_DOM) return null;
  const [c, g] = canvas(128, 128);
  g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 0.35; g.lineWidth = 22; g.beginPath(); g.arc(64, 64, 46, 0, Math.PI * 2); g.stroke();
  return new THREE.CanvasTexture(c);
}

function outlinedText(g, text, x, y, size, fill, stroke = '#1b1530', lw = 0.22, maxW = 0) {
  g.font = `${size}px ${FONT}`;
  if (maxW) { const w = g.measureText(text).width; if (w > maxW) { size = Math.floor(size * maxW / w); g.font = `${size}px ${FONT}`; } }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = size * lw; g.strokeStyle = stroke;
  g.strokeText(text, x, y);
  g.fillStyle = fill; g.fillText(text, x, y);
}

// Roblox-style floating label: name over rarity (and optional extra line).
const tagCache = new Map();
export function nameTagTexture(name, sub, subColor, extra) {
  if (!HAS_DOM) return null;
  const key = name + '|' + sub + '|' + subColor + '|' + (extra || '');
  if (tagCache.has(key)) return tagCache.get(key);
  const [c, g] = canvas(512, 192);
  outlinedText(g, name, 256, 62, 58, '#ffffff', undefined, undefined, 490);
  outlinedText(g, sub, 256, 122, 44, subColor);
  if (extra) outlinedText(g, extra, 256, 170, 34, '#ffe35a');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  tagCache.set(key, t);
  return t;
}

export function signTexture(lines, bg = '#2b2350', w = 512, h = 256) {
  if (!HAS_DOM) return null;
  const [c, g] = canvas(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 0, w, h * 0.45);
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
  const n = lines.length;
  lines.forEach((ln, i) => {
    const [text, size, col] = ln;
    outlinedText(g, text, w / 2, h * (i + 0.5) / n + (n === 1 ? 0 : (i === 0 ? 6 : -6)), size, col || '#fff', undefined, undefined, w * 0.9);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function updateSign(tex, lines, bg) {
  if (!tex) return;
  const c = tex.image; const g = c.getContext('2d');
  const w = c.width, h = c.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = bg || '#2b2350'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 0, w, h * 0.45);
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
  const n = lines.length;
  lines.forEach((ln, i) => outlinedText(g, ln[0], w / 2, h * (i + 0.5) / n, ln[1], ln[2] || '#fff', undefined, undefined, w * 0.9));
  tex.needsUpdate = true;
}

export function waterTexture() {
  if (!HAS_DOM) return null;
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.4})`;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = `rgba(200,235,255,${0.25 + Math.random() * 0.35})`;
    const x = Math.random() * 128, y = Math.random() * 128;
    g.fillRect(x, y, 6 + Math.random() * 18, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Avatar face atlas: left half eyes open, right half blinking. Transparent background.
let _faceTex = null;
export function faceTexture() {
  if (!HAS_DOM) return null;
  if (_faceTex) return _faceTex;
  const [c, g] = canvas(512, 256);
  const draw = (ox, blink) => {
    g.save(); g.translate(ox, 0);
    // blush
    g.fillStyle = 'rgba(255,120,140,0.45)';
    for (const x of [62, 194]) { g.beginPath(); g.ellipse(x, 168, 26, 13, 0, 0, Math.PI * 2); g.fill(); }
    // brows
    g.strokeStyle = '#2a1a14'; g.lineCap = 'round'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(66, 62); g.quadraticCurveTo(88, 50, 108, 60); g.stroke();
    g.beginPath(); g.moveTo(148, 60); g.quadraticCurveTo(168, 50, 190, 62); g.stroke();
    // eyes
    for (const x of [88, 168]) {
      if (blink) {
        g.lineWidth = 9; g.beginPath(); g.moveTo(x - 18, 112); g.quadraticCurveTo(x, 126, x + 18, 112); g.stroke();
      } else {
        g.fillStyle = '#1c1420'; g.beginPath(); g.ellipse(x, 110, 17, 26, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x - 6, 99, 6.5, 8.5, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x + 6, 122, 3.5, 0, Math.PI * 2); g.fill();
      }
    }
    // smile
    g.strokeStyle = '#2a1a14'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(98, 166); g.quadraticCurveTo(128, 196, 158, 166); g.stroke();
    g.restore();
  };
  draw(0, false); draw(256, true);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(0.5, 1);
  _faceTex = t;
  return t;
}

// Soft round glow (additive sprites: muzzle flash, dart head, auras).
const _cache = {};
export function glowTexture() {
  if (!HAS_DOM) return null;
  if (_cache.glow) return _cache.glow;
  const [c, g] = canvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.18)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (_cache.glow = t);
}
// Four-point sparkle star.
export function starTexture() {
  if (!HAS_DOM) return null;
  if (_cache.star) return _cache.star;
  const [c, g] = canvas(128, 128);
  g.translate(64, 64);
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  for (let i = 0; i < 2; i++) {
    g.beginPath(); g.moveTo(0, -62); g.quadraticCurveTo(6, -6, 62, 0); g.quadraticCurveTo(6, 6, 0, 62); g.quadraticCurveTo(-6, 6, -62, 0); g.quadraticCurveTo(-6, -6, 0, -62); g.fill();
    g.rotate(Math.PI / 4); g.scale(0.55, 0.55);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (_cache.star = t);
}
// Vertical light-beam gradient (bright at the base, fades up).
export function beamTexture() {
  if (!HAS_DOM) return null;
  if (_cache.beam) return _cache.beam;
  const [c, g] = canvas(64, 256);
  const v = g.createLinearGradient(0, 256, 0, 0);
  v.addColorStop(0, 'rgba(255,255,255,0.95)'); v.addColorStop(0.35, 'rgba(255,255,255,0.45)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = 'destination-in';
  const h = g.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = h; g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (_cache.beam = t);
}
// Emote bubbles drawn above pals: 'alert' (!), 'heart', 'zzz', 'coin'.
export function emoteTexture(kind) {
  if (!HAS_DOM) return null;
  const key = 'emote_' + kind;
  if (_cache[key]) return _cache[key];
  const [c, g] = canvas(128, 128);
  const bubble = (fill) => {
    g.fillStyle = 'rgba(0,0,0,0.25)'; rr(g, 14, 16, 100, 86, 26); g.fill();
    g.fillStyle = fill; g.strokeStyle = '#1b1530'; g.lineWidth = 7;
    rr(g, 12, 10, 100, 86, 26); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(52, 94); g.lineTo(64, 118); g.lineTo(76, 94); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = fill; g.fillRect(50, 86, 28, 10);
  };
  if (kind === 'alert') {
    bubble('#ffd84a');
    g.fillStyle = '#1b1530'; rr(g, 54, 22, 20, 44, 8); g.fill(); g.beginPath(); g.arc(64, 80, 9, 0, Math.PI * 2); g.fill();
  } else if (kind === 'heart') {
    g.save(); g.translate(64, 64); g.scale(1.15, 1.15);
    const heart = () => { g.beginPath(); g.moveTo(0, 38); g.bezierCurveTo(-60, 0, -36, -50, 0, -20); g.bezierCurveTo(36, -50, 60, 0, 0, 38); g.closePath(); };
    g.lineWidth = 9; g.strokeStyle = '#1b1530'; heart(); g.stroke();
    g.fillStyle = '#ff5f8f'; heart(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-18, -14, 9, 6, -0.6, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (kind === 'coin') {
    g.lineWidth = 8; g.strokeStyle = '#7a4a00'; g.fillStyle = '#ffcf33';
    g.beginPath(); g.arc(64, 64, 48, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#ffe98a'; g.beginPath(); g.arc(64, 64, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c98a00'; g.font = '900 54px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 64, 67);
  } else {
    bubble('#ffffff');
    g.fillStyle = '#6a5acd'; g.font = '900 46px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Zz', 64, 54);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (_cache[key] = t);
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
