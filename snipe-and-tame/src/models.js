import * as THREE from '../vendor/three.module.min.js';
import { BoxBuilder, shadeHex } from './blocks.js';
import { faceTexture } from './textures.js';

// ---------- shared materials ----------
export const MAT = {
  std: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 26, specular: 0x202020 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  rainbow: new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xff8080 }),
  diamond: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x0d2a36 }),
  gold: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a1c00 }),
};
const _hsl = new THREE.Color();
export function tickMaterials(t) {
  _hsl.setHSL((t * 0.25) % 1, 0.85, 0.62);
  MAT.rainbow.color.copy(_hsl);
  MAT.diamond.emissive.setHSL(0.52, 0.8, 0.08 + 0.05 * Math.sin(t * 3));
}

const WHITE = 0xffffff, DARK = 0x231a1e, BLUSH = 0xff8fa8;

const MUT_PAL = {
  gold: { a: 0xffc93a, b: 0xfff0a0, c: 0xd99a1a },
  diamond: { a: 0x8ff0ff, b: 0xeafeff, c: 0x4fb8ff },
  rainbow: { a: 0xf2f2f2, b: 0xffffff, c: 0xcfcfcf },
};

// A Part is a pivot with boxes expressed in model space (so authoring is easy).
class Part {
  constructor(name, px = 0, py = 0, pz = 0, parent = null) {
    this.name = name; this.p = [px, py, pz]; this.parent = parent;
    this.b = new BoxBuilder({ round: 0.24 }); this.g = new BoxBuilder();
  }
  // absolute pivot in model space
  abs() {
    if (!this.parent) return this.p;
    const q = this.parent.abs();
    return [q[0] + this.p[0], q[1] + this.p[1], q[2] + this.p[2]];
  }
  box(x, y, z, sx, sy, sz, color, o) {
    const a = this.abs();
    this.b.box(x - a[0], y - a[1], z - a[2], sx, sy, sz, color, o);
    return this;
  }
  glowBox(x, y, z, sx, sy, sz, color, o) {
    const a = this.abs();
    this.g.box(x - a[0], y - a[1], z - a[2], sx, sy, sz, color, { flat: true, ao: 0, ...o });
    return this;
  }
}

// ---------- face helpers ----------
function eyes(part, cx, cy, fz, spread, w, h, pal, glow) {
  for (const s of [-1, 1]) {
    const x = cx + s * spread;
    if (glow) {
      part.glowBox(x, cy, fz + 0.012, w, h * 0.75, 0.05, pal.eye);
      part.box(x, cy, fz + 0.002, w * 1.25, h * 0.95, 0.04, DARK);
    } else {
      part.box(x, cy, fz + 0.005, w, h, 0.05, WHITE, { ao: 0 });
      part.box(x - s * w * 0.06, cy - h * 0.08, fz + 0.02, w * 0.62, h * 0.7, 0.05, pal.eye, { ao: 0 });
      part.box(x - s * w * 0.2 + w * 0.1 * -s, cy + h * 0.2, fz + 0.035, w * 0.24, h * 0.22, 0.04, WHITE, { ao: 0, flat: true });
    }
  }
}
function blush(part, cx, cy, fz, spread, s = 1) {
  for (const k of [-1, 1]) part.box(cx + k * spread, cy, fz + 0.01, 0.1 * s, 0.045 * s, 0.03, BLUSH, { ao: 0, flat: true });
}
function mouth(part, x, y, fz, w = 0.08) {
  part.box(x, y, fz + 0.012, w, 0.025, 0.03, DARK, { ao: 0 });
}

// ---------- archetypes ----------
function buildQuad(sp, pal) {
  const tall = !!sp.tall, chunky = !!sp.chunky;
  const legH = tall ? 0.5 : 0.3;
  const w = chunky ? 0.95 : 0.72, h = chunky ? 0.62 : 0.52, d = chunky ? 1.1 : 0.95;
  const by = legH + h / 2;
  const parts = {};
  const body = parts.body = new Part('body', 0, by, 0);
  body.box(0, by, 0, w, h, d, pal.a, { top: shadeHex(pal.a, 1.06) });
  body.box(0, legH + 0.05, 0.05, w * 0.82, 0.1, d * 0.75, pal.b, { ao: 0 }); // belly
  body.box(0, by + 0.08, d / 2 + 0.01, w * 0.7, h * 0.55, 0.05, pal.b, { ao: 0 }); // chest
  // legs
  parts.legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const lx = sx * (w / 2 - 0.13), lz = sz * (d / 2 - 0.16);
    const leg = new Part('leg', lx, legH, lz);
    leg.box(lx, legH / 2 + 0.03, lz, chunky ? 0.26 : 0.2, legH + 0.06, 0.22, sp.patches ? pal.c : shadeHex(pal.a, 0.92));
    leg.box(lx, 0.04, lz + 0.02, chunky ? 0.28 : 0.22, 0.08, 0.26, sp.claws ? pal.c : pal.b, { ao: 0 });
    parts.legs.push(leg);
  }
  // head
  const hs = sp.longNeck ? 0.5 : chunky ? 0.66 : tall ? 0.56 : 0.62;
  const hp = sp.longNeck ? [0, by + h * 0.25 + 1.05, d / 2 + 0.32] : [0, by + h * 0.25, d / 2 - 0.05];
  if (sp.longNeck) for (let i = 0; i < 5; i++) // a long climbing neck, thick at the shoulders
    body.box(0, by + 0.12 + i * 0.24, d / 2 - 0.12 + i * 0.09, 0.4 - i * 0.035, 0.3, 0.36 - i * 0.03, i % 2 ? shadeHex(pal.a, 0.96) : pal.a, { top: shadeHex(pal.a, 1.05) });
  const head = parts.head = new Part('head', hp[0], hp[1], hp[2]);
  const hc = [0, hp[1] + (tall ? 0.38 : 0.2), hp[2] + hs * 0.38];
  if (tall) body.box(0, hp[1] + 0.12, hp[2] + 0.05, 0.3, 0.42, 0.3, pal.a); // neck
  head.box(hc[0], hc[1], hc[2], hs, hs * 0.92, hs * 0.9, pal.a, { top: shadeHex(pal.a, 1.06) });
  const fz = hc[2] + hs * 0.45;
  head.box(0, hc[1] - hs * 0.2, fz - 0.01, hs * 0.72, hs * 0.36, 0.04, pal.b, { ao: 0 }); // muzzle patch
  const eh = parts.eyes = new Part('eyes', 0, hc[1] + 0.06, fz, head);
  eyes(eh, 0, hc[1] + 0.06, fz + 0.01, hs * 0.24, hs * 0.24, hs * 0.27, pal, sp.glowEyes);
  if (!sp.glowEyes) blush(head, 0, hc[1] - 0.09, fz, hs * 0.36);
  // snout
  if (sp.snout === 'pig') {
    head.box(0, hc[1] - 0.1, fz + 0.06, 0.26, 0.18, 0.12, pal.c);
    head.box(-0.05, hc[1] - 0.1, fz + 0.125, 0.05, 0.07, 0.02, DARK, { ao: 0 });
    head.box(0.05, hc[1] - 0.1, fz + 0.125, 0.05, 0.07, 0.02, DARK, { ao: 0 });
  } else if (sp.snout === 'mole') {
    head.box(0, hc[1] - 0.1, fz + 0.1, 0.2, 0.15, 0.22, pal.b);
    head.box(0, hc[1] - 0.07, fz + 0.22, 0.12, 0.09, 0.06, 0xff8fa0);
  } else if (sp.snout === 'long') {
    head.box(0, hc[1] - 0.14, fz + 0.2, hs * 0.5, hs * 0.26, 0.46, pal.a, { top: shadeHex(pal.a, 1.08) });
    head.box(0, hc[1] - 0.22, fz + 0.2, hs * 0.46, 0.05, 0.44, pal.b, { ao: 0 });
    for (const s2 of [-1, 1]) for (const z of [0.05, 0.18, 0.31]) head.box(s2 * hs * 0.23, hc[1] - 0.2, fz + z, 0.04, 0.06, 0.04, 0xfff6e8, { ao: 0 });
    for (const s2 of [-1, 1]) head.box(s2 * 0.06, hc[1] - 0.04, fz + 0.42, 0.05, 0.04, 0.03, DARK, { ao: 0 });
  } else if (sp.snout) {
    head.box(0, hc[1] - 0.12, fz + 0.06, hs * 0.42, hs * 0.26, 0.14, pal.b);
    head.box(0, hc[1] - 0.06, fz + 0.135, 0.09, 0.06, 0.03, DARK, { ao: 0 });
    mouth(head, 0, hc[1] - 0.17, fz + 0.12, 0.07);
  } else mouth(head, 0, hc[1] - 0.12, fz);
  if (sp.patches) for (const s2 of [-1, 1]) head.box(s2 * hs * 0.24, hc[1] + 0.05, fz - 0.005, hs * 0.34, hs * 0.38, 0.03, pal.c, { ao: 0, rz: s2 * 0.3 });
  ears(head, sp.ears, hc, hs, sp.patches ? { ...pal, a: pal.c } : pal);
  if (sp.horns) horns(head, sp.horns, hc, hs, pal);
  if (sp.frill) {
    head.box(0, hc[1] + hs * 0.32, hc[2] - hs * 0.52, hs * 1.75, hs * 1.25, 0.1, pal.c, { rx: -0.35, top: shadeHex(pal.c, 1.1) });
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.5 + (i / 6) * Math.PI;
      head.box(Math.sin(a) * hs * 0.92, hc[1] + hs * 0.32 + Math.cos(a) * hs * 0.68, hc[2] - hs * 0.62, 0.1, 0.18, 0.08, 0xfff6e8, { rz: -a, ao: 0 });
    }
    for (const s2 of [-1, 1]) head.box(s2 * hs * 0.26, hc[1] + hs * 0.6, hc[2] + hs * 0.05, 0.09, 0.34, 0.09, 0xfff6e8, { rx: 0.6, ao: 0 });
  }
  if (sp.mane) {
    const RB = [0xff5a6a, 0xffb34a, 0xffe14a, 0x6ee36a, 0x4fc3ff, 0xb65cff];
    head.box(0, hc[1], hc[2] - hs * 0.12, hs * 1.45, hs * 1.35, hs * 0.55, sp.rainbowMane ? 0xffffff : pal.c, { top: shadeHex(pal.c, 1.1) });
    [[-0.42, 0.42], [0.42, 0.42], [-0.5, -0.1], [0.5, -0.1], [0, 0.55], [-0.2, 0.62], [0.2, 0.62]].forEach(([x, y], i) => {
      if (sp.rainbowMane) head.glowBox(x * hs, hc[1] + y * hs, hc[2] - hs * 0.2, 0.22, 0.22, 0.3, RB[i % RB.length]);
      else if (i < 5) head.box(x * hs, hc[1] + y * hs, hc[2] - hs * 0.2, 0.22, 0.22, 0.3, shadeHex(pal.c, 0.9));
    });
  }
  headTop(head, sp.top, hc, hs, pal);
  if (sp.tusks) for (const s of [-1, 1]) {
    head.box(s * 0.17, hc[1] - 0.2, fz + 0.12, 0.08, 0.08, 0.2, 0xfff6e8, { rx: -0.5 });
    head.box(s * 0.17, hc[1] - 0.12, fz + 0.24, 0.07, 0.07, 0.12, 0xfff6e8, { rx: -1.1 });
  }
  // back details
  backDetails(body, sp, pal, { w, h, d, by });
  if (sp.stars) for (const [x, y, z] of [[-0.2, 0.1, 0.2], [0.25, 0.2, -0.1], [0, 0.27, -0.35], [-0.3, -0.05, -0.3], [0.33, -0.1, 0.25]])
    body.glowBox(x * w * 1.4, by + y, z * d, 0.07, 0.07, 0.07, pal.b);
  // tail
  const tp = [0, by + h * 0.25, -d / 2];
  const tail = parts.tail = new Part('tail', tp[0], tp[1], tp[2], body);
  tails(tail, sp.tail, tp, pal);
  return parts;
}

