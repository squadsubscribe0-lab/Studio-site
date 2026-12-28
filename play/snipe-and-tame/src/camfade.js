import * as THREE from '../vendor/three.module.min.js';

// Signs and boards that sit between the camera and the player fade out,
// so the view is never covered by the back of a sign (the way Roblox
// fades parts that block the camera).
const list = [];
const _box = new THREE.Box3(), _ray = new THREE.Ray(), _hit = new THREE.Vector3(), _wp = new THREE.Vector3();

export function camFade(...meshes) {
  for (const m of meshes) {
    if (!m || !m.material || list.some(e => e.m === m)) continue;
    m.material = m.material.clone();
    m.material.transparent = true;
    list.push({ m, o: 1 });
  }
}

export function updateCamFade(cam, head, dt) {
  const len = cam.distanceTo(head), near = len > 0.5;
  _ray.origin.copy(head); _ray.direction.subVectors(cam, head).normalize();
  for (const e of list) {
    const m = e.m;
    let top = m; while (top.parent) top = top.parent;
    if (!top.isScene || !m.visible) continue;
    m.getWorldPosition(_wp);
    let block = false;
    if (near && _wp.distanceToSquared(cam) < 900) {
      _box.setFromObject(m).expandByScalar(0.7);
      block = _box.containsPoint(cam) || (_ray.intersectBox(_box, _hit) !== null && _hit.distanceTo(head) < len + 0.7);
    }
    const want = block ? 0.12 : 1;
    e.o += (want - e.o) * Math.min(1, dt * (block ? 14 : 5));
    if (Math.abs(e.o - want) < 0.01) e.o = want;
    m.material.opacity = e.o;
    m.material.depthWrite = e.o > 0.98;
  }
}
