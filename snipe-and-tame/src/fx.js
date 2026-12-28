import * as THREE from '../vendor/three.module.min.js';
import { bus } from './state.js';

// Pooled cube particles in one InstancedMesh (unlit, per-instance colour).
const MAX = 700;
let mesh, parts = [], cursor = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();

export function initFx(scene) {
  mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  for (let i = 0; i < MAX; i++) {
    parts.push({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0.3, g: -20, spin: 0, rot: 0, drag: 1, shrink: true });
    mesh.setColorAt(i, _c.setHex(0xffffff));
    _m.makeScale(0, 0, 0); mesh.setMatrixAt(i, _m);
  }
  scene.add(mesh);
}

export function emit(pos, color, o = {}) {
  const p = parts[cursor];
  p.life = p.max = o.life ?? 0.8;
  p.p.copy(pos);
  const sp = o.speed ?? 6;
  if (o.vel) p.v.copy(o.vel);
  else p.v.set((Math.random() - 0.5) * 2, Math.random() * (o.up ?? 1.2), (Math.random() - 0.5) * 2).normalize().multiplyScalar(sp * (0.5 + Math.random() * 0.7));
  p.s = (o.size ?? 0.3) * (0.7 + Math.random() * 0.6);
  p.g = o.gravity ?? -18; p.spin = (Math.random() - 0.5) * 12; p.rot = Math.random() * 6;
  p.drag = o.drag ?? 0.985; p.shrink = o.shrink !== false;
  mesh.setColorAt(cursor, _c.setHex(color));
  mesh.instanceColor.needsUpdate = true;
  cursor = (cursor + 1) % MAX;
}

export function burst(pos, color, n = 14, o = {}) {
  const colors = Array.isArray(color) ? color : [color];
  for (let i = 0; i < n; i++) emit(pos, colors[i % colors.length], o);
}

export function ring(pos, color, n = 18, speed = 9, y = 0.3) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    emit(pos, color, { vel: new THREE.Vector3(Math.cos(a) * speed, y, Math.sin(a) * speed), gravity: 0, life: 0.5, size: 0.35, drag: 0.92 });
  }
}

export function updateFx(dt) {
  if (!mesh) return;
  for (let i = 0; i < MAX; i++) {
    const p = parts[i];
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { _m.makeScale(0, 0, 0); mesh.setMatrixAt(i, _m); continue; }
    p.v.y += p.g * dt;
    p.v.multiplyScalar(Math.pow(p.drag, dt * 60));
    p.p.addScaledVector(p.v, dt);
    p.rot += p.spin * dt;
    const k = p.shrink ? Math.min(1, p.life / p.max * 1.6) : 1;
    _e.set(p.rot, p.rot * 0.7, 0); _q.setFromEuler(_e);
    _s.setScalar(p.s * k);
    _m.compose(p.p, _q, _s);
    mesh.setMatrixAt(i, _m);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// Floating text is drawn by the UI layer, positioned in 3D.
export function floatText(pos, text, cls = '') { bus.emit('floatText', pos.clone(), text, cls); }