function ears(head, type, hc, hs, pal) {
  const top = hc[1] + hs * 0.46;
  const inner = pal.c;
  for (const s of [-1, 1]) {
    const x = s * hs * 0.28;
    if (type === 'long') {
      head.box(x, top + 0.25, hc[2] - 0.05, 0.13, 0.5, 0.09, pal.a, { rz: -s * 0.12 });
      head.box(x - s * 0.01, top + 0.25, hc[2] - 0.004, 0.07, 0.38, 0.03, inner, { rz: -s * 0.12, ao: 0 });
    } else if (type === 'flop') {
      head.box(s * (hs * 0.52), hc[1] + 0.02, hc[2], 0.1, 0.34, 0.22, shadeHex(pal.a, 0.86), { rz: s * 0.25 });
    } else if (type === 'pointy') {
      head.box(x, top + 0.07, hc[2] - 0.03, 0.18, 0.16, 0.1, pal.a, { rz: -s * 0.08 });
      head.box(x + s * 0.01, top + 0.18, hc[2] - 0.03, 0.09, 0.1, 0.08, pal.a, { rz: -s * 0.08 });
      head.box(x, top + 0.07, hc[2] + 0.025, 0.09, 0.1, 0.02, inner, { ao: 0 });
    } else if (type === 'round') {
      head.box(x * 1.15, top + 0.05, hc[2] - 0.05, 0.17, 0.14, 0.09, shadeHex(pal.a, 0.9));
      head.box(x * 1.15, top + 0.05, hc[2] - 0.003, 0.09, 0.07, 0.02, inner, { ao: 0 });
    } else if (type === 'tuft') {
      head.box(s * hs * 0.36, top + 0.1, hc[2], 0.1, 0.26, 0.08, shadeHex(pal.a, 0.8), { rz: -s * 0.45 });
    }
  }
}

function horns(head, type, hc, hs, pal) {
  const top = hc[1] + hs * 0.46;
  if (type === 'unicorn') {
    head.glowBox(0, top + 0.18, hc[2] + hs * 0.15, 0.1, 0.36, 0.1, pal.c, { rx: 0.35 });
    head.glowBox(0, top + 0.4, hc[2] + hs * 0.22, 0.06, 0.18, 0.06, 0xffffff, { rx: 0.35 });
    head.box(0, top + 0.01, hc[2] + hs * 0.1, 0.16, 0.06, 0.16, shadeHex(pal.c, 0.8));
    return;
  }
  for (const s of [-1, 1]) {
    if (type === 'antlerBloom') {
      const x = s * 0.18;
      head.box(x, top + 0.18, hc[2] - 0.05, 0.07, 0.36, 0.07, 0x8a5a32, { rz: -s * 0.25 });
      head.box(x + s * 0.13, top + 0.34, hc[2] - 0.05, 0.22, 0.06, 0.06, 0x8a5a32, { rz: s * 0.4 });
      head.box(x - s * 0.02, top + 0.44, hc[2] - 0.05, 0.06, 0.2, 0.06, 0x8a5a32);
      head.box(x + s * 0.24, top + 0.4, hc[2] - 0.05, 0.11, 0.11, 0.11, pal.c);
      head.box(x - s * 0.02, top + 0.56, hc[2] - 0.05, 0.12, 0.12, 0.12, pal.c);
      head.box(x + s * 0.24, top + 0.4, hc[2] + 0.01, 0.05, 0.05, 0.02, 0xffe35a, { ao: 0, flat: true });
      head.box(x - s * 0.02, top + 0.56, hc[2] + 0.015, 0.05, 0.05, 0.02, 0xffe35a, { ao: 0, flat: true });
    } else if (type === 'small') {
      head.box(s * 0.25, top + 0.06, hc[2], 0.1, 0.16, 0.1, pal.c, { rz: -s * 0.3 });
    } else if (type === 'ram') {
      head.box(s * hs * 0.42, top - 0.02, hc[2] - 0.08, 0.14, 0.24, 0.2, pal.c, { top: shadeHex(pal.c, 1.15) });
      head.box(s * hs * 0.56, top - 0.16, hc[2] + 0.02, 0.12, 0.2, 0.14, pal.c, { rx: 0.5 });
      head.box(s * hs * 0.6, top - 0.3, hc[2] + 0.1, 0.1, 0.12, 0.1, shadeHex(pal.c, 1.1));
    } else if (type === 'coral') {
      const x = s * 0.17;
      head.box(x, top + 0.16, hc[2] - 0.05, 0.08, 0.32, 0.08, pal.c, { rz: -s * 0.2 });
      head.box(x + s * 0.12, top + 0.28, hc[2] - 0.05, 0.07, 0.2, 0.07, pal.c, { rz: -s * 0.8 });
      head.box(x - s * 0.04, top + 0.38, hc[2] - 0.05, 0.07, 0.18, 0.07, shadeHex(pal.c, 1.1), { rz: s * 0.3 });
      head.glowBox(x + s * 0.2, top + 0.36, hc[2] - 0.05, 0.06, 0.06, 0.06, 0xfff0f4);
    } else if (type === 'dragon') {
      head.box(s * 0.18, top + 0.08, hc[2] - 0.12, 0.1, 0.22, 0.1, pal.c, { rx: -0.6 });
      head.box(s * 0.18, top + 0.18, hc[2] - 0.28, 0.07, 0.18, 0.07, pal.c, { rx: -1.1 });
    }
  }
}

// Hats and crowns on top of a head. hc = head centre, hs = head size.
function headTop(head, type, hc, hs, pal) {
  if (!type) return;
  const top = hc[1] + hs * 0.46, z = hc[2];
  switch (type) {
    case 'shroomCap':
      head.box(0, top + 0.12, z, hs * 1.5, 0.22, hs * 1.4, pal.c, { top: shadeHex(pal.c, 1.12), bottom: pal.b });
      head.box(0, top + 0.28, z, hs * 0.95, 0.16, hs * 0.9, shadeHex(pal.c, 1.08));
      for (const [x, zz] of [[-0.3, 0.2], [0.28, -0.15], [0.05, 0.35], [-0.12, -0.3], [0.35, 0.3]]) head.glowBox(x * hs, top + 0.24 + (Math.abs(x) < 0.2 ? 0.13 : 0), z + zz * hs, 0.09, 0.03, 0.09, pal.eye);
      break;
    case 'leafHat':
      head.box(0, top + 0.04, z, hs * 0.9, 0.05, hs * 0.5, 0x5fbf4a, { rz: 0.15, top: 0x7fd35a });
      head.box(hs * 0.2, top + 0.09, z, 0.03, 0.08, hs * 0.44, 0x3f8a33, { rz: 0.15 });
      break;
    case 'crown':
      head.box(0, top + 0.06, z, hs * 0.7, 0.12, hs * 0.7, 0xffc93a, { top: 0xffe680 });
      for (const [x, zz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1]]) head.box(x * hs * 0.28, top + 0.18, z + zz * hs * 0.28, 0.08, 0.14, 0.08, 0xffc93a);
      head.glowBox(0, top + 0.08, z + hs * 0.36, 0.1, 0.08, 0.03, 0xff5a8a);
      break;
    case 'halo':
      for (const [x, zz, w, d] of [[0, 0.22, 0.5, 0.06], [0, -0.22, 0.5, 0.06], [0.22, 0, 0.06, 0.5], [-0.22, 0, 0.06, 0.5]])
        head.glowBox(x * hs * 1.6, top + 0.32, z + zz * hs * 1.6, w * hs * 1.6, 0.05, d * hs * 1.6, 0xffe680);
      break;
    case 'gear':
      head.box(0, top + 0.18, z - 0.02, 0.36, 0.36, 0.08, pal.a, { top: shadeHex(pal.a, 1.1) });
      for (let i = 0; i < 4; i++) head.box(0, top + 0.18, z - 0.02, 0.5, 0.1, 0.08, shadeHex(pal.a, 0.9), { rz: i * 0.785 });
      head.glowBox(0, top + 0.18, z + 0.03, 0.12, 0.12, 0.02, pal.b);
      break;
    case 'cloud':
      head.box(0, top + 0.1, z, hs * 0.9, 0.2, hs * 0.7, 0xffffff, { bottom: 0xdfe8f2 });
      head.box(-hs * 0.2, top + 0.24, z, hs * 0.45, 0.18, hs * 0.45, 0xffffff);
      head.box(hs * 0.22, top + 0.2, z + 0.04, hs * 0.38, 0.16, hs * 0.38, 0xffffff);
      break;
    case 'bolt':
      head.box(0, top + 0.08, z, 0.06, 0.18, 0.06, DARK);
      head.glowBox(0.05, top + 0.26, z, 0.1, 0.16, 0.06, pal.a, { rz: -0.5 });
      head.glowBox(-0.02, top + 0.38, z, 0.1, 0.16, 0.06, pal.a, { rz: 0.5 });
      break;
    case 'lantern':
      head.box(0, top + 0.12, z, 0.04, 0.24, 0.04, DARK);
      head.glowBox(0, top + 0.32, z + 0.06, 0.16, 0.18, 0.16, pal.b);
      head.box(0, top + 0.43, z + 0.06, 0.18, 0.04, 0.18, DARK);
      break;
    case 'fin':
      head.box(0, top + 0.1, z - 0.05, 0.06, 0.24, 0.36, pal.c, { rx: -0.2 });
      break;
  }
}

