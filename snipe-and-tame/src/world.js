import * as THREE from '../vendor/three.module.min.js';
import { ZONES, ZONE_LEN } from './config.js';
import { BoxBuilder, shadeHex, mixHex } from './blocks.js';
import { MAT } from './models.js';
import { fbm, clamp, smooth, lerp, seeded, fmt } from './util.js';
import { studTexture, sideTexture, signTexture, updateSign, waterTexture, ringTexture } from './textures.js';
import { S } from './state.js';
import { camFade } from './camfade.js';

export const C = 3;              // terrain cell size
const NZONES = ZONES.length;
const NORTH = NZONES * ZONE_LEN;            // far end of the last biome
export const BASE_SOUTH = -142;             // home island reaches this far south (farms live here)
const X0 = -60, Z0 = -150, NX = 40, NZ = Math.ceil((NORTH + 12 - Z0) / C);
//            meadow forest canyon tundra volcano lagoon grotto bamboo candy thunder prism bog cogwork cloud nebula
const BASES = [4, 5, 6, 8, 7, 3, 6, 8, 6, 7, 9, 3, 7, 10, 8];
export const BOUNDS = { x: 52, zMin: BASE_SOUTH, zMax: NORTH + 2 };
// warp stones: one in every biome and one at home
export const WARPS = [{ zone: -1, x: 30, z: -6 }];
for (let k = 0; k < NZONES; k++) WARPS.push({ zone: k, x: -12, z: k * ZONE_LEN + 11 });
export const WATER_Y = 1.2;

export const SHELTERS = [];
for (let k = 0; k < NZONES; k++) {
  const z0 = k * ZONE_LEN;
  SHELTERS.push({ x: k % 2 ? 15 : -15, z: z0 + 24, zone: k }, { x: k % 2 ? -15 : 15, z: z0 + 58, zone: k });
}
export const GATE_HALF = 5.5; // half-width of gateway opening

export const W = {
  h: new Float32Array(NX * NZ), flag: new Uint8Array(NX * NZ),
  colliders: [], grid: new Map(), gates: [], shelterMeshes: [], warps: WARPS, warpRings: [],
  lavaMat: null, waterMesh: null, sky: null, clouds: null, sun: null, hemi: null,
  groups: [], far: 420, flash: 0, flashT: 4, bogMesh: null,
};
const FLAG = { none: 0, lava: 1, water: 2, path: 3, sand: 4, base: 5 };

export function zoneIndexAt(z) { return z < 0 ? -1 : Math.min(NZONES - 1, Math.floor(z / ZONE_LEN)); }
function baseAt(z) {
  if (z < 0) return 4;
  for (let k = 1; k < ZONES.length; k++) {
    const g = k * ZONE_LEN;
    if (z < g - 7) return BASES[k - 1];
    if (z < g + 7) return lerp(BASES[k - 1], BASES[k], smooth((z - (g - 7)) / 14));
  }
  return BASES[ZONES.length - 1];
}

function rawHeight(x, z) {
  const ax = Math.abs(x);
  const b = baseAt(z);
  let h, flag = FLAG.none;
  if (z < 0) { h = 4; flag = FLAG.base; }
  else {
    const k = zoneIndexAt(z);
    let t;
    if (k === 0) t = b + (fbm(x / 22, z / 22, 1) - 0.45) * 6;
    else if (k === 1) t = b + (fbm(x / 17, z / 17, 3) - 0.45) * 8;
    else if (k === 2) {
      const n = fbm(x / 24, z / 24, 5);
      t = b + (n > 0.6 ? 7 + (n > 0.7 ? 5 : 0) : (n - 0.5) * 3);
    } else if (k === 3) t = b + Math.pow(ax / 52, 2) * 15 + (fbm(x / 14, z / 14, 7) - 0.5) * 5;
    else if (k === 4) {
      t = b + (fbm(x / 15, z / 15, 9) - 0.5) * 6;
      if (fbm(x / 11, z / 11, 11) > 0.64 && ax > 10) { t = b - 2; flag = FLAG.lava; }
    } else if (k === 5) {            // lagoon: low sandy islets between shallow pools
      t = b + (fbm(x / 16, z / 16, 13) - 0.42) * 5;
      if (fbm(x / 12, z / 12, 14) > 0.6 && ax > 10) t = 0;
    } else if (k === 6) {            // grotto: cave walls rise at both sides
      t = b + (fbm(x / 13, z / 13, 15) - 0.5) * 5 + Math.pow(Math.max(0, ax - 30) / 22, 2) * 26;
    } else if (k === 7) {            // bamboo highlands: stepped terraces
      t = b - 3 + Math.floor(fbm(x / 20, z / 20, 16) * 5) * 2.2;
    } else if (k === 8) {            // candy hills: round rolling bumps
      t = b + Math.sin(x / 9) * Math.cos(z / 11) * 3 + (fbm(x / 18, z / 18, 17) - 0.5) * 3;
    } else if (k === 9) {            // thunder steppe: flat with tall mesas
      const n = fbm(x / 18, z / 18, 18);
      t = b + (n > 0.63 ? 9 : (n - 0.5) * 2);
    } else if (k === 10) {           // prism plateau: crystal shelves
      const n = fbm(x / 16, z / 16, 19);
      t = b + (n > 0.62 ? 5 + (n > 0.7 ? 3 : 0) : (n - 0.5) * 3);
    } else if (k === 11) {           // murkmire bog: low mud with murky pools
      t = b + (fbm(x / 12, z / 12, 20) - 0.5) * 3;
      if (fbm(x / 10, z / 10, 21) > 0.58 && ax > 9) t = 0;
    } else if (k === 12) {           // cogwork ruins: raised brass platforms on a grid
      t = b + (fbm(x / 14, z / 14, 22) - 0.5) * 3;
      const gx = Math.floor((x + 120) / 12), gz = Math.floor(z / 12);
      if ((gx + gz) % 3 === 0 && fbm(gx, gz, 23) > 0.45 && ax > 12) t = b + 4;
    } else if (k === 13) {           // cloudtop isles: soft white rises
      t = b + (fbm(x / 14, z / 14, 24) - 0.45) * 6;
    } else {                         // starfall nebula: rough dark ground
      t = b + (fbm(x / 12, z / 12, 25) - 0.5) * 7;
    }
    const p = smooth(clamp((ax - 5) / 9, 0, 1));
    h = lerp(b, t, p);
    if (ax < 6) flag = FLAG.path;
    // flatten around gates and shelters
    for (let g = 1; g < NZONES; g++) if (Math.abs(z - g * ZONE_LEN) < 5 && ax < 12) h = b;
    for (const w of WARPS) if (Math.abs(x - w.x) < 5 && Math.abs(z - w.z) < 5) { h = b; if (flag === FLAG.lava) flag = FLAG.none; }
    for (const s of SHELTERS) if (Math.abs(x - s.x) < 8 && Math.abs(z - s.z) < 8) { h = b; if (flag === FLAG.lava) flag = FLAG.none; }
  }
  // island edges
  const e = Math.min(clamp((57 - ax) / 6, 0, 1), clamp((z - BASE_SOUTH + 6) / 6, 0, 1));
  if (e < 1) { h = lerp(-5, h, smooth(e)); if (flag !== FLAG.lava) flag = FLAG.sand; }
  if (z > NORTH + 4) h += (z - NORTH - 4) * 1.8;
  h = Math.round(h);
  if (h < 2 && flag !== FLAG.lava) flag = h < 1.5 ? FLAG.water : FLAG.sand;
  return [h, flag];
}

const cellIndex = (x, z) => {
  const i = Math.floor((x - X0) / C), j = Math.floor((z - Z0) / C);
  if (i < 0 || j < 0 || i >= NX || j >= NZ) return -1;
  return j * NX + i;
};
export function terrainH(x, z) { const c = cellIndex(x, z); return c < 0 ? -5 : W.h[c]; }
export function terrainFlag(x, z) { const c = cellIndex(x, z); return c < 0 ? FLAG.water : W.flag[c]; }
export function isLava(x, z) { return terrainFlag(x, z) === FLAG.lava; }
export function isWalkableCell(x, z) {
  const f = terrainFlag(x, z);
  return f !== FLAG.lava && f !== FLAG.water && Math.abs(x) < BOUNDS.x && z > BOUNDS.zMin && z < BOUNDS.zMax;
}

// ---------- colliders ----------
const GRID = 8;
export function addCollider(minX, minY, minZ, maxX, maxY, maxZ, opts = {}) {
  const c = { min: [minX, minY, minZ], max: [maxX, maxY, maxZ], solid: opts.solid !== false, shots: opts.shots !== false, tag: opts.tag || '', on: true };
  W.colliders.push(c);
  for (let gx = Math.floor(minX / GRID); gx <= Math.floor(maxX / GRID); gx++)
    for (let gz = Math.floor(minZ / GRID); gz <= Math.floor(maxZ / GRID); gz++) {
      const k = gx * 1000 + gz;
      let arr = W.grid.get(k); if (!arr) W.grid.set(k, arr = []);
      arr.push(c);
    }
  return c;
}
const _seen = new Set();
export function collidersNear(x, z, r, out = []) {
  out.length = 0; _seen.clear();
  for (let gx = Math.floor((x - r) / GRID); gx <= Math.floor((x + r) / GRID); gx++)
    for (let gz = Math.floor((z - r) / GRID); gz <= Math.floor((z + r) / GRID); gz++) {
      const arr = W.grid.get(gx * 1000 + gz); if (!arr) continue;
      for (const c of arr) if (c.on && !_seen.has(c)) { _seen.add(c); out.push(c); }
    }
  return out;
}
const _near = [];
// Highest walkable surface under (x,z) that the feet can reach (step-up tolerance).
export function groundAt(x, z, footY, r = 0) {
  let g = terrainH(x, z);
  for (const c of collidersNear(x, z, r + 0.1, _near)) {
    if (!c.solid) continue;
    if (x + r > c.min[0] && x - r < c.max[0] && z + r > c.min[2] && z - r < c.max[2] && c.max[1] <= footY + 1.3 && c.max[1] > g) g = c.max[1];
  }
  return g;
}

