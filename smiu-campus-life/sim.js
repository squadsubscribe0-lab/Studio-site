// People: skeleton animation, navigation, schedules, needs, friendships, gossip and conversation.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { W, floorAt, resolve } from './world.js';

export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
const lerpA = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
export const S = { npcs: [], hour: 8.2, day: 1, events: [], log: [], rain: 0, news: [], player: null, onSay: () => { }, onFeed: () => { } };

// ================= bodies =================
const SKIN = [0xe0b088, 0xd29d74, 0xc48a62, 0xb27850, 0x9c6742, 0x855536];
export function palette(o = {}) {
  const d = new Uint8Array(64); const h = [o.skin ?? pick(SKIN), o.hair ?? pick([0x17110e, 0x1e1613, 0x2a1c14, 0x120e0d]), o.top ?? 0x3f6fa8, o.bottom ?? 0x2a3444, o.shoes ?? 0x2a2522, o.accent ?? 0x8c1f28, 0xf4f1ea, 0x14110f, 0, o.trim ?? 0xe8dcc0, o.bag ?? 0x35403a, o.iris ?? pick([0x3a2412, 0x2a1a0e, 0x4a3018])];
  const sk = new THREE.Color(h[0]), lp = sk.clone().lerp(new THREE.Color(0x9a3a3a), .42); h[8] = lp.getHex();
  h.forEach((c, i) => { d[i * 4] = c >> 16; d[i * 4 + 1] = c >> 8 & 255; d[i * 4 + 2] = c & 255; d[i * 4 + 3] = 255; }); const t = new THREE.DataTexture(d, 16, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
export class Body {
  constructor(model, pal, scale = 1) {
    const src = W.people.scene.children.find(c => c.name === model + '_rig'); this.root = SkeletonUtils.clone(src); this.root.position.set(0, 0, 0); this.g = new THREE.Group(); this.g.add(this.root); this.g.scale.setScalar(scale); this.b = {}; const mt = new THREE.MeshStandardMaterial({ map: palette(pal), roughness: .78, side: THREE.DoubleSide });
    this.root.traverse(o => { if (o.isBone) this.b[o.name.replace(/_\d+$/, '')] = o; if (o.isSkinnedMesh) { o.material = mt; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.name.endsWith('_lo')) { this.lo = o; o.visible = false; } else this.hi = o; } });
    this.hip0 = this.b.hips.position.y; this.ph = rnd(6); this.k = {}; this.blend = {}; this.gest = rnd(9); W.scene.add(this.g);
  }
  set(bone, x, y = 0, z = 0) { const q = this.blend[bone] ||= [0, 0, 0]; q[0] += (x - q[0]) * this.a; q[1] += (y - q[1]) * this.a; q[2] += (z - q[2]) * this.a; const b = this.b[bone]; b.rotation.set(q[0], q[1], q[2]); }
  animate(dt, st, speed = 0, o = {}) {
    this.a = Math.min(1, dt * 9); this.ph += dt * (speed > .05 ? 2.2 + speed * 2.55 : 1.4); this.gest += dt; const s = Math.sin(this.ph), c = Math.cos(this.ph), br = Math.sin(this.gest * 1.5) * .012; let hy = 0, hz = 0; const f = this.fem ? .85 : 1;
    if (st === 'walk') { const r = Math.min(1, Math.max(0, (speed - 1.9) / 2.6)), A = (.40 + .34 * r) * Math.min(1, speed / 1.2); for (const [n, q] of [['L', s], ['R', -s]]) { const co = n === 'L' ? c : -c; this.set('thigh' + n, -q * A - .08 * r - .03); this.set('shin' + n, Math.max(.06, (co > 0 ? co : co * .15) * (.72 + .75 * r) * Math.min(1, speed)) + .04); this.set('foot' + n, q * .22); this.set('arm' + n, q * (.38 + .5 * r) * f, 0, (n === 'L' ? 1 : -1) * (.055 + .06 * r)); this.set('fore' + n, -.16 - r * 1.25 - Math.max(0, -q) * .22); this.set('hand' + n, 0); } this.set('spine', .03 + r * .13, s * .05); this.set('chest', .01, -s * .09); this.set('hips', 0, s * .05, c * .018); this.set('head', -.03 - r * .1, 0); hy = -Math.abs(c) * .022 - .008 + Math.abs(s) * .012; }
    else if (st === 'sit' || st === 'type' || st === 'study' || st === 'eat') { hy = (o.low ? -.47 : -.43); for (const n of ['L', 'R']) { const q = n === 'L' ? 1 : -1; this.set('thigh' + n, -1.52, q * .07); this.set('shin' + n, 1.48 + q * .06); this.set('foot' + n, 0); if (st === 'type') { this.set('arm' + n, -.62, 0, q * .06); this.set('fore' + n, -1.02 + Math.sin(this.gest * 11 + q) * .03, -q * .25); this.set('hand' + n, .1 + Math.sin(this.gest * 14 + q * 2) * .08); } else if (st === 'eat') { const e = n === 'R' ? Math.max(0, Math.sin(this.gest * .55)) ** 3 : 0; this.set('arm' + n, -.55 - e * .35, 0, q * .05); this.set('fore' + n, -1.0 - e * 1.05, -q * (.2 + e * .35)); this.set('hand' + n, 0); } else if (st === 'study') { this.set('arm' + n, -.6, 0, q * .05); this.set('fore' + n, -.95 + (n === 'R' ? Math.sin(this.gest * 5) * .04 : 0), -q * .45); this.set('hand' + n, 0); } else { this.set('arm' + n, -.38, 0, q * .06); this.set('fore' + n, -.72, -q * .25); this.set('hand' + n, .1); } } this.set('spine', .05 + br); this.set('chest', st === 'sit' ? .02 : .12, Math.sin(this.gest * .3) * .05); this.set('hips', 0); this.set('head', st === 'type' ? .06 : st === 'study' ? .32 : .02 + Math.sin(this.gest * .5) * .05, Math.sin(this.gest * .37) * .22 + (o.look || 0)); hz = -.05; }
    else { // standing: idle, talk, teach, phone, bat, listen, wave
      const w = Math.sin(this.gest * .6) * .03; for (const n of ['L', 'R']) { const q = n === 'L' ? 1 : -1; this.set('thigh' + n, 0, 0, q * .035 + w * .6); this.set('shin' + n, .03); this.set('foot' + n, 0); this.set('arm' + n, .04, 0, q * .07 + br); this.set('fore' + n, -.14); this.set('hand' + n, 0); } this.set('hips', 0, 0, -w); this.set('spine', .01 + br, 0, w); this.set('chest', 0, 0, w * .4); this.set('head', .02 + Math.sin(this.gest * .43) * .04, Math.sin(this.gest * .31) * .18 * (st === 'talk' ? .3 : 1) + (o.look || 0));
      if (st === 'talk' || st === 'teach') { const t = this.gest * 1.9, a = Math.sin(t) * .5 + .5, b = Math.sin(t * .73 + 2) * .5 + .5; this.set('armR', -.42 - a * .42, 0, -.12 - b * .16); this.set('foreR', -1.05 - b * .42, .25 - a * .3); this.set('handR', -.2 + a * .4); if (st === 'teach') { this.set('armR', -1.1 - a * .5, 0, -.35 * b); this.set('foreR', -.45 - b * .5); } this.set('armL', -.25 - b * .3, 0, .1); this.set('foreL', -.85 - a * .35, -.2); this.set('head', .02 + Math.sin(t * 1.4) * .07, Math.sin(t * .4) * .1); }
      if (st === 'tt') { const h = o.swing || 0; hy = -.07; this.set('spine', .24); for (const n of ['L', 'R']) { this.set('thigh' + n, -.3, 0, (n === 'L' ? 1 : -1) * .14); this.set('shin' + n, .42); } this.set('armR', -.55 - h * .75, 0, -.35 + h * .55); this.set('foreR', -1.15 - h * .35, .2); this.set('armL', -.4, 0, .22); this.set('foreL', -1.0); this.set('chest', 0, -.28 + h * .6); this.set('head', -.12); }
      if (st === 'lift') { const e = o.lift || 0; for (const n of ['L', 'R']) { const q = n === 'L' ? 1 : -1; this.set('arm' + n, -.75 - e * .82, 0, q * (.55 - e * .4)); this.set('fore' + n, -1.75 + e * 1.65); this.set('thigh' + n, -.35, 0, q * .22); this.set('shin' + n, 1.35); } this.set('head', .05); }
      if (st === 'phone') { this.set('armR', -.5, 0, -.02); this.set('foreR', -1.35, .35); this.set('head', .42); }
      if (st === 'wave') { this.set('armR', 0, 0, -2.5); this.set('foreR', 0, 0, -.35 + Math.sin(this.gest * 9) * .35); }
      if (st === 'read') { for (const n of ['L', 'R']) { const q = n === 'L' ? 1 : -1; this.set('arm' + n, -.6, 0, 0); this.set('fore' + n, -1.1, -q * .35); } this.set('head', .3); }
      if (st === 'bat') { const h = o.swing || 0; hy = -.09; this.set('spine', .32); this.set('thighL', -.28, .3); this.set('shinL', .4); this.set('thighR', -.2, -.3); this.set('shinR', .4); this.set('armR', -.75 - h * 1.0, 0, .35 - h * .9); this.set('armL', -.75 - h * 1.2, 0, .45 - h * .9); this.set('foreR', -.5 + h * .3); this.set('foreL', -.55 + h * .3); this.set('head', -.1, .5); this.set('chest', 0, .5 - h * 1.3); }
    }
    const H = this.b.hips; H.position.y += (this.hip0 + hy - H.position.y) * this.a; H.position.z += (hz - H.position.z) * this.a;
  }
  lod(d) { const lo = d > 17; if (this.lo && this.lo.visible !== lo) { this.lo.visible = lo; this.hi.visible = !lo; } const m = lo ? this.lo : this.hi; m.castShadow = d < 40; }
}

// ================= navigation: half metre grid with A* =================
const CS = .5, X0 = -39, Z0 = -38, NX = 524, NZ = 362, N = NX * NZ; let cost, comp; const mkBuf = () => ({ gS: new Float32Array(N), from: new Int32Array(N), stamp: new Int32Array(N), hp: new Int32Array(N * 2), hk: new Float32Array(N * 2) }), B0 = mkBuf(), B1 = mkBuf(); let run = 0;
const ci = (x, z) => Math.floor((x - X0) / CS) + Math.floor((z - Z0) / CS) * NX, cx = i => X0 + (i % NX + .5) * CS, cz = i => Z0 + (Math.floor(i / NX) + .5) * CS;
export function buildNav() {
  cost = new Uint8Array(N).fill(1); const R = .27;
  for (const c of W.cols) { if (c[5] > 1.75 || c[6] < .8) continue; const e = Math.abs(c[2] * c.c) + Math.abs(c[3] * c.s) + R, f = Math.abs(c[2] * c.s) + Math.abs(c[3] * c.c) + R; for (let j = Math.max(0, Math.floor((c[1] - f - Z0) / CS)); j <= Math.min(NZ - 1, (c[1] + f - Z0) / CS); j++) for (let i = Math.max(0, Math.floor((c[0] - e - X0) / CS)); i <= Math.min(NX - 1, (c[0] + e - X0) / CS); i++) { const dx = X0 + (i + .5) * CS - c[0], dz = Z0 + (j + .5) * CS - c[1]; if (Math.abs(dx * c.c - dz * c.s) < c[2] + R && Math.abs(dx * c.s + dz * c.c) < c[3] + R) cost[i + j * NX] = 0; } }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + (i + .5) * CS, z = Z0 + (j + .5) * CS; if (x > 11 && x < 20.4 && z > -17 && z < -12) cost[i + j * NX] = 0; if (i < 2 || j < 2 || i > NX - 3 || j > NZ - 3) cost[i + j * NX] = 0; }
  for (const f of W.floors) if (f[5] !== f[6] && Math.min(f[5], f[6]) < 1.4) { const ex = Math.abs(f[2] * f.c) + Math.abs(f[3] * f.s), ez = Math.abs(f[2] * f.s) + Math.abs(f[3] * f.c); for (let j = Math.floor((f[1] - ez - Z0) / CS); j <= (f[1] + ez - Z0) / CS; j++) for (let i = Math.floor((f[0] - ex - X0) / CS); i <= (f[0] + ex - X0) / CS; i++) { const dx = X0 + (i + .5) * CS - f[0], dz = Z0 + (j + .5) * CS - f[1]; if (Math.abs(dx * f.c - dz * f.s) < f[2] && Math.abs(dx * f.s + dz * f.c) < f[3]) cost[i + j * NX] = 0; } }
  const c2 = cost.slice(); for (let i = NX + 1; i < N - NX - 1; i++) if (c2[i]) { let w = 0; for (const d of [1, -1, NX, -NX, NX + 1, NX - 1, -NX + 1, -NX - 1]) if (!c2[i + d]) w++; if (w) cost[i] = 4; }
  comp = new Uint8Array(N); const g = W.pois.gate, q = [ci(g[0], g[2])]; comp[q[0]] = 1; while (q.length) { const i = q.pop(); for (const d of [1, -1, NX, -NX]) { const k = i + d; if (cost[k] && !comp[k]) { comp[k] = 1; q.push(k); } } }
  let n = 0; for (const v of comp) n += v; return n;
}
function snap(x, z) { let i = ci(x, z); if (comp[i]) return i; const a = Math.floor((x - X0) / CS), b = Math.floor((z - Z0) / CS); let best = -1, bd = 1e9; for (let r = 1; r < 16 && best < 0; r++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { if (Math.max(Math.abs(j), Math.abs(k)) !== r) continue; const q = a + k + (b + j) * NX; if (q > 0 && q < N && comp[q]) { const d = j * j + k * k; if (d < bd) { bd = d; best = q; } } } return best; }
// people plan with the generator, a few milliseconds per frame, so a long search never holds up the picture
export function findPath(...a) { return finish(pathGen(B0, ...a)); }
const finish = g => { for (; ;) { const r = g.next(); if (r.done) return r.value; } };
function* pathGen({ gS, from, stamp, hp, hk }, x0, z0, x1, z1) {
  const s = snap(x0, z0), t = snap(x1, z1); if (s < 0 || t < 0) return null; const R = ++run; let n = 0; const tx = t % NX, tz = Math.floor(t / NX), H = i => { const a = Math.abs(i % NX - tx), b = Math.abs(Math.floor(i / NX) - tz); return (Math.max(a, b) + .414 * Math.min(a, b)) * 1.15; };
  const push = (i, k) => { let c = n++; while (c) { const p = (c - 1) >> 1; if (hk[p] <= k) break; hp[c] = hp[p]; hk[c] = hk[p]; c = p; } hp[c] = i; hk[c] = k; }; const pop = () => { const r = hp[0], li = hp[--n], lk = hk[n]; let c = 0; for (; ;) { let k = 2 * c + 1; if (k >= n) break; if (k + 1 < n && hk[k + 1] < hk[k]) k++; if (hk[k] >= lk) break; hp[c] = hp[k]; hk[c] = hk[k]; c = k; } hp[c] = li; hk[c] = lk; return r; };
  gS[s] = 0; stamp[s] = R; from[s] = -1; push(s, H(s)); let ok = false, it = 0; const D = [[1, 1], [-1, 1], [NX, 1], [-NX, 1], [NX + 1, 1.414], [NX - 1, 1.414], [-NX + 1, 1.414], [-NX - 1, 1.414]];
  while (n && it++ < 190000) { if ((it & 1023) === 0) yield; const i = pop(); if (i === t) { ok = true; break; } const g = gS[i]; for (const [d, w] of D) { const k = i + d; if (!cost[k]) continue; if (w > 1 && !(cost[i + Math.sign(d) * NX] && cost[i + (d - Math.sign(d) * NX)])) continue; const v = g + w * (cost[k] > 1 ? 1.9 : 1); if (stamp[k] !== R || v < gS[k] - 1e-4) { stamp[k] = R; gS[k] = v; from[k] = i; if (n < N * 2 - 4) push(k, v + H(k)); } } }
  if (!ok) return null; const p = []; for (let i = t; i >= 0; i = from[i]) p.push(i); p.reverse(); const o = []; let a = 0; while (a < p.length - 1) { let b = Math.min(p.length - 1, a + 40); while (b > a + 1 && !los(p[a], p[b])) b = a + Math.floor((b - a) / 1.5); b = Math.max(b, a + 1); o.push([cx(p[b]), cz(p[b])]); a = b; } return o;
}
function los(a, b) { const x0 = cx(a), z0 = cz(a), x1 = cx(b), z1 = cz(b), n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .25); const base = cost[a]; for (let i = 1; i < n; i++) { const c = cost[ci(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)]; if (!c || (c > 1 && base === 1)) return false; } return true; }

