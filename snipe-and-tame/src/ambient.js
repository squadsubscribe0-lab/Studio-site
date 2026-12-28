import * as THREE from '../vendor/three.module.min.js';
import { BoxBuilder } from './blocks.js';
import { terrainH, zoneIndexAt } from './world.js';
import { emit } from './fx.js';
import { rand } from './util.js';

// Ambient life around the player: butterflies, drifting leaves, fireflies, snow, desert dust and embers.
let flies = [], scene, rate = 1;
const _p = new THREE.Vector3(), _v = new THREE.Vector3();
const COLORS = [0xffd84a, 0xff8ac0, 0x8fd0ff, 0xffffff, 0xff9a4a];
const BUTTERFLY_ZONES = new Set([0, 1, 7, 8]);

export function initAmbient(sc, q) {
  scene = sc; rate = q.decor;
  const n = Math.round(14 * q.decor);
  for (let i = 0; i < n; i++) {
    const col = COLORS[i % COLORS.length];
    const b = new BoxBuilder();
    b.box(-0.22, 0, 0, 0.4, 0.04, 0.34, col, { flat: true, ao: 0 });
    b.box(0, 0, 0, 0.08, 0.08, 0.36, 0x2a2224, { flat: true, ao: 0 });
    const lw = new BoxBuilder(); lw.box(0.22, 0, 0, 0.4, 0.04, 0.34, col, { flat: true, ao: 0 });
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const g = new THREE.Group();
    const wl = new THREE.Mesh(b.build(), mat), wr = new THREE.Mesh(lw.build(), mat);
    g.add(wl, wr);
    g.scale.setScalar(1.6);
    scene.add(g);
    flies.push({ g, wl, wr, home: new THREE.Vector3(rand(-40, 40), 0, rand(4, 150)), ph: rand(0, 10), sp: rand(0.6, 1.2) });
  }
}

