import * as THREE from '../vendor/three.module.min.js';

// Builds merged, vertex-coloured box geometry with baked soft shading,
// so every blocky model is one draw call per animated part.
const FACES = [
  // normal, 4 corners (unit cube -0.5..0.5), shade
  { n: [1, 0, 0], c: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], s: 0.88 },
  { n: [-1, 0, 0], c: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], s: 0.84 },
  { n: [0, 1, 0], c: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], s: 1.0 },
  { n: [0, -1, 0], c: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], s: 0.62 },
  { n: [0, 0, 1], c: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], s: 0.94 },
  { n: [0, 0, -1], c: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], s: 0.8 },
];
const _c = new THREE.Color();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();

const _top = new THREE.Color(), _p = new THREE.Vector3();
const AX = [-1, 1];
export class BoxBuilder {
  // opts.round: corner radius as a fraction of the box's smallest side (0 = sharp boxes)
  constructor(opts = {}) { this.pos = []; this.nor = []; this.col = []; this.uv = []; this.idx = []; this.n = 0; this.round = opts.round || 0; }

  // color: hex number. o: { rx, ry, rz, top (hex), ao (0..1 bottom darkening), round (absolute radius, 0 = sharp) }
  box(cx, cy, cz, sx, sy, sz, color, o = {}) {
    const minS = Math.min(sx, sy, sz);
    let r = o.round !== undefined ? o.round : (this.round && minS > 0.14 && !o.flat ? minS * this.round : 0);
    if (r > 0) return this.rbox(cx, cy, cz, sx, sy, sz, color, o, Math.min(r, minS * 0.45));
    const rot = o.rx || o.ry || o.rz;
    if (rot) { _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e); }
    const ao = o.ao ?? 0.18;
    for (let f = 0; f < 6; f++) {
      const face = FACES[f];
      const base = this.n;
      const col = f === 2 && o.top !== undefined ? o.top : f === 3 && o.bottom !== undefined ? o.bottom : color;
      _c.setHex(col);
      if (!o.flat) _c.multiplyScalar(face.s);
      _n.set(face.n[0], face.n[1], face.n[2]);
      if (rot) _n.applyQuaternion(_q);
      for (let k = 0; k < 4; k++) {
        const cc = face.c[k];
        _v.set(cc[0] * sx * 0.5, cc[1] * sy * 0.5, cc[2] * sz * 0.5);
        if (rot) _v.applyQuaternion(_q);
        this.pos.push(_v.x + cx, _v.y + cy, _v.z + cz);
        this.nor.push(_n.x, _n.y, _n.z);
        const shade = cc[1] < 0 && f !== 2 && f !== 3 ? 1 - ao : 1;
        this.col.push(_c.r * shade, _c.g * shade, _c.b * shade);
        this.uv.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0);
      }
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      this.n += 4;
    }
    return this;
  }

  // Box with smooth bevelled edges: a 3x3 quad grid per face whose rim is pulled onto the corner radius.
  rbox(cx, cy, cz, sx, sy, sz, color, o, r) {
    const rot = o.rx || o.ry || o.rz;
    if (rot) { _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e); }
    const ao = o.ao ?? 0.18;
    const hs = [sx / 2, sy / 2, sz / 2];
    const grid = hs.map(h => [-h, -h + r, h - r, h]);
    _c.setHex(color); _top.setHex(o.top !== undefined ? o.top : color);
    const bot = o.bottom !== undefined ? new THREE.Color(o.bottom) : _c;
    for (let axis = 0; axis < 3; axis++) for (const sgn of AX) {
      const ua = (axis + 1) % 3, va = (axis + 2) % 3;
      const base = this.n;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const p = [0, 0, 0];
        p[axis] = sgn * hs[axis]; p[ua] = grid[ua][i]; p[va] = grid[va][j];
        const inner = p.map((v, k) => Math.max(-(hs[k] - r), Math.min(hs[k] - r, v)));
        let dx = p[0] - inner[0], dy = p[1] - inner[1], dz = p[2] - inner[2];
        const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
        _p.set(inner[0] + dx * r, inner[1] + dy * r, inner[2] + dz * r);
        _n.set(dx, dy, dz);
        // baked light: blend of the face shades by normal direction
        const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz), sum = ax + ay + az;
        let shade = (ax * (dx > 0 ? 0.88 : 0.84) + ay * (dy > 0 ? 1 : 0.62) + az * (dz > 0 ? 0.94 : 0.8)) / sum;
        if (o.flat) shade = 1;
        const side = 1 - ay;
        const k = Math.max(0, Math.min(1, (hs[1] - _p.y) / (2 * hs[1])));
        shade *= 1 - ao * side * k * k;
        const src = dy > 0.6 ? _top : dy < -0.6 ? bot : _c;
        if (rot) { _p.applyQuaternion(_q); _n.applyQuaternion(_q); }
        this.pos.push(_p.x + cx, _p.y + cy, _p.z + cz);
        this.nor.push(_n.x, _n.y, _n.z);
        this.col.push(src.r * shade, src.g * shade, src.b * shade);
        this.uv.push(i / 3, j / 3);
      }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const a = base + j * 4 + i, b = a + 1, c = a + 5, d = a + 4;
        // keep outward winding for both signs
        if (sgn > 0) this.idx.push(a, b, c, a, c, d); else this.idx.push(a, c, b, a, d, c);
      }
      this.n += 16;
    }
    return this;
  }

  get empty() { return this.n === 0; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

export const shadeHex = (hex, k) => {
  _c.setHex(hex).multiplyScalar(k);
  return _c.getHex();
};
export const mixHex = (a, b, t) => {
  const ca = new THREE.Color(a), cb = new THREE.Color(b);
  return ca.lerp(cb, t).getHex();
};