// ---------- upper storeys: up the stairs, along the corridor, then a small grid inside the room ----------
export function zoneAt(x, z, y) { for (const u of Object.values(W.ups)) for (const q of u.zones) { const dx = x - q[0], dz = z - q[1], c = Math.cos(q[4]), s = Math.sin(q[4]); if (Math.abs(q[5] - y) < .8 && Math.abs(dx * c - dz * s) < q[2] + .3 && Math.abs(dx * s + dz * c) < q[3] + .3) return { u, q, L: u.lv.findIndex(v => Math.abs(v - q[5]) < .4) }; } return null; }
const RC = .3;
function roomPath(q, a, b) { // breadth first search between two points of one upstairs room
  const c = Math.cos(q[4]), s = Math.sin(q[4]), nx = Math.ceil(q[2] * 2 / RC), nz = Math.ceil(q[3] * 2 / RC), L = (x, z) => { const dx = x - q[0], dz = z - q[1]; return [dx * c - dz * s, dx * s + dz * c]; }, Wd = (u, v) => [q[0] + u * c + v * s, q[1] - u * s + v * c], at = i => Wd(-q[2] + (i % nx + .5) * RC, -q[3] + (Math.floor(i / nx) + .5) * RC);
  if (!q.g) { q.g = new Uint8Array(nx * nz).fill(1); const m = Math.hypot(q[2], q[3]) + 1; for (const o of W.cols) { if (o[5] > q[5] + 1.6 || o[6] < q[5] + .35 || Math.abs(o[0] - q[0]) > m + o[2] + o[3] || Math.abs(o[1] - q[1]) > m + o[2] + o[3]) continue; for (let i = 0; i < nx * nz; i++) if (q.g[i]) { const p = at(i), dx = p[0] - o[0], dz = p[1] - o[1]; if (Math.abs(dx * o.c - dz * o.s) < o[2] + .2 && Math.abs(dx * o.s + dz * o.c) < o[3] + .2) q.g[i] = 0; } } }
  const near = p => { const l = L(...p); let bi = -1, bd = 9; for (let i = 0; i < nx * nz; i++) if (q.g[i]) { const u = -q[2] + (i % nx + .5) * RC - l[0], v = -q[3] + (Math.floor(i / nx) + .5) * RC - l[1], d = u * u + v * v; if (d < bd) { bd = d; bi = i; } } return bi; };
  const S0 = near(a), T = near(b); if (S0 < 0 || T < 0) return [b]; const from = new Int32Array(nx * nz).fill(-2), Q = [S0]; from[S0] = -1; for (let h = 0; h < Q.length && from[T] === -2; h++) { const i = Q[h], x = i % nx, z = Math.floor(i / nx); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + dx, Z = z + dz, k = X + Z * nx; if (X < 0 || Z < 0 || X >= nx || Z >= nz || !q.g[k] || from[k] !== -2 || (dx && dz && !(q.g[x + dx + z * nx] && q.g[x + Z * nx]))) continue; from[k] = i; Q.push(k); } }
  if (from[T] === -2) return [b]; const o = []; for (let i = T; i >= 0; i = from[i]) o.push(i); return [...o.reverse().filter((_, i) => i % 3 === 2).map(at), b];
}
// from the foot of the stairs to a point in an upstairs room, each step as x, z, height
export function upPath(x, z, y) { const Z = zoneAt(x, z, y); if (!Z || Z.L < 1) return null; const { u, q, L } = Z, o = [[...u.foot, u.lv[0]]]; for (let k = 0; k < L; k++) { const a = u.lv[k], b = u.lv[k + 1], m = (a + b) / 2; u.climb[k].length === 4 ? u.climb[k].forEach((p, i) => o.push([...p, [a, m, m, b][i]])) : u.climb[k].forEach((p, i, l) => o.push([...p, a + (b - a) * i / (l.length - 1)])); } o.push([...u.exit, u.lv[L]]); q[6].forEach(p => o.push([...p, y])); roomPath(q, q[6][q[6].length - 1], [x, z]).forEach(p => o.push([...p, y])); return o; }
function* route(n) { // way down from where they are, across the ground, then up again if the goal is upstairs
  let pre = [], sx = n.x, sz = n.z; if (n.y > .9 && n.trail?.length) { let b = n.trail.length - 1, bd = 1e9; n.trail.forEach((p, i) => { const d = Math.hypot(p[0] - n.x, p[1] - n.z) + 3 * Math.abs(p[2] - n.y); if (d < bd) { bd = d; b = i; } }); pre = n.trail.slice(0, b + 1).reverse(); [sx, sz] = pre[pre.length - 1]; }
  const [x, z, y] = n.dest, up = y > 2 ? upPath(x, z, y) : null; if (y > 2 && !up) return null; const g = yield* pathGen(B1, sx, sz, ...(up ? up[0] : [x, z])); if (!g) return null; n.trail = up ? [...pre.slice().reverse(), ...up] : pre.slice().reverse(); n.trailUp = up; return [...pre, ...g, ...(up || [])];
}