// segment vs world: returns t in [0,1] of first hit or -1
const _p = new THREE.Vector3();
export function segmentHitWorld(a, b, maxStep = 0.7, solidOnly = false) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz);
  let best = -1;
  const steps = Math.max(1, Math.ceil(len / maxStep));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t;
    if (y < terrainH(x, z) || (y < WATER_Y && !isWalkableCell(x, z))) { best = t; break; }
  }
  // colliders
  const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
  for (const c of collidersNear(mx, mz, len / 2 + 1, _near)) {
    if (!c.shots || (solidOnly && !c.solid)) continue;
    const t = segAabb(a, dx, dy, dz, c);
    if (t >= 0 && (best < 0 || t < best)) best = t;
  }
  return best;
}
function segAabb(a, dx, dy, dz, c) {
  let tmin = 0, tmax = 1;
  const o = [a.x, a.y, a.z], d = [dx, dy, dz];
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-9) { if (o[k] < c.min[k] || o[k] > c.max[k]) return -1; continue; }
    let t1 = (c.min[k] - o[k]) / d[k], t2 = (c.max[k] - o[k]) / d[k];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  return tmin;
}

// ---------- palettes ----------
// One row per biome: path, ground A/B (mixed by noise), cliff side, and a "high ground" colour.
const BIOME = [
  { path: 0xd8b47a, a: 0x6fc24c, b: 0x86d65c, side: 0x8a5a3a },
  { path: 0xcfa66a, a: 0x56a83e, b: 0x4c9a38, side: 0x6a4a30 },
  { path: 0xd2b07c, a: 0xe0a85c, b: 0xeab86e, side: 0xb85c34, high: [5, 0xc8683a, 0xd9804a] },
  { path: 0xbfa06e, a: 0xf4fbff, b: 0xe4f4ff, side: 0x8fa6bf, high: [6, 0xffffff, 0xffffff] },
  { path: 0xc8c0b8, a: 0x4a3c3e, b: 0x5a4a4a, side: 0x2a2224 },
  { path: 0xf6e2b0, a: 0xf1dca0, b: 0x9ad8a0, side: 0xd9c08a },                                // lagoon
  { path: 0x8a7aa8, a: 0x3a2a5a, b: 0x4a3a6e, side: 0x2a1f40, high: [6, 0x5a4a7a, 0x6a5a8a] },   // grotto
  { path: 0xc8b088, a: 0x7cc95a, b: 0x9ad86a, side: 0x7a6a4a },                                // bamboo
  { path: 0xffffff, a: 0xffb6dc, b: 0xffd0e8, side: 0x7a4a32 },                                // candy
  { path: 0xb8a888, a: 0xc8b86a, b: 0xb0a058, side: 0x6a5a4a, high: [6, 0x7a6a5a, 0x8a7a6a] },   // thunder
  { path: 0xf0ecff, a: 0xd8d0f8, b: 0xc8e8ff, side: 0x9a90c8, high: [4, 0xf8f0ff, 0xe0f8ff] },   // prism
  { path: 0x8a7a5a, a: 0x4a5a32, b: 0x5a6a3a, side: 0x3a3424 },                                // bog
  { path: 0xb8a890, a: 0x9a8a72, b: 0x8a7a62, side: 0x5a4a3a, high: [3, 0xc8943a, 0xb8843a] },   // cogwork
  { path: 0xfff6d8, a: 0xffffff, b: 0xe8f0ff, side: 0xc8d4e8 },                                // cloud
  { path: 0x5a4a8a, a: 0x1e1638, b: 0x2a2048, side: 0x140e26 },                                // nebula
];

function cellTopColor(i, j, h, flag) {
  const x = X0 + (i + 0.5) * C, z = Z0 + (j + 0.5) * C;
  const k = zoneIndexAt(z);
  const n = fbm(x / 9, z / 9, 21);
  if (flag === FLAG.base) {
    // home island: stone plaza and walkways, grass everywhere else (farms sit on the grass)
    const stone = z > -15 || Math.abs(x) < 4 || (Math.abs(z + 72) < 4) || (Math.abs(z + 108) < 3) || (z < -137);
    if (stone) return ((i + j) % 2 ? 0xa7b0ba : 0x9aa3ad);
    return mixHex(0x6fc24c, 0x86d65c, n);
  }
  if (flag === FLAG.sand || flag === FLAG.water) return k === 11 ? 0x5a4a32 : k === 14 ? 0x2a2048 : 0xf1dca0;
  const zk = Math.max(0, k);
  const bi = BIOME[zk];
  if (flag === FLAG.path) return mixHex(bi.path, 0xffffff, n * 0.15);
  const b = BASES[zk];
  if (bi.high && h > b + bi.high[0]) return (h % 2 ? bi.high[1] : bi.high[2]);
  if (zk === 4 && fbm(x / 6, z / 6, 31) > 0.62) return 0x6a5450;
  if (zk === 14 && fbm(x / 5, z / 5, 33) > 0.66) return 0x8a5aff;              // glowing star veins
  if (zk === 8 && fbm(x / 7, z / 7, 34) > 0.64) return 0xfff4fa;               // icing patches
  if (zk === 6 && fbm(x / 6, z / 6, 35) > 0.68) return 0x5a3a8a;
  return mixHex(bi.a, bi.b, n);
}

// ---------- build ----------
export function generateHeights() {
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const [h, f] = rawHeight(X0 + (i + 0.5) * C, Z0 + (j + 0.5) * C);
    W.h[j * NX + i] = h; W.flag[j * NX + i] = f;
  }
}

// Each biome (and the home island) is its own group, so far-away biomes can be hidden.
export function zoneGroup(zone) { return W.groups[zone + 1]; }
function buildTerrain(scene, q) {
  const stud = q.studs ? studTexture(q.aniso) : null;
  const topMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: stud });
  const sideMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: sideTexture() });
  W.lavaMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
  let top, side, lava, cur = -2;
  const flush = () => {
    if (cur < -1) return;
    const grp = zoneGroup(cur);
    const tm = new THREE.Mesh(top.build(true), topMat); tm.receiveShadow = true;
    const sm = new THREE.Mesh(side.build(false), sideMat); sm.receiveShadow = true;
    grp.add(tm, sm);
    if (lava.k) grp.add(new THREE.Mesh(lava.build(false), W.lavaMat));
  };
  for (let j = 0; j < NZ; j++) {
    const zk = zoneIndexAt(Z0 + j * C + 1);
    if (zk !== cur) { flush(); cur = zk; top = new BoxBuilderLite(); side = new BoxBuilderLite(); lava = new BoxBuilderLite(); }
    for (let i = 0; i < NX; i++) {
    const idx = j * NX + i, h = W.h[idx], f = W.flag[idx];
    const x0 = X0 + i * C, z0 = Z0 + j * C, x1 = x0 + C, z1 = z0 + C;
    const col = cellTopColor(i, j, h, f);
    if (f === FLAG.lava) lava.quadTop(x0, z0, x1, z1, h + 0.6, 0xff7a1f);
    else top.quadTop(x0, z0, x1, z1, h, col);
    const bz = Math.max(0, zk);
    const sideCol = f === FLAG.base ? 0x7a828c : f === FLAG.sand || f === FLAG.water ? (bz === 11 ? 0x4a3a2a : bz === 14 ? 0x1a1430 : 0xd9c08a) : (bz === 2 && h > BASES[2] + 5 ? 0xb85c34 : BIOME[bz].side);
    const lip = f === FLAG.base || f === FLAG.sand || f === FLAG.water || f === FLAG.path ? sideCol : shadeHex(col, 0.85);
    const nb = [[i + 1, j, 'px'], [i - 1, j, 'nx'], [i, j + 1, 'pz'], [i, j - 1, 'nz']];
    for (const [ni, nj, dir] of nb) {
      const nh = ni < 0 || nj < 0 || ni >= NX || nj >= NZ ? -6 : W.h[nj * NX + ni];
      if (nh >= h) continue;
      const lipB = Math.max(nh, h - 0.5);
      side.quadSide(dir, x0, z0, x1, z1, lipB, h, lip, 1);
      if (lipB > nh) side.quadSide(dir, x0, z0, x1, z1, nh, lipB, sideCol, 0.92);
    }
    }
  }
  flush();
}