function backDetails(body, sp, pal, { w, h, d, by }) {
  const top = by + h / 2;
  if (sp.back === 'spikes') {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const x = (j - 1) * w * 0.3, z = (i - 1.5) * d * 0.22;
      body.box(x, top + 0.1, z, 0.12, 0.22, 0.12, pal.c, { rx: -0.35, rz: (j - 1) * 0.35, top: 0xfff2dc });
    }
  } else if (sp.back === 'rocks') {
    for (const [x, z, s] of [[-0.2, 0.25, 0.3], [0.2, 0, 0.36], [-0.1, -0.3, 0.32], [0.25, -0.32, 0.22]])
      body.box(x * w, top + s * 0.3, z * d, s, s * 0.7, s, 0x9b9da8, { ry: x * 2, top: 0xbfc1ca });
    for (const [x, z] of [[0.05, 0.05], [-0.25, -0.05]]) body.glowBox(x * w, top + 0.06, z * d, 0.12, 0.05, 0.12, pal.c);
  } else if (sp.back === 'crystals') {
    for (const [x, z, s] of [[-0.18, 0.2, 0.3], [0.15, 0, 0.38], [-0.05, -0.28, 0.26]])
      body.glowBox(x * w, top + s * 0.45, z * d, 0.1, s, 0.1, pal.c, { rz: x * 1.5 });
  } else if (sp.back === 'magma') {
    for (const [x, z] of [[-0.25, 0.2], [0.2, -0.1], [0, 0.35], [-0.1, -0.3]])
      body.glowBox(x * w, top + 0.005, z * d, 0.16, 0.03, 0.08, pal.c, { ry: x * 3 });
  } else if (sp.back === 'shell') {
    body.box(0, top + 0.16, -d * 0.08, w * 0.95, 0.34, d * 0.8, pal.c, { top: shadeHex(pal.c, 1.12) });
    body.box(0, top + 0.36, -d * 0.12, w * 0.6, 0.16, d * 0.56, shadeHex(pal.c, 1.08));
    for (const x of [-0.25, 0, 0.25]) body.box(x * w, top + 0.2, -d * 0.08, 0.04, 0.38, d * 0.82, shadeHex(pal.c, 0.85));
  } else if (sp.back === 'coral') {
    for (const [x, z, hh] of [[-0.25, 0.2, 0.4], [0.2, 0, 0.5], [-0.05, -0.3, 0.36], [0.28, -0.35, 0.3]]) {
      body.box(x * w, top + hh / 2, z * d, 0.09, hh, 0.09, pal.c);
      body.box(x * w + 0.07, top + hh * 0.7, z * d, 0.12, 0.07, 0.07, pal.c);
      body.glowBox(x * w, top + hh + 0.02, z * d, 0.07, 0.07, 0.07, 0xfff0f4);
    }
  } else if (sp.back === 'sprinkles') {
    const C = [0xff5a6a, 0xffe14a, 0x6ee36a, 0x4fc3ff, 0xffffff];
    for (let i = 0; i < 12; i++) body.box(((i * 37) % 9 / 8 - 0.5) * w * 0.85, top + 0.01, ((i * 53) % 11 / 10 - 0.5) * d * 0.85, 0.12, 0.03, 0.04, C[i % C.length], { ry: i * 0.7, ao: 0 });
  } else if (sp.back === 'clouds') {
    body.box(0, top + 0.12, 0, w * 1.08, 0.28, d * 1.02, 0xffffff, { bottom: 0xe8eef8 });
    for (const [x, z] of [[-0.25, 0.25], [0.25, 0.1], [0, -0.25], [-0.2, -0.05]]) body.box(x * w, top + 0.3, z * d, 0.32, 0.22, 0.32, 0xffffff);
  } else if (sp.back === 'bolts') {
    for (const [x, z] of [[-0.2, 0.25], [0.2, -0.05], [-0.1, -0.35]]) {
      body.glowBox(x * w + 0.04, top + 0.12, z * d, 0.09, 0.2, 0.06, pal.c, { rz: -0.5 });
      body.glowBox(x * w - 0.02, top + 0.28, z * d, 0.09, 0.2, 0.06, pal.c, { rz: 0.5 });
    }
  } else if (sp.back === 'prism') {
    const C = [0xff7ad9, 0x7ad8ff, 0xfff27a, 0xb6ff7a];
    for (const [x, z, s2, i] of [[-0.2, 0.2, 0.32, 0], [0.18, 0, 0.42, 1], [-0.05, -0.3, 0.3, 2], [0.25, -0.3, 0.24, 3]])
      body.glowBox(x * w, top + s2 * 0.45, z * d, 0.12, s2, 0.12, C[i], { rz: x * 1.2, ry: 0.785 });
  } else if (sp.back === 'moss') {
    body.box(0, top + 0.04, 0, w * 1.02, 0.1, d * 0.96, pal.c, { top: shadeHex(pal.c, 1.15) });
    for (const [x, z] of [[-0.3, 0.3], [0.25, -0.2], [0.05, 0.05], [-0.15, -0.35]]) body.box(x * w, top + 0.14, z * d, 0.2, 0.12, 0.2, shadeHex(pal.c, 1.1));
    for (const [x, z] of [[0.3, 0.3], [-0.3, -0.1]]) { body.box(x * w, top + 0.2, z * d, 0.04, 0.22, 0.04, 0x8a6a3a); body.box(x * w, top + 0.34, z * d, 0.07, 0.1, 0.07, 0x6a4a2a); }
  } else if (sp.back === 'gears') {
    for (const [x, z, r] of [[-0.18, 0.15, 0.36], [0.22, -0.2, 0.28]]) {
      body.box(x * w, top + r / 2, z * d, 0.08, r, r, pal.c, { top: shadeHex(pal.c, 1.1) });
      for (let i = 0; i < 4; i++) body.box(x * w, top + r / 2, z * d, 0.07, r * 1.3, 0.08, shadeHex(pal.c, 0.88), { rx: i * 0.785 });
      body.glowBox(x * w + 0.045, top + r / 2, z * d, 0.02, 0.08, 0.08, pal.b);
    }
    body.box(0, top + 0.06, -d * 0.4, 0.12, 0.3, 0.12, 0x5a5a64);
    body.box(0, top + 0.24, -d * 0.4, 0.16, 0.06, 0.16, 0x3a3a44);
  } else if (sp.back === 'wings') {
    for (const s2 of [-1, 1]) {
      body.box(s2 * (w / 2 + 0.25), top + 0.18, 0, 0.55, 0.06, 0.4, 0xffffff, { rz: -s2 * 0.5, ao: 0 });
      body.box(s2 * (w / 2 + 0.5), top + 0.36, -0.06, 0.4, 0.05, 0.32, 0xf4f0ff, { rz: -s2 * 0.6, ao: 0 });
      body.glowBox(s2 * (w / 2 + 0.3), top + 0.24, 0.2, 0.5, 0.02, 0.04, pal.c, { rz: -s2 * 0.5 });
    }
  }
}