// ================= cast (all fictional) =================
export const ROOMS = { se: ['Software Engineering Classroom', 'class_t'], lab: ['Computer Lab', 'lab_t'], smart: ['Smart Classroom', 'smart_t'], lh: ['Lecture Hall 1', 'lh_t'], ai: ['AI and Data Science Classroom', 'ai_t'], selab: ['Software Project Lab', 'selab_t'], bba: ['Business Administration Classroom', 'bba_t'] };
export const SLOTS = [[8.5, 9.9], [10, 11.4], [11.6, 13], [14, 15.4], [15.5, 16.9]];
export const DEPTS = {
  SE: { name: 'Software Engineering', c: ['Object Oriented Programming', 'Software Design', 'Web Engineering', 'Final Year Project', 'Software Testing'], r: ['se', 'selab', 'lab', 'selab', 'se'] },
  CS: { name: 'Computer Science', c: ['Data Structures', 'Operating Systems', 'Databases', 'Computer Networks', 'Theory of Automata'], r: ['lh', 'lab', 'se', 'lh', 'lab'] },
  AI: { name: 'Artificial Intelligence', c: ['Machine Learning', 'Linear Algebra', 'Computer Vision', 'Python for AI', 'Natural Language Processing'], r: ['ai', 'ai', 'ai', 'lab', 'ai'] },
  BBA: { name: 'Business Administration', c: ['Marketing', 'Accounting', 'Entrepreneurship', 'Business Communication', 'Economics'], r: ['bba', 'bba', 'lh', 'bba', 'bba'] },
  MC: { name: 'Media Studies', c: ['Broadcast Journalism', 'Film Making', 'Mass Communication', 'Radio Production', 'Media Ethics'], r: ['smart', 'lh', 'smart', 'smart', 'lh'] },
};
const slotDays = { SE: [1, 1, 0, 1, 0], CS: [1, 0, 1, 0, 1], AI: [1, 1, 0, 0, 1], BBA: [0, 1, 1, 1, 0], MC: [1, 0, 0, 0, 1] };
export function classFor(dept, slot) { const d = DEPTS[dept]; const i = (slot + S.day) % 5; const has = slotDays[dept][(slot + S.day - 1) % 5]; return has ? { name: d.c[(slot + S.day) % 5], room: d.r[slot] } : null; }
export const slotAt = h => SLOTS.findIndex(s => h >= s[0] - .18 && h < s[1]);
// name, model, dept, year, traits, hobby, place, quote, colours {top,bottom,accent,trim,bag}
const CAST = [
  ['Hamza Qureshi', 'm_shirt', 'SE', 4, 'driven, a little stressed', 'building side projects', 'selab', 'My FYP demo crashes only when the supervisor is watching.', [0x5b7f9f, 0x2b3240, 0x1f5f4a, 0xe8e2d2, 0x26303a]],
  ['Areeba Siddiqui', 'f_hijab', 'SE', 4, 'organised, kind', 'sketching UI screens', 'libin', 'If it is not in the Trello board, it does not exist.', [0x4d6b57, 0x2a2a30, 0xd8b9a0, 0xe6d6b8, 0x5a3a3a]],
  ['Bilal Jatoi', 'm_kameez', 'CS', 3, 'calm, funny', 'cricket', 'pitch', 'Bas ek over aur, phir class.', [0xd9d3c3, 0xd9d3c3, 0x8c1f28, 0xc9bfa6, 0x333333]],
  ['Sana Memon', 'f_kurti', 'AI', 2, 'curious, talkative', 'reading research threads', 'court', 'I trained a model to predict canteen queues. It said run.', [0x9c2f4f, 0x20242c, 0xe2a33c, 0xf0dca8, 0]],
  ['Usman Khattak', 'm_hoodie', 'SE', 2, 'night owl, loyal', 'competitive programming', 'lab', 'I fixed the bug at 3 am. I do not know how.', [0x3a3f58, 0x23262e, 0x444444, 0xd0d0d0, 0x7a2b2b]],
  ['Mahnoor Baloch', 'f_head', 'MC', 3, 'confident, creative', 'documentaries', 'studio', 'Stand there, the light is perfect.', [0x1f6f78, 0x15303a, 0x0f4b57, 0xe9c46a, 0]],
  ['Daniyal Ansari', 'm_tee', 'BBA', 3, 'smooth talker, generous', 'startup ideas', 'canteen', 'Think of it as Careem, but for notes.', [0xe5e0d6, 0x4a5a72, 0x27407a, 0xc0392b, 0]],
  ['Rohan Kumar', 'm_shirt', 'CS', 4, 'patient, precise', 'chess', 'libin', 'Every graph problem is a map of Karachi traffic.', [0x7d8f69, 0x3b3a36, 0x27407a, 0xf0ead8, 0x2f3a52]],
  ['Hira Soomro', 'f_abaya', 'AI', 3, 'sharp, quiet', 'maths puzzles', 'libin', 'Correlation is not causation, but it is gossip.', [0x1d1d24, 0x1d1d24, 0x3a3a48, 0x8a7a5a, 0x5a4a6a]],
  ['Zain Rajput', 'm_hoodie', 'SE', 1, 'new, a bit lost', 'mobile games', 'main_s', 'Is Smart Classroom a room or a compliment?', [0x8a3b2e, 0x2b3240, 0x333, 0xe0d6c0, 0x26405a]],
  ['Ayesha Lashari', 'f_shirt', 'SE', 3, 'direct, helpful', 'badminton', 'plaza', 'Submit first, polish later. Trust me.', [0x6b86b5, 0x2a3040, 0x8c1f28, 0xe8e2d2, 0x3f2f4f]],
  ['Kashif Mangi', 'm_topi', 'MC', 4, 'poetic, warm', 'Sindhi poetry', 'fountain', 'Karachi teaches you patience, one bus at a time.', [0xcfd8d2, 0xcfd8d2, 0xa83232, 0x9fb0a6, 0]],
  ['Fatima Noor', 'f_hijab', 'CS', 2, 'cheerful, forgetful', 'baking', 'canteen', 'I brought brownies. I forgot my laptop.', [0xb7738a, 0x35313a, 0xf0d9d0, 0xf3e3d3, 0x2c4a4a]],
  ['Ahsan Brohi', 'm_waist', 'BBA', 4, 'polished, ambitious', 'networking', 'talpur', 'Send me your CV, my cousin works on Chundrigar Road.', [0xece7da, 0xece7da, 0x2f3b36, 0xd9cfb8, 0]],
  ['Maryam Shaikh', 'f_kurti', 'SE', 1, 'eager, polite', 'calligraphy', 'museum', 'I still cannot believe Quaid-e-Azam studied here.', [0xe3c567, 0x40352a, 0x3f7d5a, 0xf7ecc9, 0]],
  ['Taha Farooqui', 'm_formal', 'CS', 3, 'sarcastic, clever', 'keyboards', 'lab', 'It works on my machine. My machine is the problem.', [0x4b4a63, 0x23252c, 0x27407a, 0xd8d2c0, 0]],
  ['Saad Chandio', 'm_tee', 'AI', 1, 'energetic, impatient', 'football', 'ground', 'One goal and I am going to class. Promise.', [0x1f7a55, 0x30343c, 0x222222, 0xf5f0e0, 0]],
  ['Komal Bhatti', 'f_head', 'BBA', 2, 'funny, observant', 'photography', 'court', 'Accounts is balanced. I am not.', [0x7a3f7f, 0x2a1f35, 0x4f2a57, 0xe8c56a, 0]],
  ['Ibrahim Solangi', 'm_kameez', 'SE', 3, 'steady, traditional', 'gardening', 'plaza', 'Deploy on Friday? Allah reham kare.', [0x51606b, 0x51606b, 0x8c1f28, 0x3f4c55, 0]],
  ['Laiba Hussain', 'f_shirt', 'AI', 4, 'focused, dry humour', 'robotics', 'ai', 'My neural network has two layers: hope and caffeine.', [0xc9b8a0, 0x3a3f4a, 0x1f5f4a, 0x8a5a44, 0x20303f]],
  ['Shahzaib Panhwar', 'm_shirt', 'CS', 1, 'shy, bright', 'comics', 'libin', 'I come to the library because nobody asks questions here.', [0xb5653d, 0x2e333d, 0x27407a, 0xf0e2cc, 0x444a33]],
  ['Noor Fatima Junejo', 'f_abaya', 'MC', 2, 'warm, principled', 'debating', 'aud', 'I will argue either side, but only one side has facts.', [0x2c3f4a, 0x2c3f4a, 0x6f8f9a, 0xc9b27a, 0x3a2a2a]],
  ['Rafay Alam', 'm_hoodie', 'CS', 4, 'relaxed, always late', 'music', 'cafe', 'The bus was late. The bus is always late. I am the bus.', [0x6d6d6d, 0x2b3240, 0x333333, 0xe0e0e0, 0x1f3f6f]],
  ['Eman Khanzada', 'f_kurti', 'BBA', 1, 'stylish, friendly', 'fashion', 'fountain', 'First impressions are 80 percent dupatta.', [0x2f8f8a, 0xe9e2d0, 0xf0a6a0, 0xfff1d0, 0]],
  ['Junaid Khoso', 'm_waist', 'SE', 2, 'serious, dependable', 'volunteering', 'mosque', 'Finish the small things first, the big ones get lonely.', [0x9fb3c4, 0x9fb3c4, 0x3a2f28, 0x7f94a6, 0]],
  ['Rida Aslam', 'f_hijab', 'MC', 1, 'bubbly, dramatic', 'theatre', 'studio', 'Everything is content. Even this conversation.', [0xd9704f, 0x40302c, 0x2f4858, 0xf5d7b5, 0x8a6a3a]],
  ['Waleed Mirza', 'm_formal', 'BBA', 2, 'competitive, honest', 'table tennis', 'talpur', 'Second place is just a feedback form.', [0xf1ede4, 0x2a2e3a, 0x8c1f28, 0x27407a, 0]],
  ['Anum Pirzada', 'f_teacher', 'CS', 4, 'mentor, calm', 'open source', 'selab', 'Read the error message. All of it. Twice.', [0x35524a, 0x1f2f2a, 0xc98f3c, 0xe9d8a6, 0]],
];
const STAFF = [
  ['Dr. Nasreen Akhtar', 'f_teacher', 'se', 'Software Engineering', 'exact, encouraging', 'A good requirement is one your grandmother can test.', [0x5a2a3a, 0x2a1f25, 0xd9b26a, 0xf2e2bf, 0]],
  ['Sir Imtiaz Halepota', 'm_elder', 'lab', 'Computer Science', 'old school, warm', 'We used to share one computer between forty students.', [0xe8e2d4, 0xe8e2d4, 0x4a4238, 0xd5cbb5, 0]],
  ['Sir Fahad Ujjan', 'm_formal', 'ai', 'Artificial Intelligence', 'fast, full of ideas', 'Your model is overfitting. So are your excuses.', [0x3f5f7f, 0x24272f, 0x1f5f4a, 0xe8e2d2, 0]],
  ['Ms. Sadia Rizvi', 'f_head', 'bba', 'Business Administration', 'practical, witty', 'Cash flow first, logo later.', [0x31405f, 0x1f2738, 0x7f1d3d, 0xe6cf9a, 0]],
  ['Sir Aftab Leghari', 'm_waist', 'lh', 'Media Studies', 'storyteller', 'Every wall here has a story. Quote it properly.', [0xd8c9a8, 0xd8c9a8, 0x5a2f2a, 0xbfae88, 0]],
  ['Engr. Tariq Samejo', 'm_formal', 'selab', 'Software Engineering', 'industry veteran', 'Commit small, commit often, commit with a message.', [0x6b4a3a, 0x2c2a2a, 0x27407a, 0xeadfc8, 0]],
];
const CREW = [
  ['Ghulam Rasool', 'm_guard', 'guard', 'Gate guard', 'guard', 'watchful, fatherly', 'Card dikhao beta. Achha, new student? Welcome.', [0x3a4a5f, 0x222833, 0x8c1f28, 0xd8b24a, 0]],
  ['Chacha Karim', 'm_topi', 'canteen', 'Cafeteria owner', 'canteen_t', 'generous, teasing', 'Chai tayyar hai. Exams mein extra strong.', [0xa9b7a0, 0xa9b7a0, 0x8c1f28, 0x8a9a82, 0]],
  ['Nadeem Ali', 'm_waist', 'cafe', 'Coffee Shop owner', 'cafe_t', 'proud, chatty', 'This is not coffee, this is a deadline extension.', [0xece6da, 0x3a2c24, 0x3b2418, 0xd9cdb8, 0]],
  ['Ms. Rukhsana Channa', 'f_teacher', 'librarian', 'Librarian', 'librarian', 'soft voice, sharp memory', 'Books have due dates. So do excuses.', [0x4a5f3f, 0x2a2f25, 0xe0cfa0, 0xf0e6c8, 0]],
  ['Baba Allah Dino', 'm_elder', 'gardener', 'Head gardener', 'fountain', 'wise, slow', 'I planted that tree when your teachers were students.', [0xbfae8a, 0xbfae8a, 0x5f6f4a, 0xa8987a, 0]],
  ['Shabana Bughio', 'f_hijab', 'curator', 'Museum guide', 'museum', 'passionate about history', 'He sat in classrooms just like yours, from 1887 to 1892.', [0x6f3a3a, 0x2f2525, 0xe8dcc0, 0xe9d39a, 0]],
  ['Mr. Asghar Dahri', 'm_formal', 'admin', 'Student Facilitation', 'admin', 'overworked, kind', 'Form, two photos, CNIC copy, and a smile.', [0xdfe4e8, 0x2a2e3a, 0x1f5f4a, 0x27407a, 0]],
];
const PLACES = { court: 'the inner courtyard', plaza: 'the round benches', fountain: 'the lawn fountain', library: 'the library', libin: 'the library', canteen: 'the cafeteria', cafe: 'the Coffee Shop', museum: 'Jinnah Museum', main_s: 'the Main Building front', talpur: 'Talpur House', talin: 'the Talpur House lobby', ground: 'the ground', pitch: 'the cricket pitch', smiu: 'the red #SMIU letters', mosque: 'the campus mosque', studio: 'the TV studio', aud: 'the auditorium', academic: 'the I.T. Tower', acad_in: 'the I.T. Tower lobby', gate: 'Gate No. 3', gate3: 'the Gate No. 3 yard', gate1: 'Gate No. 1', admission: 'the admission office', khairpur: 'the Science College side of the ground', english: 'the English Department', youthin: 'the indoor games room', gym: 'the SMIU Gym', sports: 'the Indoor Sports Hall', roof: 'the I.T. Tower roof', youth: 'the Youth Development Centre', school: 'SMIU Model School', parking: 'the bike parking', planter: 'the SMIU planter wall', selab: 'the Software Project Lab', lab: 'the Computer Lab', ai: 'the AI classroom', main_w: 'the west porch', admin: 'Student Facilitation' };
export const placeName = k => PLACES[k] || (ROOMS[k] ? ROOMS[k][0] : k);