// Lightweight quad builder for terrain (top faces get world-space stud UVs).
class BoxBuilderLite {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.k = 0; }
  _quad(v, nrm, col, uv) {
    const cc = new THREE.Color(col);
    for (let q = 0; q < 4; q++) {
      this.p.push(...v[q]); this.n.push(...nrm); this.c.push(cc.r, cc.g, cc.b); this.u.push(...uv[q]);
    }
    const b = this.k; this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.k += 4;
  }
  quadTop(x0, z0, x1, z1, y, col) {
    this._quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], col, [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]);
  }
  quadSide(dir, x0, z0, x1, z1, yb, yt, col, k) {
    const c = shadeHex(col, k * (dir === 'px' || dir === 'nx' ? 0.86 : dir === 'pz' ? 0.94 : 0.78));
    let v, n, len;
    if (dir === 'px') { v = [[x1, yb, z1], [x1, yb, z0], [x1, yt, z0], [x1, yt, z1]]; n = [1, 0, 0]; len = C; }
    if (dir === 'nx') { v = [[x0, yb, z0], [x0, yb, z1], [x0, yt, z1], [x0, yt, z0]]; n = [-1, 0, 0]; len = C; }
    if (dir === 'pz') { v = [[x0, yb, z1], [x1, yb, z1], [x1, yt, z1], [x0, yt, z1]]; n = [0, 0, 1]; len = C; }
    if (dir === 'nz') { v = [[x1, yb, z0], [x0, yb, z0], [x0, yt, z0], [x1, yt, z0]]; n = [0, 0, -1]; len = C; }
    this._quad(v, n, c, [[0, yb], [len / 3, yb], [len / 3, yt], [0, yt]]);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.k > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- props ----------
const PROP = {};
function propGeo(name, fn) { if (!PROP[name]) { const b = new BoxBuilder({ round: 0.16 }); const g = new BoxBuilder(); fn(b, g); PROP[name] = { std: b.build(), glow: g.empty ? null : g.build() }; } return PROP[name]; }
const props = {
  // Trees are built about 3x the player's height so the woods feel like woods.
  oak: (b) => {
    b.box(0, 0.6, 0, 2.6, 1.2, 2.6, 0x7a4e2c);                              // root flare
    b.box(0, 5, 0, 1.8, 10, 1.8, 0x8a5a32, { top: 0x9a6a3a });
    b.box(1.3, 8.4, 0, 2.6, 0.9, 0.9, 0x8a5a32, { rz: 0.5 });                // branch
    b.box(-1.1, 9.4, 0.4, 2.2, 0.8, 0.8, 0x8a5a32, { rz: -0.55 });
    b.box(0, 12.2, 0, 10, 5.4, 10, 0x5cb845, { top: 0x7fd35a, bottom: 0x3f8a33 });
    b.box(2.8, 11, 2.2, 5.4, 4, 5.4, 0x55ad40, { top: 0x74c955, bottom: 0x3f8a33 });
    b.box(-3, 11.6, -1.8, 5, 3.8, 5, 0x62bd49, { top: 0x84d860, bottom: 0x3f8a33 });
    b.box(0.4, 15.6, -0.3, 6.6, 3.4, 6.6, 0x6cc450, { top: 0x8fe06a });
    b.box(-0.5, 17.6, 0.4, 3.4, 1.8, 3.4, 0x7ad35c, { top: 0x9ae874 });
  },
  blossom: (b) => {
    b.box(0, 0.5, 0, 2.2, 1, 2.2, 0x7a4e2c);
    b.box(0, 4.5, 0, 1.5, 9, 1.5, 0x8a5a32, { top: 0x9a6a3a });
    b.box(-1.2, 7.6, 0, 2.4, 0.8, 0.8, 0x8a5a32, { rz: -0.5 });
    b.box(0, 11, 0, 9.2, 4.6, 9.2, 0xffa8c8, { top: 0xffc6dc, bottom: 0xe888ac });
    b.box(-2.6, 10.2, 1.8, 4.6, 3.4, 4.6, 0xff9cc0, { top: 0xffbcd6, bottom: 0xe888ac });
    b.box(0.2, 14.2, 0, 6, 2.8, 6, 0xffb8d2, { top: 0xffd6e6 });
    b.box(0, 16, 0.2, 3, 1.4, 3, 0xffc8dc, { top: 0xffe2ee });
  },
  pine: (b) => {
    b.box(0, 0.5, 0, 2, 1, 2, 0x5a3820);
    b.box(0, 5, 0, 1.6, 10, 1.6, 0x6a4226, { top: 0x7a5236 });
    [[11, 6.2], [9, 9.6], [7, 12.8], [5, 15.8], [3, 18.6], [1.4, 20.8]].forEach(([w, y]) => b.box(0, y, 0, w, 3, w, 0x2f7a3a, { top: 0x3f9448, bottom: 0x24602d }));
  },
  shroom: (b) => {
    b.box(0, 0.6, 0, 3.4, 1.2, 3.4, 0xe9dfc8);
    b.box(0, 5, 0, 2.6, 10, 2.6, 0xf3ead8, { top: 0xfaf4e6 });
    b.box(0, 7.4, 0, 3.6, 0.5, 3.6, 0xfff8ec);                               // ring
    b.box(0, 11, 0, 11, 2.8, 11, 0xe84a4a, { top: 0xf05a5a, bottom: 0xf6e6d6 });
    b.box(0, 12.9, 0, 7.4, 1.6, 7.4, 0xf05a5a, { top: 0xff6a6a });
    for (const [x, z, w] of [[-2.6, 1.6, 1.4], [2.4, -2.2, 1.2], [0.6, 3.4, 1], [-3.4, -2.8, 1.1], [3.6, 2.4, 1.3], [0, -0.4, 1.6]]) b.box(x, Math.abs(x) + Math.abs(z) < 3 ? 13.75 : 12.45, z, w, 0.3, w, 0xffffff, { round: 0.1 });
  },
  cactus: (b) => {
    b.box(0, 5.5, 0, 2.6, 11, 2.6, 0x4f9a42, { top: 0x6fbf5a });
    b.box(2.6, 5.4, 0, 3, 1.6, 1.6, 0x4f9a42); b.box(3.4, 7.6, 0, 1.7, 4.4, 1.7, 0x4f9a42, { top: 0xff7aa8 });
    b.box(-2.4, 7.4, 0, 2.6, 1.6, 1.6, 0x4f9a42); b.box(-3.1, 9.2, 0, 1.6, 3.6, 1.6, 0x4f9a42, { top: 0xffe35a });
    for (let y = 1.5; y < 10.5; y += 2) b.box(1.32, y, 0, 0.1, 0.5, 0.12, 0xf2ead8, { flat: true });
  },
  deadtree: (b) => {
    b.box(0, 0.5, 0, 2, 1, 2, 0x4a3426);
    b.box(0, 6, 0, 1.6, 12, 1.6, 0x5a4030, { top: 0x6a5040 });
    b.box(2, 9, 0, 4.2, 0.9, 0.9, 0x5a4030, { rz: 0.5 });
    b.box(-1.8, 7.2, 0.3, 3.8, 0.9, 0.9, 0x5a4030, { rz: -0.6 });
    b.box(0.5, 12.8, 0, 0.9, 3.4, 0.9, 0x5a4030, { rz: 0.3 });
    b.box(-0.8, 11.6, 0, 0.7, 2.4, 0.7, 0x5a4030, { rz: -0.5 });
  },
  snowpine: (b) => {
    b.box(0, 0.5, 0, 2, 1, 2, 0x5a3c2a);
    b.box(0, 5, 0, 1.6, 10, 1.6, 0x6a4a36, { top: 0x7a5a46 });
    [[11, 6.2], [9, 9.6], [7, 12.8], [5, 15.8], [3, 18.6]].forEach(([w, y]) => { b.box(0, y, 0, w, 3, w, 0x2f6a4a, { top: 0xf4fbff, bottom: 0x24553a }); b.box(0, y + 1.45, 0, w * 0.9, 0.6, w * 0.9, 0xf4fbff); });
    b.box(0, 20.8, 0, 1.6, 1.8, 1.6, 0xf4fbff);
  },
  crystal: (b, g) => {
    b.box(0, 0.8, 0, 5, 1.6, 5, 0x6a7a90, { top: 0x8090a8 });
    g.box(0, 5, 0, 2, 9, 2, 0x8ff0ff, { flat: true, ao: 0, round: 0.3 });
    g.box(2, 3.2, 0.6, 1.3, 5.4, 1.3, 0xbff8ff, { flat: true, ao: 0, rz: -0.3, round: 0.2 });
    g.box(-1.8, 2.8, -0.8, 1.3, 4.4, 1.3, 0x6fe0ff, { flat: true, ao: 0, rz: 0.35, round: 0.2 });
  },
  embercrystal: (b, g) => {
    b.box(0, 0.8, 0, 5, 1.6, 5, 0x2a2224, { top: 0x3a3234 });
    g.box(0, 4.6, 0, 2, 8, 2, 0xff7a2a, { flat: true, ao: 0, round: 0.3 });
    g.box(2, 3, 0.6, 1.3, 5, 1.3, 0xffc24a, { flat: true, ao: 0, rz: -0.3, round: 0.2 });
  },
  rock: (b) => {
    b.box(0, 1.8, 0, 6.4, 3.6, 5.4, 0x9198a3, { top: 0xaab1bb });
    b.box(1.6, 4, -0.6, 3.8, 2, 3.4, 0x868d98, { top: 0xa2a9b3 });
    b.box(-1.2, 3.8, 1.2, 2.6, 0.5, 2.4, 0x6fb84e, { top: 0x86d064 });           // moss
  },
  redrock: (b) => {
    b.box(0, 3, 0, 7, 6, 6.4, 0xc8683a, { top: 0xe08a52 });
    b.box(-1.2, 7, 0.6, 4.4, 2.6, 4.2, 0xb85c34, { top: 0xd9804a });
    b.box(0, 2, 0, 7.4, 0.5, 6.8, 0xa85030);                                   // strata line
    b.box(0, 4.6, 0, 7.2, 0.4, 6.6, 0xe08a52);
  },
  basalt: (b, g) => {
    b.box(0, 2.6, 0, 5.4, 5.2, 5.4, 0x34303a, { top: 0x44404a });
    b.box(1.8, 5.6, 1.2, 2, 2, 2, 0x3a3640, { top: 0x4a4650 });
    g.box(1.2, 2.8, 2.72, 0.4, 3.4, 0.04, 0xff7a2a, { flat: true, ao: 0 });
    g.box(-1.4, 1.6, 2.72, 0.3, 2, 0.04, 0xffa24a, { flat: true, ao: 0 });
  },
  bush: (b) => {
    b.box(0, 1.3, 0, 3.6, 2.6, 3.4, 0x4fa83c, { top: 0x6cc450, bottom: 0x3a7a2c });
    b.box(1.3, 1, 1, 2.2, 2, 2.2, 0x58b244, { top: 0x74cc56 });
    b.box(-1.2, 1.1, -0.8, 2.4, 2.2, 2.2, 0x4a9e38, { top: 0x68bd4a });
    for (const [x, y, z] of [[0.6, 2.62, 0.4], [-0.9, 2.3, -0.2], [1.5, 2.05, 1.1]]) b.box(x, y, z, 0.36, 0.22, 0.36, 0xff5f6f, { round: 0.1 });
  },
  log: (b) => {
    b.box(0, 0.9, 0, 7, 1.8, 1.8, 0x7a4e2c, { top: 0x8a5e3a });
    b.box(3.52, 0.9, 0, 0.06, 1.5, 1.5, 0xd9b27a, { flat: true });
    b.box(-3.52, 0.9, 0, 0.06, 1.5, 1.5, 0xd9b27a, { flat: true });
    b.box(-1, 1.85, 0.2, 2.4, 0.3, 1.2, 0x6fb84e, { top: 0x86d064 });
    b.box(1.6, 1.9, -0.2, 0.3, 0.6, 0.3, 0xf3ead8); b.box(1.6, 2.25, -0.2, 0.8, 0.25, 0.8, 0xe84a4a);
  },
  cliff: (b) => {
    b.box(0, 7, 0, 10, 14, 9, 0x8a8f98, { top: 0x6fb84e, bottom: 0x6a6f78 });
    b.box(3, 10, 2, 6, 10, 6, 0x9198a3, { top: 0x7fc45a });
    b.box(-3.4, 4, -2, 5, 8, 6, 0x7f848d, { top: 0x6fb84e });
  },
  flowerA: (b) => { b.box(0, 0.35, 0, 0.12, 0.7, 0.12, 0x3f8a33); b.box(0, 0.8, 0, 0.42, 0.3, 0.42, 0xffe35a, { top: 0xfff09a }); },
  flowerB: (b) => { b.box(0, 0.3, 0, 0.12, 0.6, 0.12, 0x3f8a33); b.box(0, 0.7, 0, 0.42, 0.3, 0.42, 0xff7eb6, { top: 0xffa8cf }); },
  flowerC: (b) => { b.box(0, 0.4, 0, 0.12, 0.8, 0.12, 0x3f8a33); b.box(0, 0.9, 0, 0.4, 0.3, 0.4, 0x8fd0ff, { top: 0xc0e6ff }); },
  tuft: (b) => { b.box(-0.2, 0.3, 0, 0.14, 0.6, 0.14, 0x5aae3e, { rz: 0.3 }); b.box(0.15, 0.35, 0.1, 0.14, 0.7, 0.14, 0x6cc04a, { rz: -0.25 }); b.box(0, 0.25, -0.15, 0.14, 0.5, 0.14, 0x4f9f3a); },
  smallshroom: (b) => { b.box(0, 0.3, 0, 0.25, 0.6, 0.25, 0xf3ead8); b.box(0, 0.7, 0, 0.8, 0.3, 0.8, 0xb65cff, { top: 0xc87aff }); },
  bones: (b) => { b.box(0, 0.15, 0, 2, 0.3, 0.3, 0xf2ead8); b.box(0.9, 0.2, 0, 0.4, 0.4, 0.6, 0xf2ead8); b.box(-0.9, 0.2, 0, 0.4, 0.4, 0.6, 0xf2ead8); },
  snowlump: (b) => { b.box(0, 0.4, 0, 1.8, 0.8, 1.4, 0xffffff); b.box(0.3, 0.9, 0, 0.9, 0.4, 0.8, 0xffffff); },
  // ---------- expansion biome props ----------
  palm: (b) => {
    b.box(0, 0.5, 0, 2, 1, 2, 0x9a7048);
    for (let i = 0; i < 6; i++) b.box(i * 0.25, 1.5 + i * 1.9, 0, 1.3 - i * 0.06, 1.9, 1.3 - i * 0.06, i % 2 ? 0xb08050 : 0xa07448, { top: 0xc49a68 });
    const tx = 1.25, ty = 12.6;
    for (let k = 0; k < 6; k++) { const a = k * 1.047; b.box(tx + Math.cos(a) * 2.6, ty - 0.4, Math.sin(a) * 2.6, 5.4, 0.35, 1.6, 0x4fb84a, { ry: -a, rz: 0.25, top: 0x6fd35a }); }
    b.box(tx, ty, 0, 1.8, 0.9, 1.8, 0x5fc44f);
    for (const [x, z] of [[0.5, 0.5], [-0.5, 0.3], [0.1, -0.6]]) b.box(tx + x, ty - 0.9, z, 0.6, 0.6, 0.6, 0x8a5a32);
  },
  coral: (b, g) => {
    b.box(0, 0.5, 0, 4, 1, 3.4, 0xe8d4a8);
    for (const [x, z, h, c] of [[-1, 0.4, 4.5, 0xff6f91], [0.9, -0.3, 5.6, 0xff9a5a], [0.1, 1, 3.2, 0xb65cff], [1.4, 0.9, 2.6, 0xff6f91]]) {
      b.box(x, h / 2 + 0.6, z, 0.7, h, 0.7, c, { top: shadeHex(c, 1.15) });
      b.box(x + 0.6, h * 0.6, z, 1.2, 0.5, 0.5, c);
      b.box(x + 1.1, h * 0.75, z, 0.5, 1.4, 0.5, c);
      g.box(x, h + 0.75, z, 0.4, 0.4, 0.4, 0xfff0f4, { round: 0.2 });
    }
  },
  bigshell: (b) => {
    b.box(0, 1.6, 0, 6, 3.2, 5, 0xffd6c8, { top: 0xffe8de });
    for (let i = -2; i <= 2; i++) b.box(i * 1.1, 1.8, 0.1, 0.35, 3.3, 5.1, 0xff9aa8, { rz: i * 0.12 });
    b.box(0, 0.4, 2.4, 3, 0.8, 0.6, 0xfff4ee);
  },
  starfish: (b) => { for (let k = 0; k < 5; k++) b.box(Math.cos(k * 1.2566) * 0.5, 0.12, Math.sin(k * 1.2566) * 0.5, 1, 0.2, 0.36, 0xff7a4a, { ry: -k * 1.2566, top: 0xffa06a }); },
  glowshroom: (b, g) => {
    b.box(0, 0.5, 0, 2.6, 1, 2.6, 0x3a2a5a);
    b.box(0, 5, 0, 1.6, 10, 1.6, 0xd8c8f8, { top: 0xe8dcff });
    g.box(0, 10.6, 0, 9, 2.2, 9, 0x9a4dff, { round: 0.5 });
    g.box(0, 12, 0, 6, 1.4, 6, 0xb68aff, { round: 0.4 });
    for (const [x, z] of [[-2.6, 2.2], [2.8, -1.4], [0.4, 3.4], [-3, -2.4]]) g.box(x, 9.3, z, 0.4, 1.2, 0.4, 0x6bffe9);
  },
  stalagmite: (b) => {
    b.box(0, 3, 0, 3.4, 6, 3.4, 0x5a4a7a, { top: 0x6a5a8a });
    b.box(0.3, 7.5, 0.2, 2.2, 3, 2.2, 0x6a5a8a);
    b.box(0.5, 10, 0.3, 1.2, 2, 1.2, 0x7a6a9a);
    b.box(-1.8, 1.8, -1, 1.6, 3.6, 1.6, 0x5a4a7a);
  },
  tinyglow: (b, g) => { b.box(0, 0.3, 0, 0.2, 0.6, 0.2, 0xd8c8f8); g.box(0, 0.7, 0, 0.7, 0.3, 0.7, 0x6bffe9); },
  bamboo: (b) => {
    for (const [x, z, h] of [[0, 0, 16], [1.3, 0.6, 13], [-1, 1, 14.5], [0.5, -1.2, 11]]) {
      for (let y = 0; y < h; y += 2) b.box(x, y + 1, z, 0.75, 2, 0.75, y % 4 ? 0x7cc95a : 0x6ab848, { top: 0x9ad86a, round: 0.1 });
      b.box(x + 0.8, h - 1, z, 1.8, 0.2, 0.7, 0x5fbf4a, { rz: 0.3 });
      b.box(x - 0.7, h - 3, z + 0.3, 1.6, 0.2, 0.6, 0x5fbf4a, { rz: -0.3 });
    }
  },
  stonelantern: (b, g) => {
    b.box(0, 0.3, 0, 2.2, 0.6, 2.2, 0x9a9aa4);
    b.box(0, 1.8, 0, 0.8, 2.6, 0.8, 0xa8a8b0);
    b.box(0, 3.4, 0, 1.8, 0.4, 1.8, 0x9a9aa4);
    g.box(0, 4.1, 0, 1.1, 1, 1.1, 0xffd27a);
    b.box(0, 4.9, 0, 2.4, 0.5, 2.4, 0x8a8a94, { top: 0x9a9aa4 });
    b.box(0, 5.4, 0, 0.6, 0.5, 0.6, 0x8a8a94);
  },
  fern: (b) => { for (let k = 0; k < 5; k++) b.box(Math.cos(k * 1.256) * 0.5, 0.4, Math.sin(k * 1.256) * 0.5, 1.4, 0.12, 0.4, 0x4f9a3a, { ry: -k * 1.256, rz: 0.4 }); },
  lollipop: (b) => {
    b.box(0, 5, 0, 0.7, 10, 0.7, 0xffffff);
    b.box(0, 11.5, 0, 7, 7, 1.4, 0xff5ad5, { round: 0.6 });
    b.box(0, 11.5, 0, 5, 5, 1.5, 0xffffff, { round: 0.5 });
    b.box(0, 11.5, 0, 3, 3, 1.6, 0x8a5aff, { round: 0.4 });
    b.box(0, 11.5, 0, 1.2, 1.2, 1.7, 0xffe14a, { round: 0.3 });
  },
  gumdrop: (b) => {
    b.box(0, 2, 0, 5, 4, 5, 0x6ee36a, { top: 0x9af08a, round: 0.8 });
    b.box(0, 4.6, 0, 3, 1.4, 3, 0x6ee36a, { round: 0.6 });
    for (const [x, z] of [[1.5, 2.5], [-2, 1.2], [0.4, -2.5]]) b.box(x, 3, z, 0.4, 0.4, 0.2, 0xffffff, { flat: true });
  },
  candycane: (b) => {
    for (let y = 0; y < 10; y += 1) b.box(0, y + 0.5, 0, 1, 1, 1, y % 2 ? 0xffffff : 0xff3a5a, { round: 0.2 });
    for (let k = 1; k <= 4; k++) { const a = k * Math.PI / 4; b.box(1.6 - 1.6 * Math.cos(a), 9.5 + 1.6 * Math.sin(a), 0, 1, 1, 1, k % 2 ? 0xffffff : 0xff3a5a, { round: 0.2 }); }
    b.box(3.2, 9.2, 0, 1, 1, 1, 0xff3a5a, { round: 0.2 });
  },
  sprinkle: (b) => { b.box(0, 0.12, 0, 0.9, 0.24, 0.3, 0xff5a8a, { ry: 0.6 }); b.box(0.6, 0.12, 0.4, 0.9, 0.24, 0.3, 0x6ad8ff, { ry: -0.4 }); },
  tesla: (b, g) => {
    b.box(0, 2, 0, 4.6, 4, 4.2, 0x5a5a6a, { top: 0x6a6a7a });
    b.box(0.4, 5.6, 0.2, 2, 3.2, 2, 0x4a4a5a);
    g.box(0.4, 8.2, 0.2, 1, 2.2, 1, 0xffe14a, { round: 0.3 });
    g.box(-1.6, 4.4, 1.6, 0.5, 1.6, 0.5, 0xfff6a8);
    g.box(1.8, 4.2, -1.4, 0.5, 1.2, 0.5, 0x6ad8ff);
  },
  drygrass: (b) => { b.box(-0.2, 0.4, 0, 0.14, 0.8, 0.14, 0xc8b86a, { rz: 0.3 }); b.box(0.15, 0.45, 0.1, 0.14, 0.9, 0.14, 0xb8a85a, { rz: -0.25 }); },
  rainbowcrystal: (b, g) => {
    b.box(0, 0.8, 0, 5, 1.6, 5, 0xc8c0e8, { top: 0xd8d0f8 });
    g.box(0, 5.4, 0, 2, 9.6, 2, 0xff9ae0, { round: 0.3 });
    g.box(1.9, 3.6, 0.6, 1.3, 5.6, 1.3, 0x9ae8ff, { rz: -0.3, round: 0.2 });
    g.box(-1.8, 3.2, -0.8, 1.3, 4.6, 1.3, 0xfff59a, { rz: 0.35, round: 0.2 });
    g.box(0.2, 2.6, 1.9, 1.1, 3.4, 1.1, 0xb6ff9a, { rx: 0.4, round: 0.2 });
  },
  shard: (b, g) => { g.box(0, 0.6, 0, 0.4, 1.2, 0.4, 0xbff0ff, { rz: 0.3 }); },
  willow: (b) => {
    b.box(0, 0.6, 0, 2.6, 1.2, 2.6, 0x4a3a2a);
    b.box(0, 5, 0, 1.8, 10, 1.8, 0x5a4a32, { top: 0x6a5a3a });
    b.box(0, 11, 0, 11, 3, 11, 0x5a7a3a, { top: 0x6a8a4a, bottom: 0x4a6a2a });
    for (let k = 0; k < 10; k++) { const a = k * 0.628; b.box(Math.cos(a) * 4.8, 7.4, Math.sin(a) * 4.8, 0.7, 6, 0.7, k % 2 ? 0x5a7a3a : 0x6a8a3a); }
  },
  cattail: (b) => { b.box(0, 1, 0, 0.12, 2, 0.12, 0x4a6a2a); b.box(0, 2.2, 0, 0.3, 0.8, 0.3, 0x6a4a2a); b.box(0.4, 0.8, 0.2, 0.12, 1.6, 0.12, 0x4a6a2a, { rz: -0.2 }); },
  stump: (b) => { b.box(0, 1.2, 0, 3.4, 2.4, 3.4, 0x4a3a2a, { top: 0x8a6a4a }); b.box(0, 2.45, 0, 2.6, 0.1, 2.6, 0x6a8a3a); },
  gear: (b) => {
    b.box(0, 0.6, 0, 3, 1.2, 3, 0x6a5a4a);
    b.box(0, 6, 0, 1, 9, 9, 0xc8943a, { top: 0xd8a44a, round: 0.3 });
    for (let k = 0; k < 4; k++) b.box(0, 6, 0, 1.1, 11, 1.6, 0xb8843a, { rx: k * 0.785 });
    b.box(0, 6, 0, 1.3, 2.4, 2.4, 0x5a4a3a);
  },
  pipe: (b) => {
    b.box(-2.5, 3, 0, 1.6, 6, 1.6, 0x8a7a6a, { top: 0x9a8a7a });
    b.box(0, 6, 0, 6.6, 1.6, 1.6, 0x8a7a6a);
    b.box(2.5, 3, 0, 1.6, 6, 1.6, 0x8a7a6a);
    for (const x of [-2.5, 2.5]) b.box(x, 1, 0, 2, 0.5, 2, 0xc8943a);
    b.box(0, 6, 0, 1, 2, 2, 0xc8943a);
  },
  boiler: (b, g) => {
    b.box(0, 3, 0, 5, 6, 5, 0xa87a3a, { top: 0xb88a4a, round: 0.6 });
    b.box(0, 7, 0, 1.2, 3, 1.2, 0x5a4a3a);
    for (const y of [1.2, 3, 4.8]) b.box(0, y, 0, 5.2, 0.35, 5.2, 0x6a5a4a);
    g.box(0, 2.6, 2.6, 1.6, 1.2, 0.1, 0xff9a3a);
  },
  cloudpuff: (b) => {
    b.box(0, 1.6, 0, 7, 3.2, 5.5, 0xffffff, { bottom: 0xe4ecf8, round: 0.8 });
    b.box(2, 3.2, 0.5, 4, 2.4, 3.6, 0xffffff, { round: 0.6 });
    b.box(-2, 2.8, -0.4, 3.6, 2.2, 3.2, 0xffffff, { round: 0.6 });
  },
  pillar: (b) => {
    b.box(0, 0.5, 0, 3.4, 1, 3.4, 0xf0ecf4);
    b.box(0, 6, 0, 2.2, 10, 2.2, 0xfaf8ff, { top: 0xffffff });
    for (const x of [-0.9, 0, 0.9]) b.box(x, 6, 1.12, 0.2, 10, 0.06, 0xe4e0ec, { flat: true });
    b.box(0, 11.4, 0, 3.4, 0.8, 3.4, 0xf0ecf4);
    b.box(0, 12.2, 0, 2.6, 0.8, 2.6, 0xffd24a);
  },
  starcrystal: (b, g) => {
    b.box(0, 0.8, 0, 5, 1.6, 5, 0x2a1a4a, { top: 0x3a2a5a });
    g.box(0, 5, 0, 2, 9, 2, 0x7a8aff, { round: 0.3 });
    g.box(2, 3.2, 0.6, 1.3, 5.4, 1.3, 0xff9af0, { rz: -0.3, round: 0.2 });
    g.box(-1.8, 2.8, -0.8, 1.3, 4.4, 1.3, 0xbff8ff, { rz: 0.35, round: 0.2 });
  },
  meteor: (b, g) => {
    b.box(0, 2, 0, 6, 4, 5.4, 0x3a3044, { top: 0x4a4054, round: 0.6 });
    b.box(1.2, 4.4, -0.4, 3, 2, 3, 0x2a2034);
    g.box(-1.4, 2.6, 2.72, 1, 1.4, 0.1, 0x7a8aff);
    g.box(1.6, 1.4, 2.72, 0.8, 0.6, 0.1, 0xff9af0);
  },
  scrap: (b) => {
    b.box(0, 0.15, 0, 1.6, 0.3, 1.6, 0xb8843a, { round: 0.1 });
    for (let k = 0; k < 4; k++) b.box(0, 0.15, 0, 2.1, 0.26, 0.5, 0xa8743a, { ry: k * 0.785 });
    b.box(1.4, 0.2, 0.6, 0.9, 0.4, 0.4, 0x8a7a6a);
  },
  alienplant: (b, g) => {
    b.box(0, 1.5, 0, 0.4, 3, 0.4, 0x3a2a6a);
    b.box(0.6, 1.2, 0.2, 0.3, 2.4, 0.3, 0x3a2a6a, { rz: -0.3 });
    g.box(0, 3.2, 0, 0.8, 0.8, 0.8, 0x6bffe9, { round: 0.3 });
    g.box(1, 2.4, 0.2, 0.6, 0.6, 0.6, 0xff9af0, { round: 0.3 });
  },
};

function scatter(scene, rng, list, q) {
  // list: { name, count, zones:[k], solid, minX, shadow, scale:[a,b] }
  const groups = {};
  const occupied = [];
  const tryPos = (zone, minAbsX, edge) => {
    for (let a = 0; a < 20; a++) {
      const x = edge ? (rng() < 0.5 ? -1 : 1) * (47 + rng() * 6) : (rng() * 2 - 1) * 50;
      const z = zone * ZONE_LEN + 6 + rng() * (ZONE_LEN - 12);
      if (Math.abs(x) < minAbsX) continue;
      if (!edge && (!isWalkableCell(x, z) || terrainFlag(x, z) === FLAG.sand)) continue;
      if (edge && terrainH(x, z) < WATER_Y) continue;
      if (SHELTERS.some(s => Math.abs(s.x - x) < 11 && Math.abs(s.z - z) < 11)) continue;
      if (Math.abs(z - zone * ZONE_LEN) < 8) continue; // keep gateways clear
      return [x, z];
    }
    return null;
  };
  for (const item of list) {
    for (const zone of item.zones) for (let n = 0; n < item.count; n++) {
      const arr = groups[item.name + '@' + zone] ||= { item, zone, mats: [] };
      const pos = tryPos(zone, item.minX ?? 9, item.edge);
      if (!pos) continue;
      const [x, z] = pos;
      const sp = item.space || 5;
      if (item.solid && occupied.some(o => Math.abs(o[0] - x) < Math.max(sp, o[2]) && Math.abs(o[1] - z) < Math.max(sp, o[2]))) continue;
      const s = item.scale ? lerp(item.scale[0], item.scale[1], rng()) : 1;
      const y = terrainH(x, z);
      const quarter = Math.floor(rng() * 4);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), quarter * Math.PI / 2 + (item.solid ? 0 : rng())), new THREE.Vector3(s, s, s));
      arr.mats.push(m);
      if (item.solid) {
        occupied.push([x, z, sp]);
        const r = (item.trunk || 0.7) * s;
        const rz = (item.trunkZ || item.trunk || 0.7) * s;
        // logs lie along x or z depending on the 90-degree turn they got
        const turned = !!item.trunkZ && quarter % 2 === 1;
        const hx = turned ? rz : r, hz = turned ? r : rz;
        addCollider(x - hx, y - 1, z - hz, x + hx, y + (item.trunkH || 6) * s, z + hz, { tag: 'tree' });
        if (item.canopy) { const cr = item.canopy * s; addCollider(x - cr, y + item.canopyY * s, z - cr, x + cr, y + (item.canopyTop || item.canopyY + 9) * s, z + cr, { solid: false, tag: 'canopy' }); }
      }
    }
  }
  for (const k in groups) {
    const { item, zone, mats } = groups[k];
    if (!mats.length) continue;
    const pg = propGeo(item.name, props[item.name]);
    const grp = zoneGroup(zone);
    const im = new THREE.InstancedMesh(pg.std, MAT.std, mats.length);
    mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.computeBoundingSphere();
    im.castShadow = !!item.solid && q.shadows; im.receiveShadow = q.shadows;
    grp.add(im);
    if (pg.glow) { const gm = new THREE.InstancedMesh(pg.glow, MAT.glow, mats.length); mats.forEach((m, i) => gm.setMatrixAt(i, m)); gm.computeBoundingSphere(); grp.add(gm); }
  }
}