function tails(tail, type, tp, pal) {
  const [x, y, z] = tp;
  switch (type) {
    case 'puff': tail.box(x, y, z - 0.08, 0.22, 0.22, 0.2, pal.b); break;
    case 'curl':
      tail.box(x, y, z - 0.06, 0.07, 0.07, 0.14, pal.c);
      tail.box(x, y + 0.08, z - 0.13, 0.07, 0.14, 0.07, pal.c);
      tail.box(x, y + 0.14, z - 0.06, 0.07, 0.07, 0.1, pal.c); break;
    case 'fluff':
      tail.box(x, y + 0.08, z - 0.2, 0.28, 0.28, 0.4, pal.a, { rx: 0.5 });
      tail.box(x, y + 0.24, z - 0.38, 0.22, 0.22, 0.16, pal.b, { rx: 0.5 }); break;
    case 'leaf':
      tail.box(x, y + 0.1, z - 0.18, 0.12, 0.12, 0.32, pal.a, { rx: 0.4 });
      tail.box(x, y + 0.28, z - 0.38, 0.36, 0.05, 0.42, pal.c, { rx: 0.55 });
      tail.box(x, y + 0.3, z - 0.38, 0.04, 0.06, 0.38, shadeHex(pal.c, 0.7), { rx: 0.55 }); break;
    case 'flame':
      tail.box(x, y + 0.08, z - 0.15, 0.1, 0.1, 0.3, pal.a, { rx: 0.6 });
      tail.glowBox(x, y + 0.24, z - 0.3, 0.2, 0.26, 0.2, pal.b, { rx: 0.4 });
      tail.glowBox(x, y + 0.42, z - 0.34, 0.12, 0.18, 0.12, pal.c, { rx: 0.3 }); break;
    case 'star':
      tail.box(x, y + 0.08, z - 0.15, 0.09, 0.09, 0.3, pal.a, { rx: 0.6 });
      tail.glowBox(x, y + 0.3, z - 0.34, 0.26, 0.08, 0.08, pal.b);
      tail.glowBox(x, y + 0.3, z - 0.34, 0.08, 0.26, 0.08, pal.b);
      tail.glowBox(x, y + 0.3, z - 0.34, 0.16, 0.16, 0.06, 0xfff6a8, { rz: 0.785 }); break;
    case 'tuft':
      tail.box(x, y, z - 0.25, 0.07, 0.07, 0.5, pal.a, { rx: -0.3 });
      tail.box(x, y - 0.13, z - 0.5, 0.16, 0.18, 0.16, pal.c); break;
    case 'spade':
      tail.box(x, y - 0.05, z - 0.3, 0.12, 0.12, 0.6, pal.a, { rx: -0.15 });
      tail.box(x, y - 0.12, z - 0.65, 0.3, 0.06, 0.24, pal.c, { ry: 0.785 }); break;
    case 'bushy':
      tail.box(x, y + 0.2, z - 0.2, 0.3, 0.5, 0.26, pal.a, { rx: -0.25 });
      tail.box(x, y + 0.52, z - 0.1, 0.32, 0.3, 0.3, pal.b, { rx: -0.6 }); break;
    case 'feather':
      for (const s of [-1, 0, 1]) tail.box(x + s * 0.09, y + 0.05, z - 0.22, 0.08, 0.05, 0.36, s ? pal.a : pal.c, { ry: s * 0.25, rx: -0.2 });
      break;
    case 'plume':
      for (const s of [-1, 0, 1]) tail.glowBox(x + s * 0.12, y - 0.05, z - 0.4, 0.09, 0.05, 0.7, s ? pal.b : pal.c, { ry: s * 0.3, rx: 0.15 });
      break;
    case 'fishtail':
      tail.box(x, y, z - 0.18, 0.18, 0.16, 0.36, pal.a, { rx: -0.1 });
      tail.box(x, y + 0.1, z - 0.42, 0.06, 0.3, 0.2, pal.c, { rx: -0.5 });
      tail.box(x, y - 0.1, z - 0.42, 0.06, 0.26, 0.2, pal.c, { rx: 0.6 }); break;
    case 'fan':
      for (let i = -2; i <= 2; i++) {
        tail.box(x + i * 0.08, y + 0.2, z - 0.25, 0.14, 0.14, 0.5, pal.a, { ry: i * 0.32, rx: -0.6 });
        tail.glowBox(x + i * 0.2, y + 0.46, z - 0.42, 0.1, 0.1, 0.12, pal.b, { ry: i * 0.32 });
      } break;
    case 'lolly':
      tail.box(x, y + 0.16, z - 0.12, 0.05, 0.36, 0.05, 0xffffff, { rx: -0.3 });
      tail.box(x, y + 0.4, z - 0.2, 0.08, 0.3, 0.3, pal.c, { top: shadeHex(pal.c, 1.15) });
      tail.box(x, y + 0.4, z - 0.2, 0.09, 0.12, 0.12, 0xffffff, { ao: 0 });
      tail.box(x, y + 0.4, z - 0.2, 0.1, 0.05, 0.22, 0xff5a8a, { rx: 0.785, ao: 0 }); break;
    case 'bolt':
      tail.box(x, y + 0.04, z - 0.1, 0.08, 0.08, 0.2, pal.a);
      tail.glowBox(x, y + 0.14, z - 0.24, 0.08, 0.24, 0.08, pal.c, { rx: -0.6 });
      tail.glowBox(x, y + 0.3, z - 0.34, 0.08, 0.24, 0.08, pal.c, { rx: 0.6 });
      tail.glowBox(x, y + 0.46, z - 0.46, 0.08, 0.26, 0.08, pal.c, { rx: -0.6 }); break;
    case 'cloud':
      tail.box(x, y + 0.1, z - 0.2, 0.3, 0.26, 0.3, 0xffffff, { bottom: 0xe8eef8 });
      tail.box(x, y + 0.26, z - 0.36, 0.22, 0.2, 0.22, 0xffffff); break;
    case 'ring':
      tail.box(x, y + 0.1, z - 0.2, 0.07, 0.07, 0.4, pal.a, { rx: -0.4 });
      for (let i = 0; i < 8; i++) tail.glowBox(x + Math.cos(i * 0.785) * 0.22, y + 0.34 + Math.sin(i * 0.785) * 0.22, z - 0.4, 0.08, 0.08, 0.04, i % 2 ? pal.b : pal.c); break;
    case 'lantern':
      tail.box(x, y + 0.02, z - 0.15, 0.06, 0.06, 0.3, DARK);
      tail.glowBox(x, y - 0.06, z - 0.36, 0.18, 0.22, 0.18, pal.b);
      tail.box(x, y + 0.07, z - 0.36, 0.2, 0.04, 0.2, DARK); break;
    case 'stinger':
      tail.box(x, y + 0.15, z - 0.1, 0.16, 0.3, 0.16, pal.a, { rx: 0.3 });
      tail.box(x, y + 0.4, z - 0.12, 0.14, 0.24, 0.14, pal.a, { rx: -0.2 });
      tail.box(x, y + 0.55, z + 0.02, 0.13, 0.13, 0.2, pal.a, { rx: -0.9 });
      tail.glowBox(x, y + 0.55, z + 0.16, 0.07, 0.07, 0.14, pal.b, { rx: -1.2 }); break;
  }
}

function buildBlob(sp, pal) {
  const parts = {};
  const w = 0.95, h = 0.68, d = 0.85;
  const body = parts.body = new Part('body', 0, 0, 0);
  body.box(0, h / 2, 0, w, h, d, pal.a, { top: shadeHex(pal.a, 1.08), ao: 0.25 });
  body.box(0, h + 0.06, 0, w * 0.78, 0.12, d * 0.74, shadeHex(pal.a, 1.04));
  body.box(0, 0.2, d / 2 + 0.005, w * 0.7, 0.3, 0.04, pal.b, { ao: 0 });
  const fz = d / 2;
  if (sp.top !== 'eyesUp') {
    const eh = parts.eyes = new Part('eyes', 0, 0.45, fz, body);
    eyes(eh, 0, 0.45, fz + 0.01, 0.2, 0.18, 0.22, pal, sp.glowEyes);
    blush(body, 0, 0.32, fz, 0.32);
    mouth(body, 0, 0.3, fz, 0.1);
  } else {
    const eh = parts.eyes = new Part('eyes', 0, h + 0.2, 0.15, body);
    for (const s of [-1, 1]) eh.box(s * 0.24, h + 0.12, 0.15, 0.24, 0.2, 0.24, pal.a);
    eyes(eh, 0, h + 0.15, 0.275, 0.24, 0.16, 0.16, pal, false);
    body.box(0, 0.38, fz + 0.01, 0.5, 0.04, 0.03, DARK, { ao: 0 });
    blush(body, 0, 0.48, fz, 0.32);
  }
  if (sp.top === 'sprout') {
    body.box(0, h + 0.22, 0, 0.06, 0.22, 0.06, pal.c);
    body.box(-0.12, h + 0.33, 0, 0.22, 0.05, 0.12, shadeHex(pal.c, 1.25), { rz: 0.35 });
    body.box(0.12, h + 0.35, 0, 0.22, 0.05, 0.12, shadeHex(pal.c, 1.25), { rz: -0.35 });
  } else if (sp.top === 'flower') {
    body.box(0, h + 0.18, 0, 0.36, 0.08, 0.36, pal.c, { ry: 0.785 });
    body.box(0, h + 0.18, 0, 0.36, 0.08, 0.36, pal.c);
    body.box(0, h + 0.23, 0, 0.14, 0.06, 0.14, 0xffe35a);
  } else if (sp.top === 'antenna') {
    body.box(0, h + 0.28, -0.1, 0.05, 0.36, 0.05, pal.c);
    body.glowBox(0, h + 0.5, -0.1, 0.14, 0.14, 0.14, pal.b);
  } else if (sp.top && sp.top !== 'eyesUp') headTop(body, sp.top, [0, h + 0.06 - 0.8 * 0.46, 0], 0.8, pal);
  if (sp.lily) {
    body.box(0, h + 0.34, 0, 0.9, 0.05, 0.84, 0x5fbf4a, { top: 0x7fd35a });
    body.box(0.18, h + 0.4, 0.1, 0.16, 0.1, 0.16, 0xff9ad6);
  }
  if (sp.stars) for (const [x, y, z] of [[-0.3, 0.5, 0.3], [0.32, 0.25, -0.1], [0.1, 0.7, -0.3], [-0.35, 0.15, -0.25]]) body.glowBox(x, y, z, 0.07, 0.07, 0.07, pal.b);
  if (sp.feet) for (const s of [-1, 1]) body.box(s * 0.33, 0.03, 0.3, 0.26, 0.06, 0.24, pal.c);
  if (sp.arms) {
    for (const s of [-1, 1]) {
      body.box(s * (w / 2 + 0.12), 0.45, 0, 0.18, 0.16, 0.18, pal.a);
      body.box(s * (w / 2 + 0.16), 0.65, 0, 0.16, 0.3, 0.16, pal.a);
    }
  }
  if (sp.spines) for (const [x, y] of [[-0.3, 0.55], [0.3, 0.6], [-0.1, 0.62], [0.12, 0.2], [-0.4, 0.25], [0.4, 0.4]])
    body.box(x, y, fz + 0.01, 0.04, 0.04, 0.04, 0xfff8e0, { flat: true, ao: 0 });
  if (sp.glitch) {
    for (const [x, y, z, c] of [[-0.4, 0.5, 0.3, 'b'], [0.42, 0.2, -0.2, 'c'], [0.1, 0.72, -0.3, 'b'], [-0.3, 0.1, -0.35, 'c'], [0.35, 0.55, 0.35, 'c']])
      body.glowBox(x, y, z, 0.16, 0.12, 0.16, pal[c]);
  }
  return parts;
}