export function createPeople(count = 99) {
  const mk = (a, role, extra) => { const p = a[a.length - 1], o = { id: S.npcs.length, name: a[0], first: a[0].replace(/^(Dr\.|Sir|Ms\.|Mr\.|Engr\.) /, '').split(' ')[0], fem: a[1][0] === 'f', model: a[1], role, rel: 20, mood: rnd(.45, .85), needs: { hunger: rnd(.1, .5), energy: rnd(.6, 1), social: rnd(.2, .7) }, mem: [], gossip: [], friends: {}, state: 'off', act: 'off campus', x: W.pois.gate_out[0], z: W.pois.gate_out[2], y: 0, yaw: 0, speed: 0, until: 0, wait: 0, ...extra };
    o.body = new Body(a[1], { top: p[0], bottom: p[1], accent: p[2], trim: p[3], bag: p[4] || 0x35403a, skin: SKIN[(o.id * 7 + 2) % SKIN.length], hair: role !== 'student' && /elder/.test(a[1]) ? 0x9a958c : undefined, shoes: pick([0x2a2522, 0x1c1c20, 0x4a3426, 0x5a5f66]) }, (o.fem ? .94 : 1) * rnd(.97, 1.035)); o.body.fem = o.fem; o.body.g.visible = false; o.arrive = 7.6 + rnd(1.1); o.leave = 17.2 + rnd(2); o.pace = rnd(1.15, 1.55); S.npcs.push(o); return o; };
  CAST.slice(0, count).forEach(a => mk(a, 'student', { dept: a[2], year: a[3], trait: a[4], hobby: a[5], fav: a[6], quote: a[7], lazy: /late|relaxed|energetic|funny/.test(a[4]) ? .35 : .08 }));
  STAFF.forEach(a => mk(a, 'teacher', { room: a[2], deptName: a[3], trait: a[4], quote: a[5], fav: 'cafe', hobby: 'teaching', arrive: 7.9 + rnd(.4), leave: 17.4 + rnd(1) }));
  CREW.forEach(a => mk(a, 'crew', { job: a[2], jobName: a[3], post: a[4], trait: a[5], quote: a[6], hobby: 'work', fav: a[4], arrive: 7.2, leave: 19.8, pace: 1.1 }));
  const st = S.npcs.filter(n => n.role === 'student'); st.forEach(a => { const c = st.filter(b => b !== a).sort((p, q) => (q.dept === a.dept) - (p.dept === a.dept) || Math.random() - .5).slice(0, 5); c.forEach(b => { a.friends[b.id] = b.friends[a.id] = rnd(.4, .9); }); });
  // people already on campus when the day starts
  S.npcs.forEach(n => { if (S.hour > n.arrive) placeNow(n); });
}
export function placeNow(n) { if (n.duel) leaveSeat(n); n.trail = null; const spots = n.role === 'crew' ? [n.post] : ['gate3', 'main_s', 'court', 'plaza', 'plaza', 'fountain', 'canteen', 'academic', 'talpur', 'library', n.fav]; let p = W.pois[pick(spots)] || W.pois.court; const c = snap(p[0] + rnd(-4, 4), p[2] + rnd(-4, 4)); n.x = cx(c); n.z = cz(c); n.y = floorAt(n.x, n.z, 1); n.state = 'idle'; n.until = 0; n.body.g.visible = true; }