function buildGates(scene) {
  const wall = new BoxBuilder();
  for (let g = 1; g < NZONES; g++) {
    const z = g * ZONE_LEN;
    const b = BASES[g];
    for (let x = -60; x < 60; x += 3) {
      const cx = x + 1.5;
      if (Math.abs(cx) < GATE_HALF + 1) continue;
      let hmax = -5;
      for (let dz = -3; dz <= 3; dz += 3) hmax = Math.max(hmax, terrainH(cx, z + dz));
      if (hmax < 0) continue;
      const top = Math.max(b + 9, hmax + 5);
      const yb = hmax - 3;
      const stone = (Math.floor(cx / 3) % 2) ? 0x8f8a9a : 0x9c97a8;
      wall.box(cx, (yb + top) / 2, z, 3, top - yb, 2.4, stone, { top: 0xb4afc0 });
      if (Math.floor(cx / 3) % 2 === 0) wall.box(cx, top + 0.6, z, 3, 1.2, 2.4, 0x9c97a8, { top: 0xb4afc0 });
      addCollider(cx - 1.5, yb, z - 1.2, cx + 1.5, top + 1.2, z + 1.2, { tag: 'wall' });
    }
    // arch
    const top = b + 11;
    for (const s of [-1, 1]) {
      wall.box(s * (GATE_HALF + 1), b + 5.5, z, 2.4, 11, 3.4, 0x7a748a, { top: 0x9a94aa });
      addCollider(s * (GATE_HALF + 1) - 1.2, b - 1, z - 1.7, s * (GATE_HALF + 1) + 1.2, top + 2, z + 1.7, { tag: 'wall' });
    }
    wall.box(0, top, z, GATE_HALF * 2 + 4.6, 2.2, 3.6, 0x7a748a, { top: 0x9a94aa });
    addCollider(-GATE_HALF - 2.3, top - 1.1, z - 1.8, GATE_HALF + 2.3, top + 1.1, z + 1.8, { tag: 'wall' });
    // sign + barrier
    const zone = ZONES[g];
    const tex = signTexture([[zone.name.toUpperCase(), 64, '#fff'], ['Unlock: ' + fmt(zone.cost) + ' coins', 44, '#ffe35a']]);
    const signMat = new THREE.MeshBasicMaterial({ map: tex, color: tex ? 0xffffff : 0x2b2350 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), signMat);
    sign.position.set(0, top + 3.6, z - 1.9); sign.rotation.y = Math.PI;
    const sign2 = sign.clone(); sign2.position.z = z + 1.9; sign2.rotation.y = 0;
    const barMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { t: { value: 0 }, col: { value: new THREE.Color(0x7ad8ff) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float t; uniform vec3 col; varying vec2 vUv;
        void main(){ vec2 g = floor(vUv*vec2(12.,10.)); float c = fract(sin(dot(g, vec2(12.9898,78.233))+floor(t*3.))*43758.5);
          float lines = smoothstep(0.92,1.,fract(vUv.y*10.-t*0.8));
          float edge = smoothstep(0.85,1.,abs(vUv.x*2.-1.)) + smoothstep(0.85,1.,abs(vUv.y*2.-1.));
          float a = 0.18 + c*0.12 + lines*0.35 + edge*0.5; gl_FragColor = vec4(col + lines*0.3, a); }`,
    });
    const barrier = new THREE.Mesh(new THREE.PlaneGeometry(GATE_HALF * 2, 11), barMat);
    barrier.position.set(0, b + 5.5, z);
    const col = addCollider(-GATE_HALF, b - 2, z - 0.6, GATE_HALF, top, z + 0.6, { tag: 'barrier' });
    scene.add(sign, sign2, barrier);
    camFade(sign, sign2);
    W.gates.push({ zone: g, z, y: b, barrier, barMat, collider: col, tex, signMat, sign, sign2, open: false });
  }
  // north cliff wall (invisible) and edge walls
  addCollider(-60, -10, NORTH + 3, 60, 60, NORTH + 6, { tag: 'edge' });
  const m = new THREE.Mesh(wall.build(), MAT.std); m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
}

export function refreshGates() {
  for (const gt of W.gates) {
    const open = S.zones > gt.zone;
    gt.collider.on = !open;
    gt.barrier.visible = !open;
    if (open !== gt.open || !gt.drawn) {
      gt.open = open; gt.drawn = true;
      const zone = ZONES[gt.zone];
      updateSign(gt.tex, open ? [[zone.name.toUpperCase(), 64, '#fff'], ['Rarer pals ahead', 40, '#bff0ff']] : [[zone.name.toUpperCase(), 64, '#fff'], ['Unlock: ' + fmt(zone.cost) + ' coins', 44, '#ffe35a']], open ? '#2a5a3a' : '#2b2350');
    }
  }
}

function buildShelters(scene) {
  const b = new BoxBuilder();
  const ringTex = ringTexture();
  for (const s of SHELTERS) {
    const y = terrainH(s.x, s.z);
    b.box(s.x, y + 0.15, s.z, 10, 0.3, 10, 0x6a7488, { top: 0x7d889c });
    for (const [dx, dz] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) {
      b.box(s.x + dx, y + 3, s.z + dz, 1.1, 6, 1.1, 0xe8e4d8);
      addCollider(s.x + dx - 0.55, y, s.z + dz - 0.55, s.x + dx + 0.55, y + 6, s.z + dz + 0.55, { tag: 'pillar' });
    }
    b.box(s.x, y + 6.5, s.z, 11.5, 1.2, 11.5, 0x3fa7ff, { top: 0x5ab8ff });
    b.box(s.x, y + 7.6, s.z, 7.5, 1, 7.5, 0x3fa7ff, { top: 0x7ac8ff });
    b.box(s.x, y + 8.4, s.z, 3, 0.8, 3, 0xffe35a, { top: 0xfff09a });
    addCollider(s.x - 5.75, y + 5.9, s.z - 5.75, s.x + 5.75, y + 8.8, s.z + 5.75, { tag: 'roof' });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: ringTex, color: 0x6bffe9, transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(s.x, y + 0.34, s.z);
    scene.add(ring);
    const tex = signTexture([['STORM SHELTER', 56, '#bff8ff']], '#1f4a7a', 512, 96);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.3), new THREE.MeshBasicMaterial({ map: tex, color: tex ? 0xffffff : 0x1f4a7a }));
    sign.position.set(s.x, y + 6.5, s.z + (s.x > 0 ? 0 : 0)); sign.position.x += s.x > 0 ? -5.8 : 5.8; sign.rotation.y = s.x > 0 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(sign); camFade(sign);
    s.y = y; s.ring = ring;
    W.shelterMeshes.push(ring);
  }
  const m = new THREE.Mesh(b.build(), MAT.std); m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
}
export function inShelter(p) {
  for (const s of SHELTERS) if (Math.abs(p.x - s.x) < 5 && Math.abs(p.z - s.z) < 5) return s;
  return null;
}
export function nearestShelter(p) {
  let best = null, bd = Infinity;
  for (const s of SHELTERS) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < bd) { bd = d; best = s; } }
  return best;
}

function buildSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3d8fe8) }, hor: { value: new THREE.Color(0xbfe6ff) }, sunDir: { value: new THREE.Vector3(0.4, 0.6, 0.5).normalize() }, stars: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform float stars; varying vec3 vP;
      void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h,0.6));
        float s = max(dot(vP, sunDir),0.); c += vec3(1.,0.95,0.8)*(pow(s,350.)*1.2 + pow(s,12.)*0.18)*(1.-stars*0.8);
        if (stars > 0.01) { vec3 g = floor(vP*260.); float r = fract(sin(dot(g, vec3(12.9898,78.233,37.719)))*43758.5453);
          c += vec3(0.85,0.9,1.) * step(0.996, r) * stars * smoothstep(0.05, 0.4, vP.y); }
        if (vP.y < 0.) c = hor; gl_FragColor = vec4(c,1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 12), mat);
  sky.renderOrder = -1; sky.frustumCulled = false;
  scene.add(sky);
  W.sky = sky;
}

function buildClouds(scene, rng) {
  const b = new BoxBuilder();
  b.box(0, 0, 0, 14, 4, 9, 0xffffff, { bottom: 0xdfe8f2, ao: 0.1 });
  b.box(4, 2.5, 1, 8, 3, 6, 0xffffff, { ao: 0.05 });
  b.box(-4, 1.8, -1, 7, 2.6, 6, 0xffffff, { ao: 0.05 });
  const geo = b.build();
  const n = 44;
  const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x606a78 }), n);
  const data = [];
  for (let i = 0; i < n; i++) data.push({ x: rng() * 600 - 300, y: 70 + rng() * 40, z: rng() * (NORTH + 300) - 200, s: 0.8 + rng() * 1.6, v: 1 + rng() * 2 });
  W.clouds = { im, data, m: new THREE.Matrix4() };
  scene.add(im);
}

function buildWater(scene) {
  const tex = waterTexture();
  if (tex) tex.repeat.set(60, (NORTH + 700) / 1400 * 60);
  const mat = new THREE.MeshLambertMaterial({ color: 0x3ab4e8, map: tex, transparent: true, opacity: 0.88, emissive: 0x0a3050 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, NORTH + 700), mat);
  m.rotation.x = -Math.PI / 2; m.position.set(0, WATER_Y, NORTH / 2 - 50);
  m.receiveShadow = true;
  scene.add(m);
  W.waterMesh = m;
  // murky film over the bog pools
  const bog = new THREE.Mesh(new THREE.PlaneGeometry(110, ZONE_LEN), new THREE.MeshLambertMaterial({ color: 0x4a6a2a, transparent: true, opacity: 0.72, emissive: 0x16240a }));
  bog.rotation.x = -Math.PI / 2; bog.position.set(0, WATER_Y + 0.06, 11 * ZONE_LEN + ZONE_LEN / 2);
  zoneGroup(11).add(bog);
  W.bogMesh = bog;
}

function buildWarps(scene) {
  const b = new BoxBuilder(), g = new BoxBuilder();
  const ringTex = ringTexture();
  for (const w of WARPS) {
    const y = terrainH(w.x, w.z);
    w.y = y;
    b.box(w.x, y + 0.2, w.z, 5.4, 0.4, 5.4, 0x5a6478, { top: 0x6a7488 });
    b.box(w.x, y + 0.5, w.z, 4.2, 0.2, 4.2, 0x3a4458, { top: 0x2a3448 });
    for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) {
      b.box(w.x + dx, y + 1.6, w.z + dz, 0.8, 3.2, 0.8, 0x8a7aa8, { top: 0xc8b8ff });
      g.box(w.x + dx, y + 3.45, w.z + dz, 0.6, 0.5, 0.6, 0x9ae8ff, { flat: true, ao: 0 });
      addCollider(w.x + dx - 0.4, y, w.z + dz - 0.4, w.x + dx + 0.4, y + 3.2, w.z + dz + 0.4, { tag: 'warp' });
    }
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: ringTex, color: 0xb68aff, transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(w.x, y + 0.66, w.z);
    const tex = signTexture([['WARP', 56, '#fff'], [w.zone < 0 ? 'Home' : ZONES[w.zone].name, 34, '#e0d0ff']], '#4a2f8a', 256, 128);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.4), new THREE.MeshBasicMaterial({ map: tex, color: tex ? 0xffffff : 0x4a2f8a }));
    sign.position.set(w.x, y + 4.6, w.z);
    w.sign = sign;
    const grp = w.zone < 0 ? scene : zoneGroup(w.zone);
    grp.add(ring, sign); camFade(sign);
    W.warpRings.push(ring);
  }
  scene.add(new THREE.Mesh(b.build(), MAT.std), new THREE.Mesh(g.build(), MAT.glow));
}
export function nearWarp(p) {
  for (const w of WARPS) if (Math.abs(p.x - w.x) < 2.6 && Math.abs(p.z - w.z) < 2.6) return w;
  return null;
}


export function buildWorld(scene, q) {
  generateHeights();
  W.far = q.far || 420;
  W.groups = [];
  for (let k = -1; k < NZONES; k++) {
    const grp = new THREE.Group();
    grp.userData.z0 = k < 0 ? BASE_SOUTH - 10 : k * ZONE_LEN; grp.userData.z1 = k < 0 ? 0 : (k + 1) * ZONE_LEN;
    W.groups.push(grp); scene.add(grp);
  }
  const rng = seeded(1337);
  buildSky(scene);
  buildTerrain(scene, q);
  buildWater(scene);
  buildClouds(scene, rng);
  buildGates(scene);
  buildShelters(scene);
  buildWarps(scene);
  const d = q.decor;
  scatter(scene, rng, [
    { name: 'oak', count: 12, zones: [0], solid: true, scale: [0.85, 1.25], trunk: 1.0, trunkH: 11, canopy: 5, canopyY: 9, space: 11 },
    { name: 'blossom', count: 5, zones: [0], solid: true, scale: [0.85, 1.15], trunk: 0.85, trunkH: 10, canopy: 4.6, canopyY: 8.6, space: 10 },
    { name: 'pine', count: 22, zones: [1], solid: true, scale: [0.85, 1.35], trunk: 0.9, trunkH: 10, canopy: 5.4, canopyY: 4.6, canopyTop: 21, space: 10 },
    { name: 'shroom', count: 6, zones: [1], solid: true, scale: [0.8, 1.25], trunk: 1.4, trunkH: 10, canopy: 5.4, canopyY: 9.6, space: 12 },
    { name: 'cactus', count: 14, zones: [2], solid: true, scale: [0.75, 1.25], trunk: 1.35, trunkH: 11, space: 8 },
    { name: 'redrock', count: 12, zones: [2], solid: true, scale: [0.8, 1.5], trunk: 3.4, trunkZ: 3.1, trunkH: 6, space: 10 },
    { name: 'deadtree', count: 6, zones: [2, 4], solid: true, scale: [0.85, 1.2], trunk: 0.85, trunkH: 12, space: 8 },
    { name: 'snowpine', count: 22, zones: [3], solid: true, scale: [0.85, 1.35], trunk: 0.9, trunkH: 10, canopy: 5.4, canopyY: 4.6, canopyTop: 21, space: 10 },
    { name: 'crystal', count: 10, zones: [3], solid: true, scale: [0.8, 1.4], trunk: 2.4, trunkH: 9, space: 8 },
    { name: 'embercrystal', count: 10, zones: [4], solid: true, scale: [0.8, 1.4], trunk: 2.4, trunkH: 8, space: 8 },
    { name: 'basalt', count: 14, zones: [4], solid: true, scale: [0.8, 1.5], trunk: 2.7, trunkH: 5.2, space: 8 },
    { name: 'rock', count: 9, zones: [0, 1, 3], solid: true, scale: [0.7, 1.3], trunk: 3.1, trunkZ: 2.6, trunkH: 3.6, space: 8 },
    { name: 'log', count: 4, zones: [0, 1], solid: true, scale: [0.9, 1.2], trunk: 3.5, trunkZ: 0.9, trunkH: 1.8, space: 9 },
    { name: 'bush', count: Math.round(22 * d), zones: [0, 1], minX: 6, scale: [0.7, 1.3] },
    { name: 'cliff', count: 7, zones: [0, 1, 2, 3, 4], edge: true, solid: true, scale: [0.9, 1.5], trunk: 5, trunkZ: 4.5, trunkH: 14, space: 7 },
    { name: 'pine', count: 6, zones: [1], edge: true, solid: true, scale: [1.2, 1.6], trunk: 0.9, trunkH: 10, space: 6 },
    { name: 'oak', count: 4, zones: [0], edge: true, solid: true, scale: [1.2, 1.5], trunk: 1.0, trunkH: 11, space: 8 },
    { name: 'flowerA', count: Math.round(70 * d), zones: [0], minX: 4 },
    { name: 'flowerB', count: Math.round(60 * d), zones: [0], minX: 4 },
    { name: 'flowerC', count: Math.round(36 * d), zones: [0, 1], minX: 4 },
    { name: 'tuft', count: Math.round(160 * d), zones: [0, 1], minX: 5, scale: [1, 2] },
    { name: 'smallshroom', count: Math.round(50 * d), zones: [1], minX: 6, scale: [0.9, 1.8] },
    { name: 'bones', count: Math.round(14 * d), zones: [2], minX: 6, scale: [1, 1.8] },
    { name: 'snowlump', count: Math.round(36 * d), zones: [3], minX: 6, scale: [0.9, 1.8] },
    // ---- lagoon
    { name: 'palm', count: 16, zones: [5], solid: true, scale: [0.85, 1.25], trunk: 0.8, trunkH: 12, space: 9 },
    { name: 'coral', count: 12, zones: [5], solid: true, scale: [0.8, 1.4], trunk: 2, trunkZ: 1.7, trunkH: 5, space: 8 },
    { name: 'bigshell', count: 6, zones: [5], solid: true, scale: [0.8, 1.2], trunk: 3, trunkZ: 2.5, trunkH: 3.2, space: 9 },
    { name: 'starfish', count: Math.round(40 * d), zones: [5], minX: 5, scale: [0.8, 1.6] },
    // ---- grotto
    { name: 'glowshroom', count: 14, zones: [6], solid: true, scale: [0.8, 1.3], trunk: 0.9, trunkH: 10, canopy: 4.5, canopyY: 9.4, space: 10 },
    { name: 'stalagmite', count: 16, zones: [6], solid: true, scale: [0.8, 1.5], trunk: 1.8, trunkH: 11, space: 8 },
    { name: 'tinyglow', count: Math.round(80 * d), zones: [6], minX: 5, scale: [1, 2.2] },
    // ---- bamboo
    { name: 'bamboo', count: 26, zones: [7], solid: true, scale: [0.9, 1.3], trunk: 1.6, trunkH: 15, space: 7 },
    { name: 'blossom', count: 7, zones: [7], solid: true, scale: [0.85, 1.15], trunk: 0.85, trunkH: 10, canopy: 4.6, canopyY: 8.6, space: 10 },
    { name: 'stonelantern', count: 10, zones: [7], solid: true, scale: [0.9, 1.2], trunk: 1.1, trunkH: 5.5, space: 7 },
    { name: 'fern', count: Math.round(70 * d), zones: [7], minX: 5, scale: [1, 2] },
    // ---- candy
    { name: 'lollipop', count: 14, zones: [8], solid: true, scale: [0.8, 1.3], trunk: 0.6, trunkH: 15, space: 9 },
    { name: 'gumdrop', count: 14, zones: [8], solid: true, scale: [0.7, 1.3], trunk: 2.5, trunkH: 5, space: 8 },
    { name: 'candycane', count: 12, zones: [8], solid: true, scale: [0.8, 1.3], trunk: 0.6, trunkH: 11, space: 7 },
    { name: 'sprinkle', count: Math.round(90 * d), zones: [8], minX: 5, scale: [1, 1.8] },
    // ---- thunder
    { name: 'tesla', count: 14, zones: [9], solid: true, scale: [0.8, 1.4], trunk: 2.3, trunkZ: 2.1, trunkH: 9, space: 9 },
    { name: 'deadtree', count: 6, zones: [9], solid: true, scale: [0.85, 1.2], trunk: 0.85, trunkH: 12, space: 8 },
    { name: 'drygrass', count: Math.round(120 * d), zones: [9], minX: 5, scale: [1, 2] },
    // ---- prism
    { name: 'rainbowcrystal', count: 16, zones: [10], solid: true, scale: [0.8, 1.4], trunk: 2.4, trunkH: 10, space: 8 },
    { name: 'shard', count: Math.round(70 * d), zones: [10], minX: 5, scale: [1, 2.2] },
    // ---- bog
    { name: 'willow', count: 12, zones: [11], solid: true, scale: [0.85, 1.25], trunk: 1, trunkH: 11, canopy: 5.5, canopyY: 9.4, space: 11 },
    { name: 'stump', count: 8, zones: [11], solid: true, scale: [0.8, 1.3], trunk: 1.7, trunkH: 2.5, space: 7 },
    { name: 'cattail', count: Math.round(90 * d), zones: [11], minX: 5, scale: [1, 1.8] },
    // ---- cogwork
    { name: 'gear', count: 10, zones: [12], solid: true, scale: [0.8, 1.3], trunk: 0.7, trunkZ: 4.6, trunkH: 11, space: 10 },
    { name: 'pipe', count: 10, zones: [12], solid: true, scale: [0.8, 1.2], trunk: 3.3, trunkZ: 0.8, trunkH: 7, space: 9 },
    { name: 'boiler', count: 8, zones: [12], solid: true, scale: [0.8, 1.2], trunk: 2.6, trunkH: 8.5, space: 9 },
    { name: 'scrap', count: Math.round(50 * d), zones: [12], minX: 5, scale: [0.8, 1.8] },
    { name: 'rock', count: 8, zones: [12, 9], solid: true, scale: [0.7, 1.3], trunk: 3.1, trunkZ: 2.6, trunkH: 3.6, space: 8 },
    // ---- cloud
    { name: 'cloudpuff', count: 16, zones: [13], solid: true, scale: [0.7, 1.3], trunk: 3.5, trunkZ: 2.8, trunkH: 4.2, space: 9 },
    { name: 'pillar', count: 12, zones: [13], solid: true, scale: [0.9, 1.3], trunk: 1.7, trunkH: 12.6, space: 9 },
    { name: 'flowerC', count: Math.round(40 * d), zones: [13], minX: 4 },
    // ---- nebula
    { name: 'starcrystal', count: 14, zones: [14], solid: true, scale: [0.8, 1.4], trunk: 2.4, trunkH: 9, space: 8 },
    { name: 'meteor', count: 10, zones: [14], solid: true, scale: [0.8, 1.4], trunk: 3, trunkZ: 2.7, trunkH: 5.4, space: 9 },
    { name: 'alienplant', count: Math.round(70 * d), zones: [14], minX: 5, scale: [1, 2] },
    { name: 'cliff', count: 6, zones: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14], edge: true, solid: true, scale: [0.9, 1.5], trunk: 5, trunkZ: 4.5, trunkH: 14, space: 7 },
  ], q);

  // lights
  const hemi = new THREE.HemisphereLight(0xdff2ff, 0x6a7a50, 1.15);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
  sun.position.set(40, 80, 30);
  if (q.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    const s = sun.shadow.camera; s.left = -45; s.right = 45; s.top = 45; s.bottom = -45; s.near = 10; s.far = 200;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.4;
  }
  scene.add(hemi, sun, sun.target);
  W.sun = sun; W.hemi = hemi;
  refreshGates();
}

const _skyTop = new THREE.Color(), _skyHor = new THREE.Color();
const _c2 = new THREE.Color();
export function updateWorld(dt, t, focus, scene) {
  // show only the biomes the camera can see through the fog
  for (const g of W.groups) {
    const { z0, z1 } = g.userData;
    const d = focus.z < z0 ? z0 - focus.z : focus.z > z1 ? focus.z - z1 : 0;
    g.visible = d < W.far + 30;
  }
  // sun & shadow follow the player
  if (W.sun) {
    W.sun.position.set(focus.x + 40, focus.y + 80, focus.z + 30);
    W.sun.target.position.set(focus.x, focus.y, focus.z);
  }
  // sky/fog blend by zone
  const zf = clamp(focus.z / ZONE_LEN - 0.5, 0, NZONES - 1);
  const a = Math.floor(zf), b = Math.min(NZONES - 1, a + 1), f = smooth(zf - a);
  _skyHor.setHex(ZONES[a].fog).lerp(_c2.setHex(ZONES[b].fog), f);
  _skyTop.setHex(ZONES[a].skyTop).lerp(_c2.setHex(ZONES[b].skyTop), f);
  const starA = a === 6 || a === 14 ? 1 : 0, starB = b === 6 || b === 14 ? 1 : 0;
  // lightning over the thunder steppe
  const zk = zoneIndexAt(focus.z);
  W.flash = Math.max(0, W.flash - dt * 3.5);
  if (zk === 9) { W.flashT -= dt; if (W.flashT <= 0) { W.flashT = 3 + Math.random() * 6; W.flash = 1; } }
  if (W.flash > 0) { _skyHor.lerp(_c2.setHex(0xf4f0ff), W.flash * 0.7); _skyTop.lerp(_c2.setHex(0xd8d0ff), W.flash * 0.6); }
  if (W.hemi) W.hemi.intensity = 1.15 + W.flash * 1.6 - (zk === 6 || zk === 14 ? 0.25 : 0);
  if (W.sky) { W.sky.position.copy(focus); const u = W.sky.material.uniforms; u.top.value.copy(_skyTop); u.hor.value.copy(_skyHor); u.stars.value = lerp(starA, starB, f); }
  if (scene.fog) scene.fog.color.copy(_skyHor);
  if (W.waterMesh && W.waterMesh.material.map) { W.waterMesh.material.map.offset.x = t * 0.004; W.waterMesh.material.map.offset.y = t * 0.006; }
  if (W.lavaMat) W.lavaMat.color.setHSL(0.06, 1, 0.55 + Math.sin(t * 2) * 0.08);
  if (W.clouds) {
    const { im, data, m } = W.clouds;
    for (let i = 0; i < data.length; i++) {
      const c = data[i]; c.x += c.v * dt; if (c.x > 320) c.x = -320;
      m.makeScale(c.s, c.s * 0.8, c.s); m.setPosition(c.x, c.y, c.z); im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
  }
  for (const g of W.gates) if (g.barrier.visible) g.barMat.uniforms.t.value = t;
  for (const s of SHELTERS) if (s.ring) s.ring.rotation.z = t * 0.6;
  for (const r of W.warpRings) r.rotation.z = -t * 1.4;
  if (W.bogMesh) W.bogMesh.material.opacity = 0.68 + Math.sin(t * 0.8) * 0.05;
}

export function randomSpawnPoint(zone, avoid, minDist = 25) {
  for (let a = 0; a < 40; a++) {
    const x = (Math.random() * 2 - 1) * 46;
    const z = zone * ZONE_LEN + 8 + Math.random() * (ZONE_LEN - 16);
    if (!isWalkableCell(x, z) || terrainFlag(x, z) === FLAG.sand) continue;
    if (avoid && Math.hypot(avoid.x - x, avoid.z - z) < minDist) continue;
    if (SHELTERS.some(s => Math.abs(s.x - x) < 6 && Math.abs(s.z - z) < 6)) continue;
    const h = terrainH(x, z);
    let ok = true;
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (Math.abs(terrainH(x + dx, z + dz) - h) > 2) ok = false;
    if (!ok) continue;
    if (collidersNear(x, z, 2, _near).some(c => c.solid && x > c.min[0] - 1 && x < c.max[0] + 1 && z > c.min[2] - 1 && z < c.max[2] + 1)) continue;
    return new THREE.Vector3(x, h, z);
  }
  return new THREE.Vector3(0, terrainH(0, zone * ZONE_LEN + 40), zone * ZONE_LEN + 40);
}