function buildBiped(sp, pal) {
  const parts = {};
  const chunky = !!sp.chunky;
  const legH = sp.longLegs ? 0.5 : chunky ? 0.32 : 0.28;
  const bw = chunky ? 0.72 : 0.52, bh = chunky ? 0.62 : 0.48, bd = chunky ? 0.55 : 0.44;
  const by = legH + bh / 2;
  const body = parts.body = new Part('body', 0, by, 0);
  body.box(0, by, 0, bw, bh, bd, pal.a, { top: shadeHex(pal.a, 1.06) });
  body.box(0, by - 0.04, bd / 2 + 0.005, bw * 0.66, bh * 0.66, 0.04, pal.b, { ao: 0 });
  if (sp.cracks) for (const [x, y] of [[-0.15, 0.1], [0.18, -0.08], [0.02, 0.2]]) body.glowBox(x * bw * 2, by + y, bd / 2 + 0.03, 0.18, 0.04, 0.02, pal.b, { rz: x * 4 });
  parts.legs = [];
  for (const s of [-1, 1]) {
    const lx = s * bw * 0.26;
    const leg = new Part('leg', lx, legH, 0);
    const legCol = sp.beak ? pal.c : shadeHex(pal.a, 0.9);
    leg.box(lx, legH / 2 + 0.03, 0, sp.beak ? 0.08 : chunky ? 0.26 : 0.17, legH + 0.06, sp.beak ? 0.08 : 0.18, legCol);
    leg.box(lx, 0.035, 0.05, chunky ? 0.3 : 0.2, 0.07, chunky ? 0.34 : 0.26, sp.beak ? pal.c : pal.b, { ao: 0 });
    parts.legs.push(leg);
  }
  // arms / wings
  parts.arms = [];
  for (const s of [-1, 1]) {
    const ax = s * (bw / 2 + 0.02);
    const arm = new Part('arm', ax, by + bh * 0.35, 0, body);
    if (sp.wingsSmall || sp.beak) {
      arm.box(ax + s * 0.05, by + 0.02, -0.03, 0.08, 0.3, 0.3, shadeHex(pal.a, 0.9), { rz: s * 0.18 });
    } else if (sp.arms === 'big') {
      arm.box(ax + s * 0.14, by - 0.05, 0, 0.26, bh * 0.95, 0.28, shadeHex(pal.a, 0.92));
      arm.box(ax + s * 0.15, by - bh * 0.55, 0.02, 0.3, 0.24, 0.3, pal.b);
      if (sp.cracks) arm.glowBox(ax + s * 0.15, by - 0.05, 0.145, 0.04, 0.24, 0.02, pal.b);
    } else {
      arm.box(ax + s * 0.07, by - 0.04, 0, 0.12, 0.3, 0.12, shadeHex(pal.a, 0.92));
      arm.box(ax + s * 0.07, by - 0.2, 0.01, 0.13, 0.1, 0.13, pal.b);
    }
    parts.arms.push(arm);
  }
  // head
  const hs = chunky ? 0.62 : 0.58;
  const hp = [0, by + bh / 2, 0];
  const head = parts.head = new Part('head', hp[0], hp[1], hp[2]);
  const hc = [0, hp[1] + hs * 0.48, 0.05];
  head.box(hc[0], hc[1], hc[2], hs, hs * 0.94, hs * 0.88, pal.a, { top: shadeHex(pal.a, 1.06) });
  const fz = hc[2] + hs * 0.44;
  const eh = parts.eyes = new Part('eyes', 0, hc[1] + 0.05, fz, head);
  eyes(eh, 0, hc[1] + 0.05, fz + 0.01, hs * 0.23, hs * 0.24, hs * 0.26, pal, sp.glowEyes);
  if (!sp.glowEyes) blush(head, 0, hc[1] - 0.1, fz, hs * 0.36);
  if (sp.beak === 'long') head.box(0, hc[1] - 0.08, fz + 0.17, 0.12, 0.1, 0.34, pal.c);
  else if (sp.beak) {
    head.box(0, hc[1] - 0.08, fz + 0.07, 0.2, 0.1, 0.14, pal.c);
    head.box(0, hc[1] - 0.14, fz + 0.05, 0.16, 0.05, 0.1, shadeHex(pal.c, 0.8));
  } else mouth(head, 0, hc[1] - 0.13, fz, 0.1);
  if (sp.top === 'tuft') for (const s of [-1, 0, 1]) head.box(s * 0.06, hc[1] + hs * 0.55, hc[2], 0.05, 0.16, 0.05, pal.c, { rz: s * 0.4 });
  if (sp.top === 'crest') for (let i = 0; i < 3; i++) head.box(0, hc[1] + hs * 0.5 + 0.08 + i * 0.03, hc[2] - 0.08 - i * 0.1, 0.06, 0.24 - i * 0.04, 0.08, i === 1 ? pal.c : 0x2a3a5a, { rx: -0.5 - i * 0.2 });
  if (sp.top === 'acorn') {
    head.box(0, hc[1] + hs * 0.46, hc[2], hs * 1.08, 0.16, hs * 1.0, 0x7a4a26, { top: 0x8e5a30 });
    head.box(0, hc[1] + hs * 0.6, hc[2], hs * 0.8, 0.12, hs * 0.74, 0x8e5a30);
    head.box(0, hc[1] + hs * 0.74, hc[2], 0.06, 0.14, 0.06, 0x4e2e16);
  }
  if (sp.ears) ears(head, sp.ears, hc, hs, pal);
  if (sp.horns) horns(head, sp.horns, hc, hs, pal);
  if (!['tuft', 'crest', 'acorn'].includes(sp.top)) headTop(head, sp.top, hc, hs, pal);
  const tp = [0, by - 0.05, -bd / 2];
  const tail = parts.tail = new Part('tail', tp[0], tp[1], tp[2], body);
  if (sp.tail) tails(tail, sp.tail, tp, pal);
  return parts;
}

function buildFlyer(sp, pal) {
  const parts = {};
  const bw = 0.5, bh = 0.5, bd = 0.58, by = 0.55;
  const body = parts.body = new Part('body', 0, by, 0);
  body.box(0, by, 0, bw, bh, bd, pal.a, { top: shadeHex(pal.a, 1.06) });
  body.box(0, by - 0.06, bd / 2 + 0.005, bw * 0.68, bh * 0.6, 0.04, pal.b, { ao: 0 });
  if (sp.stripes) for (const z of [-0.12, 0.08]) body.box(0, by, z, bw + 0.02, bh + 0.02, 0.08, pal.b);
  for (const s of [-1, 1]) body.box(s * 0.12, by - bh / 2 - 0.05, 0.05, 0.07, 0.1, 0.12, sp.beak ? pal.c : 0xe0a040);
  const hs = sp.wingType === 'bat' ? 0.5 : 0.52;
  const hp = [0, by + bh / 2, 0.08];
  const head = parts.head = new Part('head', hp[0], hp[1], hp[2]);
  const hc = [0, hp[1] + hs * 0.42, hp[2] + 0.06];
  head.box(hc[0], hc[1], hc[2], hs, hs * 0.92, hs * 0.86, pal.a, { top: shadeHex(pal.a, 1.06) });
  const fz = hc[2] + hs * 0.43;
  head.box(0, hc[1] - 0.02, fz - 0.005, hs * 0.8, hs * 0.6, 0.03, pal.b, { ao: 0 });
  const eh = parts.eyes = new Part('eyes', 0, hc[1] + 0.03, fz, head);
  eyes(eh, 0, hc[1] + 0.04, fz + 0.015, hs * 0.22, hs * 0.26, hs * 0.28, pal, sp.glowEyes);
  if (sp.beak) {
    head.box(0, hc[1] - 0.1, fz + 0.07, 0.14, 0.1, 0.14, pal.c);
  } else if (sp.snout) {
    head.box(0, hc[1] - 0.1, fz + 0.08, 0.26, 0.16, 0.18, shadeHex(pal.a, 0.92));
    for (const s of [-1, 1]) head.box(s * 0.05, hc[1] - 0.06, fz + 0.175, 0.04, 0.03, 0.02, DARK, { ao: 0 });
  } else if (sp.wingType === 'feather') {
    head.box(0, hc[1] - 0.09, fz + 0.04, 0.1, 0.12, 0.08, 0xffc040);
  } else mouth(head, 0, hc[1] - 0.12, fz, 0.08);
  if (sp.ears) ears(head, sp.ears, hc, hs, pal);
  if (sp.horns) horns(head, sp.horns, hc, hs, pal);
  if (sp.antenna) for (const s of [-1, 1]) {
    head.box(s * 0.1, hc[1] + hs * 0.6, hc[2] + 0.05, 0.03, 0.22, 0.03, DARK, { rz: -s * 0.3 });
    head.box(s * 0.15, hc[1] + hs * 0.6 + 0.12, hc[2] + 0.05, 0.07, 0.07, 0.07, DARK);
  }
  if (sp.top === 'flameCrest') {
    head.glowBox(0, hc[1] + hs * 0.6, hc[2] - 0.05, 0.1, 0.24, 0.18, pal.b, { rx: -0.3 });
    head.glowBox(0, hc[1] + hs * 0.6 + 0.12, hc[2] - 0.18, 0.08, 0.2, 0.14, pal.c, { rx: -0.6 });
  } else headTop(head, sp.top, hc, hs, pal);
  if (sp.stars) for (const [x, y, z] of [[-0.15, 0.1, 0.1], [0.18, -0.05, -0.15], [0, 0.2, -0.2]]) body.glowBox(x, by + y, z, 0.06, 0.06, 0.06, pal.b);
  // wings: geometry extends outward along +x (right) or -x (left)
  parts.wings = [];
  for (const s of [-1, 1]) {
    const wx = s * (bw / 2);
    const wing = new Part('wing', wx, by + 0.1, 0, body);
    const wy = by + 0.1;
    if (sp.wingType === 'bat') {
      wing.box(wx + s * 0.4, wy, -0.02, 0.8, 0.04, 0.5, pal.c, { ao: 0 });
      for (const k of [0.25, 0.5, 0.75]) wing.box(wx + s * 0.8 * k, wy + 0.025, -0.02, 0.05, 0.03, 0.52, pal.a, { ao: 0 });
      wing.box(wx + s * 0.4, wy + 0.03, 0.22, 0.82, 0.06, 0.06, pal.a, { ao: 0 });
    } else if (sp.wingType === 'butterfly') {
      wing.box(wx + s * 0.42, wy + 0.06, 0.12, 0.8, 0.03, 0.5, pal.c, { ao: 0, ry: -s * 0.15 });
      wing.box(wx + s * 0.32, wy + 0.04, -0.28, 0.6, 0.03, 0.4, shadeHex(pal.c, 0.85), { ao: 0, ry: s * 0.25 });
      wing.glowBox(wx + s * 0.5, wy + 0.08, 0.14, 0.22, 0.02, 0.18, pal.b);
      wing.glowBox(wx + s * 0.36, wy + 0.06, -0.3, 0.16, 0.02, 0.14, pal.b);
      wing.box(wx + s * 0.4, wy + 0.075, -0.06, 0.8, 0.025, 0.04, pal.a, { ao: 0 });
    } else if (sp.wingType === 'crystal') {
      for (const [k, zz, len] of [[0, 0.1, 0.9], [1, -0.1, 0.75], [2, -0.28, 0.55]])
        wing.glowBox(wx + s * len / 2, wy + 0.04 - k * 0.04, zz, len, 0.04, 0.16, k === 1 ? pal.b : pal.c, { rz: -s * (0.1 + k * 0.12) });
      wing.box(wx + s * 0.2, wy, 0, 0.4, 0.08, 0.3, pal.a);
    } else if (sp.wingType === 'bug') {
      wing.box(wx + s * 0.22, wy + 0.08, -0.05, 0.45, 0.03, 0.3, pal.c, { ao: 0, rz: -s * 0.3 });
      wing.box(wx + s * 0.16, wy + 0.04, -0.2, 0.32, 0.03, 0.22, shadeHex(pal.c, 0.92), { ao: 0, rz: -s * 0.2 });
    } else {
      wing.box(wx + s * 0.3, wy, 0, 0.62, 0.08, 0.42, pal.a, { ao: 0 });
      wing.box(wx + s * 0.38, wy - 0.02, -0.08, 0.6, 0.06, 0.34, pal.c, { ao: 0 });
      wing.box(wx + s * 0.62, wy - 0.01, -0.12, 0.2, 0.05, 0.3, shadeHex(pal.c, 0.85), { ao: 0 });
      if (sp.aurora) {
        wing.glowBox(wx + s * 0.32, wy + 0.05, 0.05, 0.5, 0.02, 0.06, pal.b);
        wing.glowBox(wx + s * 0.4, wy + 0.05, -0.1, 0.42, 0.02, 0.06, pal.c);
      }
      if (sp.top === 'flameCrest') wing.glowBox(wx + s * 0.5, wy + 0.05, -0.05, 0.36, 0.02, 0.2, pal.b);
    }
    parts.wings.push(wing);
  }
  const tp = [0, by - 0.05, -bd / 2];
  const tail = parts.tail = new Part('tail', tp[0], tp[1], tp[2], body);
  tails(tail, sp.tail || (sp.wingType === 'feather' ? 'feather' : null), tp, pal);
  return parts;
}