// ================= behaviour =================
const queue = []; const seatsOf = {};
export function freeSeat(type, x, z) { const l = seatsOf[type] ||= W.seats.filter(s => s.t === type); let best = null, bd = 1e9; for (const s of l) if (!s.by) { const d = (x === undefined ? 0 : Math.hypot(s.x - x, s.z - z)) + rnd(7); if (d < bd) { bd = d; best = s; } } return best; }
function leaveSeat(n) { if (n.duel) { const d = n.duel, i = d.who.indexOf(n); if (i >= 0) d.who[i] = null; n.duel = null; } if (n.seat && n.y > 1.6) { n.seat.by = null; n.seat = null; } if (n.seat) { n.seat.by = null; const s = n.seat; n.seat = null; const c = snap(n.x, n.z); if (c >= 0) { n.x = cx(c); n.z = cz(c); } } n.sitting = false; }
export const release = n => { leaveSeat(n); n.locked = false; n.state = 'idle'; n.until = 0; };
export function go(n, x, z, then, act, seat, y = 0) { leaveSeat(n); if (n.partner) endChat(n); n.dest = [x, z, seat ? seat.y : y]; n.then = then; n.act = act; n.state = 'plan'; if (seat) { n.seat = seat; seat.by = n; } if (!queue.includes(n)) queue.push(n); }
const toPoi = (n, k, then, act, j = 2.2) => { const p = W.pois[k]; go(n, p[0] + rnd(-j, j), p[2] + rnd(-j, j), then, act, null, p[1]); };
const mins = m => m / 60;
function rest(n, st, m, act) { n.state = st; n.until = S.t + mins(m); if (act) n.act = act; }
function sitAt(n, type, st, m, act, x, z) { const s = freeSeat(type, x, z); if (!s) return false; go(n, s.x, s.z, () => { n.sitting = true; rest(n, st, m, act); }, 'heading to ' + act.replace(/^\w+ing (at|in|on)? ?/, ''), s); return true; }
export function currentEvent() { return S.events.find(e => S.hour >= e.from && S.hour < e.to); }
const PLAY = { tt: ['tt', 'table tennis'], chess: ['chess', 'chess'], bad: ['tt', 'badminton'], tread: ['run', 'on the treadmill'] };
export function joinDuel(n, kind) { // take a free place at a games table; a place where somebody is waiting comes first
  const l = (S.duels || []).filter(d => (!kind || d.kind === kind) && !d.player && d.who.includes(null)); if (!l.length) return false; l.sort((a, b) => b.who.some(Boolean) - a.who.some(Boolean) || Math.random() - .5); const d = l[0], i = d.who.indexOf(null), p = d.p[i], [st, nm] = PLAY[d.kind];
  go(n, p[0], p[2], () => { n.x = p[0]; n.y = p[1]; n.z = p[2]; n.yaw = p[3]; n.sitting = st === 'chess'; rest(n, st, rnd(25, 55), `playing ${nm}`.replace('playing on', 'running on')); }, 'going to play ' + nm.replace('on the treadmill', 'sport in the gym')); n.duel = d; d.who[i] = n; return true;
}
function decide(n) {
  const h = S.hour; n.follow = false;
  if (h > n.leave || (S.rain > .5 && h > 16.8 && n.role !== 'crew')) return toPoi(n, 'gate_out', () => { n.state = 'off'; n.act = 'gone home'; n.body.g.visible = false; }, 'heading home', .4);
  if (n.role === 'crew') { if (n.job === 'gardener') { const k = pick(['fountain', 'plaza', 'planter', 'main_s', 'smiu']); return toPoi(n, k, () => rest(n, 'read', rnd(12, 30), 'tending the plants near ' + placeName(k)), 'walking to ' + placeName(k), 4); } const p = W.pois[n.post]; if (Math.hypot(n.x - p[0], n.z - p[2]) < 1.3) { const t = W.pois[{ canteen: 'canteen', cafe: 'cafe', librarian: 'libin', admin: 'main_w', guard: 'gate_out', curator: 'main_s' }[n.job]]; n.yaw0 ??= Math.atan2(t[0] - n.x, t[2] - n.z); n.yaw = n.yaw0; return rest(n, 'idle', 30, n.jobName.toLowerCase()); } return go(n, p[0], p[2], () => rest(n, 'idle', 30, n.jobName.toLowerCase()), 'going to work'); }
  const sl = slotAt(h);
  if (n.role === 'teacher') { if (sl >= 0 && roomBusy(n.room, sl)) { const p = W.pois[ROOMS[n.room][1]], e = SLOTS[sl][1]; return go(n, p[0], p[2], () => { n.y = Math.max(n.y, p[1] - .3); const r = W.rooms.find(r => r.name === ROOMS[n.room][0]); n.yaw = Math.atan2(r.x - n.x, r.z - n.z); n.state = 'teach'; n.until = S.t + (e - S.hour); n.act = 'teaching in ' + ROOMS[n.room][0]; }, 'going to class', null, p[1]); } if (Math.random() < .6 && sitAt(n, 'cafe', 'eat', rnd(20, 45), 'having coffee in the Coffee Shop')) return; const k = pick(['court', 'library', 'main_w', 'talpur', 'english', 'academic']); return toPoi(n, k, () => rest(n, 'phone', rnd(8, 20), 'checking messages near ' + placeName(k)), 'walking to ' + placeName(k)); }
  const c = sl >= 0 ? classFor(n.dept, sl) : null;
  if (c && n.skip !== S.day * 10 + sl) { if (Math.random() < n.lazy) { n.skip = S.day * 10 + sl; n.gossip.push(`${n.first} bunked ${c.name}`); } else if (sitAt(n, c.room, /lab/.test(c.room) ? 'type' : 'study', Math.max(5, (SLOTS[sl][1] - h) * 60), `attending ${c.name} in ${ROOMS[c.room][0]}`)) return; }
  const ev = currentEvent(); if (ev && Math.random() < ev.pull) { if (ev.id === 'cricket') return Math.random() < .5 ? sitAt(n, 'stand', 'sit', rnd(20, 40), 'watching the cricket match') : go(n, 96 + rnd(-17, 17), 20 + rnd(-19, 19), () => rest(n, 'idle', rnd(15, 30), 'fielding in the cricket match'), 'joining the cricket match'); if (ev.id === 'seminar' && sitAt(n, 'aud', 'sit', rnd(30, 50), 'attending the seminar in the auditorium')) return; }
  if (h > 13 && h < 14 && Math.random() < .3 && n.prayed !== S.day) { n.prayed = S.day; return toPoi(n, 'mosque', () => { n.body.g.visible = false; rest(n, 'away', 16, 'at the mosque for Zuhr'); }, 'walking to the mosque', 1); }
  if (n.needs.hunger > .62) { const cafe = Math.random() < .35; if (sitAt(n, cafe ? 'cafe' : 'canteen', 'eat', rnd(18, 40), cafe ? 'having chai in the Coffee Shop' : 'eating in the cafeteria')) { n.eating = true; return; } }
  if (n.needs.social > .5) { const f = Object.keys(n.friends).map(i => S.npcs[i]).filter(f => free(f) && n.y < 1.6 && f.y < 1.6 && Math.hypot(f.x - n.x, f.z - n.z) < 45); if (f.length) return meet(n, pick(f)); }
  const q = Math.random(), hob = /table tennis/.test(n.hobby) ? 'tt' : /chess/.test(n.hobby) ? 'chess' : /badminton/.test(n.hobby) ? 'bad' : null; if ((q < .32 || (hob && q < .6)) && joinDuel(n, hob && Math.random() < .8 ? hob : null)) return;
  if (q < .36 && sitAt(n, 'games', 'sit', rnd(12, 30), 'watching table tennis in the Youth Centre')) return; if (q < .38 && sitAt(n, 'games2', 'sit', rnd(12, 30), 'watching badminton in the Sports Hall')) return;
  if (q < .44 && sitAt(n, 'itlib', 'study', rnd(25, 60), 'studying in the Allama I.I. Kazi Library')) return; if (q < .49 && sitAt(n, 'libup', 'study', rnd(25, 60), 'reading upstairs in the library')) return; if (q < .53 && sitAt(n, 'mainup', 'type', rnd(20, 50), 'working in the upstairs Research Lab')) return; if (q < .56 && sitAt(n, 'engu', 'study', rnd(20, 40), 'reading in the English Literature Room')) return;
  const r = Math.random(); if (S.rain > .4) { if (r < .5 && sitAt(n, 'lib', 'study', rnd(25, 60), 'studying in the library')) return; if (r < .8 && sitAt(n, 'cafe', 'eat', rnd(20, 40), 'waiting out the rain in the Coffee Shop')) return; }
  if (r < .20 && sitAt(n, 'lib', 'study', rnd(25, 70), 'studying in the library')) return; if (r < .34 && sitAt(n, 'court', 'sit', rnd(12, 35), 'relaxing in the inner courtyard')) return; if (r < .50 && sitAt(n, 'plaza', 'sit', rnd(12, 35), 'sitting on the round benches')) return; if (r < .60 && sitAt(n, 'bench', 'sit', rnd(10, 25), 'sitting on a bench', n.x, n.z)) return;
  const k = r < .78 && W.pois[n.fav] ? n.fav : pick(['fountain', 'smiu', 'main_s', 'court', 'plaza', 'museum', 'academic', 'talpur', 'ground', 'english', 'youth', 'admission', 'gate3', 'acad_in', 'planter']); toPoi(n, k, () => { const s = pick(['phone', 'idle', 'phone', 'read']); rest(n, s, rnd(6, 18), (s === 'phone' ? 'scrolling on the phone at ' : s === 'read' ? 'reading notes at ' : 'hanging out at ') + placeName(k)); }, 'walking to ' + placeName(k));
}
function roomBusy(room, sl) { return Object.keys(DEPTS).some(d => classFor(d, sl)?.room === room); }
const free = f => f.role === 'student' && ['idle', 'phone', 'read'].includes(f.state) && !f.partner && !f.sitting && !f.locked && !f.follow;
function meet(a, b) { b.until = S.t + mins(14); go(a, b.x + rnd(-.8, .8), b.z + rnd(-.8, .8), () => { if (!free(b) || Math.hypot(a.x - b.x, a.z - b.z) > 4) return rest(a, 'idle', 3); chat(a, b); }, `going to meet ${b.first}`); }
function chat(a, b) { a.partner = b; b.partner = a; for (const [p, q] of [[a, b], [b, a]]) { p.state = 'talk'; p.act = `talking with ${q.first}`; p.until = S.t + mins(rnd(9, 20)); p.lineAt = 0; p.needs.social = Math.max(0, p.needs.social - .5); p.friends[q.id] = Math.min(1, (p.friends[q.id] || .3) + .05); } b.until = a.until; a.turn = true; a.lineAt = S.rt + .4; b.turn = false; a.script = b.script = smallTalk(a, b); a.si = 0; for (const [p, q] of [[a, b], [b, a]]) for (const g of p.gossip.slice(-3)) if (!q.gossip.includes(g) && Math.random() < .7) q.gossip.push(g); }
function endChat(n) { const p = n.partner; n.partner = null; n.script = null; if (p) { p.partner = null; p.script = null; if (p.state === 'talk') rest(p, 'idle', rnd(1, 4), 'hanging around'); } }
function smallTalk(a, b) {
  const L = []; const h = S.hour, ev = S.events.find(e => e.from > h && e.from - h < 3), sl = SLOTS.findIndex(s => s[0] > h), nx = sl >= 0 ? classFor(a.dept, sl) : null, g = a.gossip.filter(x => !x.startsWith(a.first))[0];
  if (S.rain > .4) L.push(['Karachi mein barish, aur hum campus mein!', 'Pakoray to banta hai.']); if (!W.power) L.push(['Light phir chali gayi.', 'And my code was not saved.']);
  if (g) L.push([`Did you hear? ${g}.`, pick(['Seriously? No way.', 'Haha, I knew it.', 'Do not tell anyone else.'])]); if (nx) L.push([`We have ${nx.name} at ${fmt(SLOTS[sl][0])}.`, pick(['Did you do the assignment?', 'Save me a seat.', 'I need chai first.'])]); if (ev) L.push([`Coming to the ${ev.name}?`, pick(['Obviously.', 'If I finish my lab.', 'Only if there is food.'])]);
  if (S.pName && S.met > 2) L.push([`That ${S.pName} is around again.`, pick(['Nice person, actually.', 'We talked yesterday, I think.'])]);
  L.push(...[[a.quote, 'Haha, so true.'], [`Still into ${a.hobby}?`.replace('Still', b.first + ', still').replace(a.hobby, b.hobby), `Always. ${b.quote}`], ['Chai?', 'You are paying this time.'], ['How was the quiz?', 'We do not talk about the quiz.'], ['This building still amazes me.', 'More than 130 years old.'], ['Library chalein?', 'Five minutes. Meaning twenty.']].sort(() => Math.random() - .5).slice(0, 3)); return L.sort(() => Math.random() - .4).slice(0, 4).flat();
}
export const fmt = h => { h = (h + 24) % 24; const m = Math.floor((h % 1) * 60 + .01), H = Math.floor(h); return `${(H + 11) % 12 + 1}:${String(m).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };

export function planDay() {
  S.events = [{ id: 'cricket', name: 'cricket match', where: 'ground', from: 16, to: 17.6, pull: .55 }]; const e = pick([{ id: 'seminar', name: 'career seminar', where: 'aud', from: 11.5, to: 12.9, pull: .45 }, { id: 'seminar', name: 'history talk', where: 'aud', from: 14.2, to: 15.5, pull: .4 }]); S.events.push(e);
  S.cut = Math.random() < .6 ? [rnd(9.5, 15), 0] : null; if (S.cut) S.cut[1] = S.cut[0] + rnd(.35, .6); S.wet = S.day > 1 && Math.random() < .3 ? [rnd(10, 15), 0] : null; if (S.wet) S.wet[1] = S.wet[0] + rnd(1, 2);
}
let job = null;
export function stepSim(dt, gdt) { // dt real seconds, gdt game hours
  S.rt = (S.rt || 0) + dt; S.t = (S.t || 0) + gdt; S.hour += gdt; if (S.hour >= 24) { S.hour -= 24; }
  const h = S.hour, pw = !(S.cut && h > S.cut[0] && h < S.cut[1]); if (pw !== W.power) { W.power = pw; S.onFeed(pw ? 'The lights are back. Cheers from every classroom.' : 'Load shedding. Lights and fans are off across campus.'); } const wet = S.wet && h > S.wet[0] && h < S.wet[1] ? 1 : 0; if (wet && !S.wasWet) S.onFeed('It has started raining. People are running for the verandas.'); S.wasWet = wet; S.rain += (wet - S.rain) * Math.min(1, dt * .25);
  for (const e of S.events) { if (!e.told && h > e.from - .4 && h < e.to) { e.told = 1; S.onFeed(`${e.name[0].toUpperCase() + e.name.slice(1)} at ${placeName(e.where)}, ${fmt(e.from)}.`); } }
  const lim = performance.now() + 2.5; for (; ;) { // one plan at a time
    if (!job) { const n = queue.shift(); if (!n) break; if (n.state !== 'plan') continue; job = { n, g: route(n), d: n.dest }; }
    const { n, g, d } = job; if (n.state !== 'plan' || n.dest !== d) { job = null; if (n.state === 'plan' && !queue.includes(n)) queue.push(n); continue; } const r = g.next();
    if (r.done) { job = null; const p = r.value; if (!p) { leaveSeat(n); rest(n, 'idle', 2, 'looking around'); } else { n.path = p; n.pi = 0; n.state = 'walk'; n.stuck = 0; } } if (performance.now() > lim) break; }
  for (const n of S.npcs) step(n, dt, gdt);
}
function step(n, dt, gdt) {
  if (n.state === 'off') { if (S.hour > n.arrive && S.hour < n.leave - 1 && n.day !== S.day) { n.day = S.day; n.x = W.pois.gate_out[0]; n.z = W.pois.gate_out[2] + rnd(-1, 1); n.y = 0; n.body.g.visible = true; n.state = 'idle'; n.until = 0; } else return; }
  n.needs.hunger = Math.min(1, n.needs.hunger + gdt * .13); n.needs.social = Math.min(1, n.needs.social + gdt * .22); n.needs.energy = Math.max(0, n.needs.energy - gdt * .06); if (n.state === 'eat') n.needs.hunger = Math.max(0, n.needs.hunger - gdt * 1.8);
  const P = S.player; let look = 0;
  if (n.locked) { n.speed = 0; if (!n.sitting) n.yaw = lerpA(n.yaw, Math.atan2(P.x - n.x, P.z - n.z), Math.min(1, dt * 7)); else look = Math.max(-1, Math.min(1, Math.atan2(Math.sin(Math.atan2(P.x - n.x, P.z - n.z) - n.yaw), Math.cos(Math.atan2(P.x - n.x, P.z - n.z) - n.yaw)))); }
  else if (n.follow) { const d = Math.hypot(P.x - n.x, P.z - n.z); if (n.y < .9) n.trail = [[n.x, n.z, n.y]]; else { const e = n.trail?.[n.trail.length - 1]; if (e && Math.hypot(e[0] - n.x, e[1] - n.z) > .5) n.trail.push([n.x, n.z, n.y]); }
    if (n.y > 1.4 || P.y > 1.4) { // on the stairs and upstairs they walk exactly where you walked
      if (d > 2 || Math.abs(P.y - n.y) > .9) { n.ft = (n.ft || 0) - dt; if (n.ft <= 0 || !n.path?.[n.pi]) { n.ft = .8; const T = P.trail; let b = -1, bd = 1e9; for (let i = 0; i < T.length; i++) { const e = Math.hypot(T[i][0] - n.x, T[i][1] - n.z) + 2 * Math.abs(T[i][2] - n.y); if (e <= bd) { bd = e; b = i; } } n.path = bd < 4 ? T.slice(b + 1).map(p => [p[0], p[1]]) : n.y < 1.4 ? findPath(n.x, n.z, T[b][0], T[b][1]) : [[P.x, P.z]]; n.pi = 0; } if (n.path?.length) walk(n, dt, d > 5 ? 3.6 : 1.9, true); else n.speed = 0; } else { n.speed = 0; n.yaw = lerpA(n.yaw, Math.atan2(P.x - n.x, P.z - n.z), dt * 4); }
    } else if (d > 2.2) { n.ft = (n.ft || 0) - dt; if (n.ft <= 0) { n.ft = .8; n.path = findPath(n.x, n.z, P.x, P.z); n.pi = 0; } if (n.path) walk(n, dt, d > 7 ? 4.2 : Math.max(1.3, Math.min(3.4, P.speed || 1.5)), true); } else { n.speed = 0; n.yaw = lerpA(n.yaw, Math.atan2(P.x - n.x, P.z - n.z), dt * 4); } if (S.t > n.followTo) { n.follow = false; n.until = 0; n.state = 'idle'; S.onSay(n, 'I should get going. See you around!'); } }
  else if (n.state === 'walk') { const late = /class|attending/.test(n.act) ? 1.18 : 1; if (walk(n, dt, (n.d > 100 ? 5 : n.d > 70 ? 2.2 : 1) * n.pace * late * (S.rain > .5 && !n.inside ? 1.9 : 1))) { const f = n.then; n.then = null; n.state = 'idle'; n.until = S.t; if (n.seat) { const s = n.seat; n.x = s.x; n.z = s.z; n.y = s.y; n.yaw = s.r; } f && f(); } }
  else if (n.state === 'away') { if (S.t > n.until) { n.body.g.visible = true; decide(n); } }
  else if (n.state === 'talk') { const p = n.partner; if (!p || S.t > n.until) { endChat(n); rest(n, 'idle', rnd(.5, 2)); } else { n.yaw = lerpA(n.yaw, Math.atan2(p.x - n.x, p.z - n.z), Math.min(1, dt * 4)); if (n.turn && S.rt > n.lineAt) { const i = n.si || 0; if (i < n.script.length) { S.onSay(n, n.script[i], 3.2); p.si = i + 1; p.turn = true; n.turn = false; p.lineAt = S.rt + 3.4; } } } n.speed = 0; }
  else if (n.state !== 'plan') { n.speed = 0; if (S.t > n.until) decide(n); }
  // body
  const g = n.body.g, d = Math.hypot(n.x - P.cx, n.z - P.cz); n.d = d; const vis = d < 100 && !(d > 55 && n.y > .1 && P.y < 3) && !(d > 22 && Math.abs(n.y - P.y) > 2.6); g.visible = vis && n.state !== 'off' && n.state !== 'away'; if (!g.visible) return; g.position.set(n.x, n.y, n.z); g.rotation.y = n.yaw; n.body.lod(d); n.acc = (n.acc || 0) + dt; const every = d > 45 ? .1 : d > 25 ? .05 : 0; if (n.acc < every) return;
  let st = n.speed > .05 ? 'walk' : n.locked ? (n.sitting ? 'sit' : S.rt < (n.talkT || 0) ? 'talk' : 'idle') : n.follow ? 'idle' : n.state === 'talk' ? (n.turn ? 'idle' : 'talk') : n.state === 'plan' ? 'idle' : n.waveT > S.rt ? 'wave' : n.state === 'chess' ? 'sit' : n.state === 'run' ? 'walk' : n.state; n.body.animate(Math.min(.1, n.acc), st, n.state === 'run' && !n.locked ? 3.1 : n.speed, { look, swing: n.swing, low: n.seat && /court|plaza/.test(n.seat.t) }); n.acc = 0;
}
function walk(n, dt, sp, follow) {
  const w = n.path?.[n.pi]; if (!w) { n.speed = 0; return true; } let dx = w[0] - n.x, dz = w[1] - n.z, d = Math.hypot(dx, dz); if (d < (n.pi === n.path.length - 1 ? .18 : .4)) { n.pi++; return n.pi >= n.path.length; } dx /= d; dz /= d;
  // sidestep others
  for (const o of S.npcs) { if (o === n || o.state === 'off' || o.sitting || Math.abs(o.y - n.y) > 1) continue; const ox = n.x - o.x, oz = n.z - o.z, od = ox * ox + oz * oz; if (od < .8 && od > .0001) { const q = Math.sqrt(od), k = (.9 - q) * .9; dx += (ox / q) * k - dz * .25; dz += (oz / q) * k + dx * .25; } } const P = S.player, px = n.x - P.x, pz = n.z - P.z, pd = Math.hypot(px, pz); if (!follow && pd < .85 && pd > .01 && Math.abs(P.y - n.y) < 1.5) { dx += px / pd * .9 - dz * .5; dz += pz / pd * .9 + dx * .5; }
  const m = Math.hypot(dx, dz) || 1; n.speed += (sp - n.speed) * Math.min(1, dt * 5); const ox = n.x, oz = n.z; n.x += dx / m * n.speed * dt; n.z += dz / m * n.speed * dt; const nc = ci(n.x, n.z); if (n.y < 1.2 && !cost[nc] && cost[ci(ox, oz)] || n.y > 1.2 && !follow) { n.x = ox + (w[0] - ox) / d * n.speed * dt; n.z = oz + (w[1] - oz) / d * n.speed * dt; }
  n.y += (floorAt(n.x, n.z, n.y + .3) - n.y) * Math.min(1, dt * 12); n.yaw = lerpA(n.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8)); n.stuck = Math.hypot(n.x - ox, n.z - oz) < .1 * n.speed * dt ? (n.stuck || 0) + dt : 0; if (n.stuck > 2) { n.stuck = 0; n.pi++; } return false;
}

// ================= talking to the player: offline conversation engine =================
export function describe(n) { return n.role === 'student' ? `${DEPTS[n.dept].name}, year ${n.year}` : n.role === 'teacher' ? `Teacher, ${n.deptName}` : n.jobName; }
export const relWord = r => r < 15 ? 'Stranger' : r < 35 ? 'Acquaintance' : r < 60 ? 'Friendly' : r < 82 ? 'Friend' : 'Close friend';
export function greet(n) {
  const nm = S.pName, h = S.hour, t = h < 12 ? 'Good morning' : h < 17 ? 'Assalam o alaikum' : 'Good evening', last = n.mem[n.mem.length - 1]; if (n.role === 'crew' && !n.met) return n.quote; if (!n.met) return pick([`${t}. I do not think we have met. I am ${n.name}.`, `Oh, hello! I am ${n.first}. New here?`, `${t}! ${n.first}, ${describe(n)}.`]);
  if (/attending|teaching/.test(n.act)) return pick(['Shh, quickly. Class is on.', 'We are in the middle of class!']); if (last && Math.random() < .6) return `${nm}! ${pick(['Last time', 'Earlier'])} ${last}. ${pick(['What is up?', 'Kya scene hai?', 'How is it going?'])}`; return n.rel > 60 ? pick([`${nm}! There you are.`, `Yaar ${nm}, sit, sit.`]) : pick([`Hey ${nm}.`, `${t}, ${nm}.`]);
}
const HIST = ['Sindh Madressatul Islam was founded on 1 September 1885 by Hassanally Effendi, first in a building near Bolton Market.', 'The foundation stone of the Main Building was laid in November 1887 by Lord Dufferin, the Viceroy, and it was completed in 1890.', 'Quaid-e-Azam Muhammad Ali Jinnah studied here between 1887 and 1892.', 'The library building went up in 1898 as the residence of the Principal.', 'Talpur House dates from 1901. Khairpur House and Hassanally House came a few years later as hostels.', 'It became a college in 1943 and a chartered university in 2012.', 'James Strachan, who worked for Karachi Municipality, is credited with the design.'];
HIST[0] = 'Sindh Madressatul Islam was founded on 1 September 1885 by Hassanally Effendi.';
export { HIST };
export function topics(n) { const t = []; if (n.role === 'crew' && (n.job === 'canteen' || n.job === 'cafe')) t.push(['buy', n.job === 'cafe' ? 'Order something' : 'What is on the menu?']); if (n.role === 'crew' && n.job === 'admin' && !S.flags?.card) t.push(['card', 'I need my student card']); t.push(['doing', 'What are you up to?'], ['about', 'Tell me about yourself']); if (n.role !== 'crew') t.push(['class', n.role === 'teacher' ? 'Any advice for class?' : 'How are classes going?']); t.push(['news', 'Any campus news?'], ['history', 'Tell me about this place'], ['where', 'Where should I go now?']); if (n.role === 'student' && n.rel > 28 && !/attending/.test(n.act)) t.push([n.follow ? 'stop' : 'follow', n.follow ? 'You can go now, thanks' : 'Come walk with me']); if (n.rel > 45 && n.role === 'student') t.push(['deep', 'How are you really doing?']); t.push(['joke', 'Tell me something funny']); return t; }
export function reply(n, k) {
  const up = v => { n.rel = Math.max(0, Math.min(100, n.rel + v)); }; const seen = n.asked ||= {}; const again = seen[k] === S.day; seen[k] = S.day; if (!again) up(k === 'deep' ? 7 : 4);
  const h = S.hour, sl = SLOTS.findIndex(s => s[0] > h), nx = n.dept && sl >= 0 ? classFor(n.dept, sl) : null;
  switch (k) {
    case 'doing': return { say: `Right now I am ${n.act}. ${n.needs.hunger > .6 ? 'Honestly I am starving, thinking about the canteen.' : nx ? `Then I have ${nx.name} at ${fmt(SLOTS[sl][0])} in ${ROOMS[nx.room][0]}.` : n.role === 'crew' ? 'Same as every day, and I still like it.' : 'Nothing else today, for once.'}` };
    case 'about': n.mem.push(`you asked about ${n.role === 'student' ? n.hobby : 'my work'}`); return { say: n.role === 'student' ? `${n.first}, ${describe(n)}. People call me ${n.trait}. When I am free it is always ${n.hobby}. My spot is ${placeName(n.fav)}.` : `${n.name}. ${describe(n)}. ${n.quote}` };
    case 'class': return { say: n.role === 'teacher' ? pick([n.quote, 'Sit in the front row for one week and see what happens.', 'Ask the question. Ten others have the same one.']) : nx ? `Next is ${nx.name}, ${fmt(SLOTS[sl][0])}, ${ROOMS[nx.room][0]}. ${pick(['Come along, the teacher is good.', 'I have half the notes. Someone else has the other half.', 'I am surviving.'])}` : 'Done for today. My brain is on power saving mode.' };
    case 'news': { const g = n.gossip.filter(x => !x.startsWith(n.first)); const ev = S.events.find(e => e.to > h); if (g.length && Math.random() < .65) return { say: `You did not hear it from me, but ${g[g.length - 1]}.` }; return { say: ev ? `There is a ${ev.name} at ${placeName(ev.where)}, ${fmt(ev.from)}. Half the campus will be there.` : 'Quiet day. Suspiciously quiet.' }; }
    case 'history': { const f = n.job === 'curator' ? HIST[(n.hi = ((n.hi ?? -1) + 1) % HIST.length)] : pick(HIST); return { say: f + pick([' Not bad for a place to eat samosas.', ' I think about that sometimes.', '']) }; }
    case 'where': { const p = pick(['court', 'libin', 'canteen', 'museum', 'fountain', 'cafe', 'talpur', 'ground', 'acad_in']); return { say: `Try ${placeName(p)}. ${{ court: 'Best shade on campus.', libin: 'Ground floor, read by the windows.', canteen: 'Get the samosa before one o clock.', museum: 'Walk slowly, read the panels.', fountain: 'Good for photos in the evening, right in front of the Main Building.', cafe: 'Strong coffee, weak WiFi.', talpur: 'Go up to it from the round benches and look at the doorway.', ground: 'Someone always needs one more player.', acad_in: 'The labs are on both sides.' }[p]}`, goto: p }; }
    case 'follow': up(2); n.follow = true; n.followTo = S.t + 1.2; leaveSeat(n); if (n.partner) endChat(n); n.mem.push('we walked around campus together'); return { say: pick(['Chalo, lead the way.', 'Sure, I have some time.', 'Only if we pass the canteen.']) };
    case 'stop': n.follow = false; n.state = 'idle'; n.until = 0; return { say: 'Theek hai, see you!' };
    case 'deep': n.mem.push('you checked how I was really doing'); return { say: n.needs.energy < .55 ? 'Tired, honestly. Travel, assignments, home. But talking helps. Thanks for asking.' : pick([`Better than last semester. ${n.hobby[0].toUpperCase() + n.hobby.slice(1)} keeps me sane.`, 'I worry about jobs after this. Everyone does, nobody says it.', 'Good, actually. This place grows on you.']) };
    case 'joke': return { say: pick([n.quote, 'Why did the student bring a ladder? To reach a higher CGPA.', 'Our group project has five members. Two of them are Google and Stack Overflow.', 'I asked for an extension. They gave me a cable.', 'The lift is not slow. It is thinking.']) };
  }
  return { say: 'Hmm.' };
}