export function updateAmbient(dt, t, player) {
  // butterflies flutter around a home point in the first two zones and drift toward the player's area
  for (const f of flies) {
    if (Math.abs(f.home.z - player.z) > 70) { f.home.set(player.x + rand(-35, 35), 0, Math.max(4, player.z + rand(-40, 60))); }
    f.ph += dt * f.sp;
    const x = f.home.x + Math.sin(f.ph * 0.9) * 6 + Math.sin(f.ph * 2.3) * 1.5;
    const z = f.home.z + Math.cos(f.ph * 0.7) * 6;
    const y = terrainH(x, z) + 2.2 + Math.sin(f.ph * 3.1) * 0.8;
    const zi = zoneIndexAt(z);
    f.g.visible = BUTTERFLY_ZONES.has(zi);
    f.g.position.set(x, y, z);
    f.g.rotation.y = Math.atan2(Math.cos(f.ph * 0.9) * 0.9, -Math.sin(f.ph * 0.7) * 0.7);
    const flap = Math.sin(t * 22 + f.ph * 7) * 1.1;
    f.wl.rotation.z = flap; f.wr.rotation.z = -flap;
  }
  // particles around the camera focus
  const zi = zoneIndexAt(player.z);
  const k = dt * rate;
  const around = (r, h) => _p.set(player.x + rand(-r, r), player.y + rand(h * 0.3, h), player.z + rand(-r * 0.6, r * 1.4));
  if (zi === 0 && Math.random() < k * 3) emit(around(30, 16), Math.random() < 0.5 ? 0xffb8d2 : 0x8fe06a, { vel: _v.set(rand(0.5, 1.5), -1.4, rand(-0.5, 0.5)), gravity: 0, drag: 1, size: 0.3, life: 6, shrink: false });
  if (zi === 1) {
    if (Math.random() < k * 4) emit(around(28, 18), 0x6fbf5a, { vel: _v.set(rand(-0.6, 0.6), -1.2, rand(-0.6, 0.6)), gravity: 0, drag: 1, size: 0.3, life: 6, shrink: false });
    if (Math.random() < k * 6) emit(around(24, 8), 0xeaff7a, { vel: _v.set(rand(-0.6, 0.6), rand(-0.3, 0.5), rand(-0.6, 0.6)), gravity: 0, drag: 1, size: 0.16, life: 3 });
  }
  if (zi === 2 && Math.random() < k * 6) emit(around(30, 6), 0xf1dca0, { vel: _v.set(rand(3, 6), rand(-0.2, 0.3), rand(-1, 1)), gravity: 0, drag: 1, size: 0.18, life: 3 });
  if (zi === 3 && Math.random() < k * 30) emit(around(34, 24), 0xffffff, { vel: _v.set(rand(-0.8, 0.8), -3.2, rand(-0.8, 0.8)), gravity: 0, drag: 1, size: 0.2, life: 7, shrink: false });
  // the ten newer biomes
  const r = Math.random();
  if (zi === 5 && r < k * 8) emit(around(28, 4), 0xcff6ff, { vel: _v.set(rand(-0.3, 0.3), rand(1.2, 2.4), rand(-0.3, 0.3)), gravity: 0, drag: 1, size: 0.22, life: 3 }); // lagoon bubbles
  if (zi === 6 && r < k * 12) emit(around(24, 10), Math.random() < 0.5 ? 0x7af0ff : 0xc08aff, { vel: _v.set(rand(-0.4, 0.4), rand(-0.2, 0.6), rand(-0.4, 0.4)), gravity: 0, drag: 1, size: 0.2, life: 4 }); // glowing spores
  if (zi === 7 && r < k * 5) emit(around(30, 18), 0x9ad86a, { vel: _v.set(rand(1, 2.4), -1, rand(-0.4, 0.4)), gravity: 0, drag: 1, size: 0.34, life: 6, shrink: false }); // bamboo leaves
  if (zi === 8 && r < k * 10) emit(around(30, 18), [0xff9ad6, 0xffe35a, 0x8fe0ff, 0xffffff][Math.floor(Math.random() * 4)], { vel: _v.set(rand(-0.5, 0.5), -1.6, rand(-0.5, 0.5)), gravity: 0, drag: 1, size: 0.24, life: 6, shrink: false }); // sprinkles
  if (zi === 9 && r < k * 26) emit(around(32, 22), 0xaabbdd, { vel: _v.set(rand(-1, 0), -14, rand(-0.5, 0.5)), gravity: 0, drag: 1, size: 0.12, life: 1.6, shrink: false }); // rain
  if (zi === 10 && r < k * 10) emit(around(28, 12), [0xff7ad9, 0x7af0ff, 0xffe35a, 0x9b7bff][Math.floor(Math.random() * 4)], { vel: _v.set(rand(-0.4, 0.4), rand(0.2, 0.8), rand(-0.4, 0.4)), gravity: 0, drag: 1, size: 0.2, life: 3 }); // prism glints
  if (zi === 11 && r < k * 6) emit(around(26, 3), 0x9fb89a, { vel: _v.set(rand(-0.3, 0.3), rand(0.4, 1), rand(-0.3, 0.3)), gravity: 0, drag: 1, size: 0.5, life: 5 }); // bog mist
  if (zi === 11 && r > 1 - k * 5) emit(around(22, 6), 0xd8ff6a, { vel: _v.set(rand(-0.8, 0.8), rand(-0.3, 0.6), rand(-0.8, 0.8)), gravity: 0, drag: 1, size: 0.16, life: 3 }); // fireflies
  if (zi === 12 && r < k * 8) emit(around(26, 6), Math.random() < 0.7 ? 0xffb347 : 0xfff2a0, { vel: _v.set(rand(-2, 2), rand(1, 3), rand(-2, 2)), gravity: 4, drag: 1, size: 0.14, life: 1.2 }); // sparks
  if (zi === 13 && r < k * 5) emit(around(34, 4), 0xffffff, { vel: _v.set(rand(1.5, 3), rand(-0.2, 0.2), rand(-0.5, 0.5)), gravity: 0, drag: 1, size: 0.6, life: 6, shrink: false }); // cloud wisps
  if (zi === 14 && r < k * 14) emit(around(36, 26), Math.random() < 0.7 ? 0xffffff : 0xc8a0ff, { vel: _v.set(rand(-4, -1), rand(-3, -1), rand(-1, 1)), gravity: 0, drag: 1, size: 0.16, life: 3 }); // falling stars
  if (zi === 4 && Math.random() < k * 14) emit(around(30, 6), Math.random() < 0.6 ? 0xff7a2a : 0xffc24a, { vel: _v.set(rand(-0.6, 0.6), rand(2, 4), rand(-0.6, 0.6)), gravity: 0, drag: 1, size: 0.2, life: 4 });
}