function buildBug(sp, pal) {
  const parts = {};
  const by = 0.34;
  const body = parts.body = new Part('body', 0, by, 0);
  body.box(0, by, 0.05, 0.62, 0.3, 0.52, pal.a, { top: shadeHex(pal.a, 1.08) });
  body.box(0, by - 0.02, -0.42, 0.52, 0.26, 0.38, shadeHex(pal.a, 0.95));
  for (const z of [0.2, -0.05, -0.32, -0.52]) body.box(0, by + 0.155, z, 0.5, 0.02, 0.06, pal.b, { ao: 0 });
  parts.legs = [];
  for (const s of [-1, 1]) for (const z of [0.2, 0, -0.2]) {
    const leg = new Part('leg', s * 0.3, by - 0.05, z);
    leg.box(s * 0.48, by - 0.08, z, 0.36, 0.06, 0.07, shadeHex(pal.a, 0.8), { rz: s * 0.4 });
    leg.box(s * 0.64, 0.08, z, 0.06, 0.18, 0.06, shadeHex(pal.a, 0.75));
    parts.legs.push(leg);
  }
  const hp = [0, by, 0.3];
  const head = parts.head = new Part('head', hp[0], hp[1], hp[2]);
  const hc = [0, by + 0.04, 0.5];
  head.box(hc[0], hc[1], hc[2], 0.44, 0.3, 0.32, pal.a, { top: shadeHex(pal.a, 1.08) });
  const eh = parts.eyes = new Part('eyes', 0, hc[1] + 0.06, hc[2] + 0.16, head);
  eyes(eh, 0, hc[1] + 0.05, hc[2] + 0.17, 0.11, 0.12, 0.13, pal, false);
  mouth(head, 0, hc[1] - 0.08, hc[2] + 0.16, 0.12);
  if (sp.claws) for (const s of [-1, 1]) {
    head.box(s * 0.32, by - 0.02, 0.62, 0.1, 0.1, 0.3, pal.a, { ry: -s * 0.3 });
    head.box(s * 0.36, by, 0.82, 0.22, 0.14, 0.16, pal.c);
    head.box(s * 0.42, by + 0.07, 0.94, 0.08, 0.06, 0.16, pal.c);
    head.box(s * 0.3, by - 0.04, 0.94, 0.08, 0.06, 0.14, pal.c);
  }
  if (sp.back) backDetails(body, sp, pal, { w: 0.62, h: 0.3, d: 0.9, by: by - 0.04 });
  const tp = [0, by + 0.08, -0.6];
  const tail = parts.tail = new Part('tail', tp[0], tp[1], tp[2], body);
  tails(tail, sp.tail, tp, pal);
  return parts;
}

function buildSerpent(sp, pal) {
  const parts = { segs: [] };
  const N = 7;
  // head (index 0) at origin height 0.5
  const head = parts.head = new Part('head', 0, 0.5, 0);
  head.box(0, 0.5, 0.08, 0.5, 0.42, 0.56, pal.a, { top: shadeHex(pal.a, 1.08) });
  head.box(0, 0.36, 0.12, 0.42, 0.1, 0.5, pal.b, { ao: 0 });
  const eh = parts.eyes = new Part('eyes', 0, 0.6, 0.36, head);
  eyes(eh, 0, 0.6, 0.37, 0.14, 0.14, 0.15, pal, false);
  mouth(head, 0, 0.44, 0.36, 0.14);
  if (sp.fins) for (const s of [-1, 1]) {
    head.box(s * 0.32, 0.62, -0.05, 0.22, 0.05, 0.28, pal.c, { rz: s * 0.5 });
    head.box(0, 0.8, -0.05, 0.05, 0.18, 0.32, pal.c);
  }
  parts.body = head;
  for (let i = 1; i < N; i++) {
    const s = 1 - i * 0.1;
    const seg = new Part('seg', 0, 0.5, 0);
    const segCol = sp.stripes ? (i % 2 ? pal.a : pal.b) : (i % 2 ? pal.a : shadeHex(pal.a, 0.92));
    seg.box(0, 0.5, 0, 0.42 * s, 0.38 * s, 0.4, segCol, { top: shadeHex(segCol, 1.05) });
    if (sp.stars && i % 2) seg.glowBox(0.1 * s, 0.5 + 0.2 * s, 0.05, 0.06, 0.06, 0.06, pal.b);
    seg.box(0, 0.5 - 0.17 * s, 0, 0.34 * s, 0.06, 0.38, pal.b, { ao: 0 });
    if (sp.fins && i % 2 === 0) seg.box(0, 0.5 + 0.24 * s, 0, 0.05, 0.14, 0.3, pal.c);
    if (i === N - 1) seg.box(0, 0.5, -0.3, 0.05, 0.3, 0.26, pal.c);
    parts.segs.push(seg);
  }
  return parts;
}

// Dinosaur-style titan: big blocky skull, tiny arms, thick legs and a long tail.
function buildDino(sp, pal) {
  const parts = {};
  const chunky = !!sp.chunky, lanky = !!sp.longLegs;
  const legH = lanky ? 0.62 : 0.46;
  const w = chunky ? 0.88 : 0.72, h = chunky ? 0.74 : 0.62, d = chunky ? 1.22 : 1.1;
  const by = legH + h / 2;
  const body = parts.body = new Part('body', 0, by, 0);
  body.box(0, by, 0, w, h, d, pal.a, { top: shadeHex(pal.a, 1.06), rx: -0.08 });
  body.box(0, by - h * 0.36, 0.08, w * 0.78, 0.12, d * 0.78, pal.b, { ao: 0 }); // belly
  body.box(0, by + 0.02, d / 2 + 0.01, w * 0.62, h * 0.62, 0.05, pal.b, { ao: 0 }); // chest
  if (sp.stripes) for (const z of [-0.32, -0.05, 0.22]) body.box(0, by + h / 2 + 0.01, z * d, w * 1.02, 0.035, 0.11, pal.c, { ao: 0 });
  if (sp.stars) for (const [x, y, z] of [[-0.3, 0.12, 0.2], [0.32, 0.2, -0.1], [0.05, 0.3, -0.3], [-0.25, -0.02, -0.38], [0.28, -0.05, 0.3]])
    body.glowBox(x * w * 1.5, by + y, z * d, 0.08, 0.08, 0.08, pal.b);
  const top = by + h / 2;
  if (sp.sail) for (let i = 0; i < 7; i++) {
    const z = (0.34 - i * 0.12) * d, hh = 0.2 + Math.sin(Math.PI * (i + 0.5) / 7) * 0.55;
    (sp.sailGlow ? body.glowBox.bind(body) : body.box.bind(body))(0, top + hh / 2, z, 0.05, hh, 0.13, i % 2 ? pal.c : shadeHex(pal.c, 1.15));
    body.box(0, top + hh * 0.5, z - 0.06, 0.07, hh * 1.04, 0.03, shadeHex(pal.a, 0.8));
  }
  if (sp.plates) for (let i = 0; i < 6; i++) {
    const z = (0.36 - i * 0.15) * d, sz = 0.22 + Math.sin(Math.PI * (i + 0.5) / 6) * 0.14, x = (i % 2 ? 1 : -1) * 0.07;
    (sp.plateGlow ? body.glowBox.bind(body) : body.box.bind(body))(x, top + sz * 0.45, z, 0.06, sz, sz * 0.9, pal.c, { rz: x * 3, ry: 0.785 });
  }
  backDetails(body, sp, pal, { w, h, d, by });
  // legs: big thighs, shins and three-toed feet
  parts.legs = [];
  for (const s of [-1, 1]) {
    const lx = s * (w / 2 - 0.06);
    const leg = new Part('leg', lx, legH + 0.08, -0.06);
    leg.box(lx + s * 0.04, legH * 0.74, -0.06, chunky ? 0.34 : 0.3, legH * 0.62, 0.44, shadeHex(pal.a, 0.95), { top: shadeHex(pal.a, 1.02) });
    leg.box(lx + s * 0.04, legH * 0.3, -0.12, 0.2, legH * 0.5, 0.2, shadeHex(pal.a, 0.86));
    leg.box(lx + s * 0.04, 0.05, 0.0, 0.3, 0.1, 0.38, pal.b, { ao: 0 });
    for (const t of [-1, 0, 1]) leg.box(lx + s * 0.04 + t * 0.09, 0.04, 0.22, 0.07, 0.07, 0.09, 0xfff6e8, { ao: 0 });
    parts.legs.push(leg);
  }
  // tiny arms
  parts.arms = [];
  for (const s of [-1, 1]) {
    const ax = s * (w / 2 + 0.01);
    const arm = new Part('arm', ax, by - 0.02, d / 2 - 0.14, body);
    arm.box(ax + s * 0.03, by - 0.1, d / 2 - 0.06, 0.1, 0.22, 0.12, shadeHex(pal.a, 0.92), { rx: 0.5 });
    arm.box(ax + s * 0.03, by - 0.21, d / 2 + 0.04, 0.11, 0.06, 0.1, 0xfff6e8, { ao: 0 });
    parts.arms.push(arm);
  }
  // head: forehead block with the eyes, a long snout and a toothy jaw
  const hs = chunky ? 0.74 : 0.66;
  const hp = [0, by + h * 0.32, d / 2 - 0.02];
  body.box(0, hp[1] + 0.06, hp[2] - 0.02, w * 0.56, 0.46, 0.42, pal.a); // neck
  const head = parts.head = new Part('head', hp[0], hp[1], hp[2]);
  const hc = [0, hp[1] + 0.3, hp[2] + hs * 0.34];
  head.box(0, hc[1] + hs * 0.18, hc[2] - hs * 0.18, hs * 0.92, hs * 0.62, hs * 0.62, pal.a, { top: shadeHex(pal.a, 1.08) });
  head.box(0, hc[1] - hs * 0.08, hc[2] + hs * 0.26, hs * 0.8, hs * 0.44, hs * 0.76, pal.a, { top: shadeHex(pal.a, 1.06) });
  head.box(0, hc[1] - hs * 0.4, hc[2] + hs * 0.2, hs * 0.74, hs * 0.18, hs * 0.8, pal.b);
  const sf = hc[2] + hs * 0.64;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) head.box(s * hs * 0.36, hc[1] - hs * 0.32, sf - 0.06 - i * hs * 0.17, 0.05, 0.08, 0.05, 0xfffaf0, { ao: 0 });
  for (const i of [-1, 0, 1]) head.box(i * hs * 0.15, hc[1] - hs * 0.32, sf - 0.03, 0.05, 0.08, 0.05, 0xfffaf0, { ao: 0 });
  for (const s of [-1, 1]) head.box(s * hs * 0.14, hc[1] + hs * 0.06, sf + 0.005, 0.06, 0.05, 0.03, DARK, { ao: 0 });
  // brow ridge over the eyes
  const fz = hc[2] - hs * 0.18 + hs * 0.31;
  head.box(0, hc[1] + hs * 0.44, fz - 0.03, hs * 0.94, 0.08, 0.12, sp.glowEyes ? pal.c : shadeHex(pal.a, 0.85));
  const eh = parts.eyes = new Part('eyes', 0, hc[1] + hs * 0.29, fz, head);
  eyes(eh, 0, hc[1] + hs * 0.29, fz + 0.01, hs * 0.26, hs * 0.2, hs * 0.2, pal, sp.glowEyes);
  if (sp.horns) horns(head, sp.horns, [0, hc[1], hc[2] - hs * 0.18], hs, pal);
  headTop(head, sp.top, [0, hc[1], hc[2] - hs * 0.18], hs, pal);
  // tail: tapering blocks that swing as one
  const tp = [0, by + 0.02, -d / 2];
  const tail = parts.tail = new Part('tail', tp[0], tp[1], tp[2], body);
  for (let i = 0; i < 4; i++) {
    const k = 1 - i * 0.21;
    tail.box(0, tp[1] + 0.02 - i * 0.07, tp[2] - 0.14 - i * 0.3, w * 0.62 * k, h * 0.58 * k, 0.34, i % 2 ? shadeHex(pal.a, 0.96) : pal.a, { top: shadeHex(pal.a, 1.05) });
  }
  if (sp.sail || sp.plates) for (let i = 0; i < 3; i++) tail.box(0, tp[1] + h * 0.3 - i * 0.08, tp[2] - 0.2 - i * 0.3, 0.05, 0.14, 0.1, pal.c, { ao: 0 });
  else tail.box(0, tp[1] - 0.2, tp[2] - 1.18, 0.12, 0.12, 0.16, pal.c);
  return parts;
}

const BUILDERS = { quad: buildQuad, blob: buildBlob, biped: buildBiped, flyer: buildFlyer, bug: buildBug, serpent: buildSerpent, dino: buildDino };

// ---------- template cache & instantiation ----------
const cache = new Map();

function partList(parts) {
  const out = [];
  const add = p => { if (p && !out.includes(p)) out.push(p); };
  add(parts.body); add(parts.head); add(parts.eyes); add(parts.tail);
  (parts.legs || []).forEach(add); (parts.arms || []).forEach(add); (parts.wings || []).forEach(add); (parts.segs || []).forEach(add);
  return out;
}

function getTemplate(sp, mut) {
  const key = sp.id + ':' + mut;
  if (cache.has(key)) return cache.get(key);
  const pal = { ...sp.pal, ...(MUT_PAL[mut] || {}) };
  const parts = BUILDERS[sp.arche](sp, pal);
  const list = partList(parts);
  const geo = new Map();
  for (const p of list) geo.set(p, { std: p.b.empty ? null : p.b.build(), glow: p.g.empty ? null : p.g.build() });
  // hit boxes in model space (unscaled)
  const boxOf = p => {
    const g = geo.get(p).std; if (!g) return null;
    const a = p.abs();
    return g.boundingBox.clone().translate(new THREE.Vector3(a[0], a[1], a[2]));
  };
  let body = boxOf(parts.body);
  const head = parts.head ? boxOf(parts.head) : body.clone();
  if (sp.arche === 'blob') {
    head.min.y = head.max.y * 0.45; // eyes band counts as the "head"
    body = body.clone(); body.max.y = head.min.y;
  }
  if (sp.arche === 'serpent') body = new THREE.Box3(new THREE.Vector3(-0.3, 0.25, -2.6), new THREE.Vector3(0.3, 0.75, -0.2));
  for (const l of parts.legs || []) { const b = boxOf(l); if (b) body.union(b); }
  const full = body.clone().union(head);
  const t = { parts, list, geo, hit: { head, body }, height: full.max.y, radius: Math.max(full.max.x - full.min.x, full.max.z - full.min.z) * 0.5 };
  cache.set(key, t);
  return t;
}

function materialFor(mut) {
  return mut === 'rainbow' ? MAT.rainbow : mut === 'diamond' ? MAT.diamond : mut === 'gold' ? MAT.gold : MAT.std;
}

// Returns { root, rig: {body, head, eyes, tail, legs[], arms[], wings[], segs[]}, hit, height, radius }
export function makeCritterModel(sp, mut = 'normal', shadows = true, scale = sp.size) {
  const t = getTemplate(sp, mut);
  const mat = materialFor(mut);
  const root = new THREE.Group();
  const nodes = new Map();
  for (const p of t.list) {
    const n = new THREE.Group();
    n.position.set(p.p[0], p.p[1], p.p[2]);
    const g = t.geo.get(p);
    if (g.std) { const m = new THREE.Mesh(g.std, mat); m.castShadow = shadows; n.add(m); }
    if (g.glow) n.add(new THREE.Mesh(g.glow, MAT.glow));
    nodes.set(p, n);
  }
  for (const p of t.list) (p.parent ? nodes.get(p.parent) : root).add(nodes.get(p));
  const P = t.parts;
  const rig = {
    body: nodes.get(P.body), head: P.head ? nodes.get(P.head) : null, eyes: P.eyes ? nodes.get(P.eyes) : null,
    tail: P.tail ? nodes.get(P.tail) : null,
    legs: (P.legs || []).map(p => nodes.get(p)), arms: (P.arms || []).map(p => nodes.get(p)),
    wings: (P.wings || []).map(p => nodes.get(p)), segs: (P.segs || []).map(p => nodes.get(p)),
  };
  root.scale.setScalar(scale);
  return { root, rig, hit: t.hit, height: t.height * scale, radius: t.radius * scale };
}

// ---------- player avatar (blocky R6-style proportions, original "pal ranger" outfit) ----------
export function makeAvatar(colors = {}) {
  const c = { skin: 0xf4c9a0, jacket: 0x1fa89a, jacket2: 0x168074, trim: 0xffa630, tee: 0xfdf6e8, pants: 0x3b4a6b, boot: 0x6b4428,
    hat: 0xd9b26c, hatBand: 0xe0582e, hair: 0x4a2c1a, pack: 0x9a6233, pack2: 0x7a4a24, glove: 0x3a3442, ...colors };
  const root = new THREE.Group();
  const mk = (build, px, py, pz) => {
    const pivot = new THREE.Group(); pivot.position.set(px, py, pz);
    const b = new BoxBuilder({ round: 0.16 }); build(b);
    const m = new THREE.Mesh(b.build(), MAT.std); m.castShadow = true; pivot.add(m);
    return pivot;
  };
  // units: 1 = 1 stud. Legs 2, torso 2, head 1.25: about 5.3 tall.
  const torso = mk(b => {
    b.box(0, 1, 0, 2, 2, 1, c.jacket, { top: shadeHex(c.jacket, 1.06) });
    b.box(0, 1.15, 0.47, 0.62, 1.55, 0.1, c.tee, { round: 0.04 });          // tee under open jacket
    b.box(-0.55, 0.95, 0.5, 0.42, 0.42, 0.08, c.jacket2, { round: 0.06 });  // pockets
    b.box(0.55, 0.95, 0.5, 0.42, 0.42, 0.08, c.jacket2, { round: 0.06 });
    b.box(-0.55, 1.12, 0.53, 0.44, 0.1, 0.06, c.trim, { flat: true });
    b.box(0.55, 1.12, 0.53, 0.44, 0.1, 0.06, c.trim, { flat: true });
    b.box(0, 1.92, 0.05, 1.5, 0.22, 1.02, c.trim, { round: 0.08 });        // collar
    b.box(0, 0.18, 0, 2.04, 0.28, 1.04, c.pack2, { round: 0.08 });          // belt
    b.box(0, 0.18, 0.53, 0.32, 0.22, 0.05, 0xffd85a, { flat: true });       // buckle
    b.box(0, 1.15, 0.535, 0.3, 0.3, 0.02, c.trim, { flat: true });          // paw badge
    b.box(-0.62, 1.05, -0.05, 0.16, 1.9, 1.08, c.pack2, { round: 0.05 });  // straps
    b.box(0.62, 1.05, -0.05, 0.16, 1.9, 1.08, c.pack2, { round: 0.05 });
    // backpack
    b.box(0, 1.05, -0.85, 1.55, 1.7, 0.7, c.pack, { top: shadeHex(c.pack, 1.08), round: 0.2 });
    b.box(0, 1.6, -0.86, 1.6, 0.6, 0.76, c.pack2, { round: 0.18 });        // flap
    b.box(0, 0.62, -1.22, 0.9, 0.55, 0.12, c.pack2, { round: 0.08 });       // front pocket
    b.box(0, 1.5, -1.23, 0.28, 0.2, 0.06, 0xffd85a, { flat: true });
  }, 0, 2, 0);
  const headPivot = new THREE.Group(); headPivot.position.set(0, 4, 0);
  const hb = new BoxBuilder({ round: 0.3 });
  hb.box(0, 0.64, 0, 1.28, 1.28, 1.28, c.skin, { ao: 0.08 });
  // hair below the hat
  hb.box(0, 0.98, -0.12, 1.34, 0.48, 1.12, c.hair, { round: 0.2 });
  hb.box(-0.6, 0.78, -0.05, 0.18, 0.55, 0.9, c.hair, { round: 0.08 });
  hb.box(0.6, 0.78, -0.05, 0.18, 0.55, 0.9, c.hair, { round: 0.08 });
  hb.box(0.28, 1.12, 0.6, 0.6, 0.26, 0.18, c.hair, { round: 0.08, rz: 0.25 }); // fringe
  // ranger hat
  hb.box(0, 1.28, 0, 2.1, 0.12, 2.1, c.hat, { round: 0.06, top: shadeHex(c.hat, 1.08) });
  hb.box(0, 1.55, -0.02, 1.36, 0.52, 1.36, c.hat, { round: 0.22, top: shadeHex(c.hat, 1.08) });
  hb.box(0, 1.38, -0.02, 1.4, 0.16, 1.4, c.hatBand, { round: 0.05 });
  hb.box(0.62, 1.5, 0.3, 0.1, 0.4, 0.16, 0xffffff, { round: 0.04, rz: -0.4 }); // feather
  const headMesh = new THREE.Mesh(hb.build(), MAT.std); headMesh.castShadow = true;
  headPivot.add(headMesh);
  const ft = faceTexture();
  let face = null;
  if (ft) {
    face = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.08), new THREE.MeshBasicMaterial({ map: ft.clone(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    face.material.map.repeat.set(0.5, 1); face.material.map.needsUpdate = true;
    face.position.set(0, 0.6, 0.645);
    headPivot.add(face);
  }
  const arm = s => mk(b => {
    b.box(0, -0.75, 0, 1, 1.9, 1, c.jacket, { top: shadeHex(c.jacket, 1.06) });
    b.box(0, -1.1, 0, 1.04, 0.22, 1.04, c.trim, { round: 0.06 });            // cuff
    b.box(0, -1.55, 0, 0.94, 0.7, 0.94, c.glove);
  }, s * 1.5, 3.85, 0);
  const leg = s => mk(b => {
    b.box(0, -0.9, 0, 0.98, 1.8, 1, c.pants, { top: shadeHex(c.pants, 1.05) });
    b.box(s * 0.5, -0.75, 0.1, 0.06, 0.5, 0.42, shadeHex(c.pants, 0.82), { flat: false, round: 0.02 }); // side pocket
    b.box(0, -1.7, 0.08, 1.04, 0.62, 1.16, c.boot, { top: shadeHex(c.boot, 1.1) });
    b.box(0, -1.96, 0.1, 1.08, 0.12, 1.2, 0x2a1d14, { round: 0.04 });
  }, s * 0.5, 2, 0);
  const armL = arm(-1), armR = arm(1), legL = leg(-1), legR = leg(1);
  root.add(torso, headPivot, armL, armR, legL, legR);
  return { root, rig: { torso, head: headPivot, armL, armR, legL, legR, face } };
}

// ---------- rifles ----------
const rifleCache = new Map();
export function makeRifle(r) {
  if (!rifleCache.has(r.id)) {
    const b = new BoxBuilder({ round: 0.22 });
    const g = new BoxBuilder();
    const body = r.color, dark = 0x2a2c34, metal = 0x9aa3b5, accent = shadeHex(r.color, 0.72);
    // stock -> barrel along +z
    b.box(0, -0.14, -0.62, 0.26, 0.46, 0.62, body, { top: shadeHex(body, 1.12) });
    b.box(0, -0.16, -0.95, 0.3, 0.52, 0.1, dark);                              // butt pad
    b.box(0, -0.02, -0.22, 0.22, 0.26, 0.3, accent);                            // wrist
    b.box(0, 0, 0.18, 0.32, 0.36, 0.96, body, { top: shadeHex(body, 1.12) });  // receiver
    b.box(0, -0.34, 0.02, 0.18, 0.44, 0.22, dark, { rx: 0.28 });               // grip
    b.box(0, -0.2, 0.28, 0.06, 0.16, 0.3, dark, { round: 0.03 });               // trigger guard
    b.box(0, -0.12, 0.78, 0.26, 0.22, 0.5, accent);                             // handguard
    b.box(0, 0.02, 1.0 + r.zoom * 0.03, 0.12, 0.12, 1.15 + r.zoom * 0.08, metal, { round: 0.05 }); // barrel
    b.box(0, 0.02, 1.62 + r.zoom * 0.07, 0.22, 0.22, 0.22, dark, { round: 0.06 }); // muzzle
    b.box(0, 0.33, 0.16, 0.17, 0.17, 0.86, dark, { round: 0.08 });             // scope tube
    b.box(0, 0.33, 0.6, 0.25, 0.25, 0.16, dark, { round: 0.08 });
    b.box(0, 0.33, -0.28, 0.24, 0.24, 0.14, dark, { round: 0.08 });
    b.box(0, 0.2, 0.16, 0.1, 0.1, 0.3, dark, { round: 0.03 });                  // scope mount
    g.box(0, 0.33, 0.69, 0.15, 0.15, 0.02, r.dart, { flat: true, ao: 0 });     // lens
    g.box(0, -0.02, 0.42, 0.33, 0.07, 0.36, r.dart, { flat: true, ao: 0 });    // energy cell
    g.box(0, 0.02, 1.74 + r.zoom * 0.07, 0.1, 0.1, 0.02, r.dart, { flat: true, ao: 0 });
    if (r.id === 'frost' || r.id === 'star' || r.id === 'thunder') {
      g.box(0.17, 0.02, 0.72, 0.04, 0.08, 0.5, r.dart, { flat: true, ao: 0 });
      g.box(-0.17, 0.02, 0.72, 0.04, 0.08, 0.5, r.dart, { flat: true, ao: 0 });
    }
    if (r.id === 'twig') { b.box(0.1, 0.22, -0.25, 0.06, 0.2, 0.06, 0x5fbf4a, { round: 0.02 }); b.box(0.16, 0.3, -0.25, 0.16, 0.06, 0.12, 0x7fd65a, { round: 0.02 }); }
    if (r.id === 'star') { g.box(0, 0.5, -0.5, 0.06, 0.18, 0.18, 0xffffff, { flat: true, ao: 0, rx: 0.78 }); }
    rifleCache.set(r.id, { std: b.build(), glow: g.build() });
  }
  const { std, glow } = rifleCache.get(r.id);
  const grp = new THREE.Group();
  const m = new THREE.Mesh(std, MAT.std); m.castShadow = true;
  grp.add(m, new THREE.Mesh(glow, MAT.glow));
  return grp;
}

// ---------- pal cube (capture container) ----------
let cubeGeo = null;
export function makePalCube(rarityHex) {
  if (!cubeGeo) {
    const b = new BoxBuilder();
    const e = 0.08;
    for (const [x, y, z, sx, sy, sz] of [
      [0, 0.5, 0.5, 1 + e, e, e], [0, 0.5, -0.5, 1 + e, e, e], [0, -0.5, 0.5, 1 + e, e, e], [0, -0.5, -0.5, 1 + e, e, e],
      [0.5, 0, 0.5, e, 1, e], [-0.5, 0, 0.5, e, 1, e], [0.5, 0, -0.5, e, 1, e], [-0.5, 0, -0.5, e, 1, e],
      [0.5, 0.5, 0, e, e, 1], [-0.5, 0.5, 0, e, e, 1], [0.5, -0.5, 0, e, e, 1], [-0.5, -0.5, 0, e, e, 1],
    ]) b.box(x, y, z, sx, sy, sz, 0xffffff, { flat: true, ao: 0 });
    cubeGeo = b.build();
  }
  const grp = new THREE.Group();
  const frame = new THREE.Mesh(cubeGeo, new THREE.MeshBasicMaterial({ color: rarityHex }));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.98), new THREE.MeshBasicMaterial({ color: rarityHex, transparent: true, opacity: 0.22, depthWrite: false }));
  grp.add(glass, frame);
  return grp;
}
