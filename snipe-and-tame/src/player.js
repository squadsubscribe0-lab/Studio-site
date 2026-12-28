import * as THREE from '../vendor/three.module.min.js';
import { makeAvatar, makeRifle, makePalCube, makeCritterModel } from './models.js';
import { terrainH, groundAt, collidersNear, isWalkableCell, isLava, BOUNDS, segmentHitWorld, zoneIndexAt } from './world.js';
import { segmentCritters } from './critters.js';
import { S, bus, moveSpeed, carryCap, rifleStats, palById } from './state.js';
import { RIFLES, SPECIES_BY_ID, RARITIES, RARITY_INDEX } from './config.js';
import { clamp, damp, lerp } from './util.js';
import * as FX from './fx.js';

export const SPAWN = new THREE.Vector3(0, 4, -72);
const R = 0.75, STEP = 1.3, HEAD = 5;

export const P = {
  pos: SPAWN.clone(), vy: 0, onGround: true, yaw: 0, pitch: -0.08, bodyYaw: 0,
  scoped: false, scopeK: 0, camDist: 10, moving: false, speed: 0, lastFire: -9, walkPh: 0,
  carry: [], avatar: null, rifleMesh: null, rifleId: null, buddy: null, buddyUid: null,
  camera: null, aim: { point: new THREE.Vector3(), critter: null, part: null, dist: 0 },
  justLanded: 0, frozen: false, inBase: true, baseFov: 70,
};
let scene;
const BASE_FOV = 70;

export function initPlayer(sc, camera) {
  scene = sc;
  P.camera = camera;
  P.avatar = makeAvatar();
  scene.add(P.avatar.root);
  P.pos.y = terrainH(P.pos.x, P.pos.z);
  equipRifle();
  bus.on('rifle', equipRifle);
}

function equipRifle() {
  const r = RIFLES[S.rifle];
  if (P.rifleId === r.id) return;
  if (P.rifleMesh) P.rifleMesh.parent.remove(P.rifleMesh);
  P.rifleMesh = makeRifle(r);
  P.rifleMesh.scale.setScalar(1.5);
  P.rifleMesh.rotation.x = Math.PI / 2;
  P.rifleMesh.position.set(0, -1.75, 0.15);
  P.avatar.rig.armR.add(P.rifleMesh);
  P.rifleId = r.id;
}

export function muzzleWorld(out) {
  if (P.scoped) { out.copy(P.camera.position); out.y -= 0.35; return out; }
  out.set(0, 0.02, 1.9);
  P.rifleMesh.updateWorldMatrix(true, false);
  return P.rifleMesh.localToWorld(out);
}

function blocked(x, z, feet) {
  if (Math.abs(x) > BOUNDS.x || z < BOUNDS.zMin || z > BOUNDS.zMax) return true;
  for (const [ox, oz] of [[R, 0], [-R, 0], [0, R], [0, -R], [0, 0]]) {
    const sx = x + ox, sz = z + oz;
    if (!isWalkableCell(sx, sz)) return true;
    if (terrainH(sx, sz) > feet + STEP) return true;
  }
  for (const c of collidersNear(x, z, R + 1, _near)) {
    if (!c.solid) continue;
    if (x + R <= c.min[0] || x - R >= c.max[0] || z + R <= c.min[2] || z - R >= c.max[2]) continue;
    if (c.max[1] <= feet + STEP) continue; // can step onto it
    if (c.min[1] >= feet + HEAD) continue; // overhead
    return true;
  }
  return false;
}
const _near = [];

const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _v = new THREE.Vector3(), _camTarget = new THREE.Vector3();
export function updatePlayer(dt, t, input) {
  const st = rifleStats();
  // look
  const sens = S.settings.sens * 0.0024 * (P.scoped ? 1 / Math.max(1, RIFLES[S.rifle].zoom * 0.8) : 1);
  P.yaw -= input.look.dx * sens;
  P.pitch -= input.look.dy * sens * (S.settings.invertY ? -1 : 1);
  P.pitch = clamp(P.pitch, -1.25, 1.1);
  input.look.dx = input.look.dy = 0;

  P.scoped = input.scope && !P.frozen;
  P.scopeK = damp(P.scopeK, P.scoped ? 1 : 0, 14, dt);

  // move
  _fwd.set(Math.sin(P.yaw), 0, Math.cos(P.yaw));
  _right.set(-Math.cos(P.yaw), 0, Math.sin(P.yaw));
  const mv = P.frozen ? { x: 0, y: 0 } : input.move;
  _v.set(0, 0, 0).addScaledVector(_fwd, mv.y).addScaledVector(_right, mv.x);
  const ml = Math.min(1, _v.length());
  if (ml > 0.01) _v.normalize();
  let spd = moveSpeed() * (1 - 0.05 * P.carry.length) * (P.scoped ? 0.45 : 1);
  const target = ml * spd;
  P.speed = damp(P.speed, target, 12, dt);
  P.moving = P.speed > 0.5;
  if (P.moving) {
    const dx = _v.x * P.speed * dt, dz = _v.z * P.speed * dt;
    if (!blocked(P.pos.x + dx, P.pos.z, P.pos.y)) P.pos.x += dx; else if (isLava(P.pos.x + dx * 3, P.pos.z)) lavaBounce();
    if (!blocked(P.pos.x, P.pos.z + dz, P.pos.y)) P.pos.z += dz; else if (isLava(P.pos.x, P.pos.z + dz * 3)) lavaBounce();
    S.stats.moved = 1;
  }
  // Rocket Dash skill
  if (P.dashT > 0) {
    P.dashT -= dt;
    const dx = P.dashV.x * dt, dz = P.dashV.z * dt;
    if (!blocked(P.pos.x + dx, P.pos.z, P.pos.y)) P.pos.x += dx;
    if (!blocked(P.pos.x, P.pos.z + dz, P.pos.y)) P.pos.z += dz;
    FX.emit(P.pos.clone().setY(P.pos.y + 1.5 + Math.random() * 2), Math.random() < 0.5 ? 0xff8a3d : 0xffe35a, { speed: 2, size: 0.4, life: 0.4, gravity: 0 });
  }
  // gravity / ground
  const g = groundAt(P.pos.x, P.pos.z, P.pos.y, R * 0.7);
  if (input.jump && P.onGround && !P.frozen) { P.vy = 21; P.onGround = false; bus.emit('jump'); }
  input.jump = false;
  P.vy -= 58 * dt;
  P.pos.y += P.vy * dt;
  if (P.pos.y <= g) {
    if (!P.onGround && P.vy < -18) { P.justLanded = 0.15; bus.emit('land', P.pos, -P.vy); }
    P.pos.y = g; P.vy = 0; P.onGround = true;
  } else if (P.pos.y > g + 0.05) P.onGround = P.onGround && P.pos.y - g < 0.6 ? (P.pos.y = g, true) : false;

  if (P.pos.z > 2 && !S.stats.enteredWild) S.stats.enteredWild = 1;
  if (P.scoped && !S.stats.scoped) S.stats.scoped = 1;
  const wasBase = P.inBase;
  P.inBase = P.pos.z < 0;
  if (P.inBase && !wasBase) bus.emit('enterBase');

  // facing
  const aiming = P.scoped || performance.now() / 1000 - P.lastFire < 1.2;
  const faceYaw = aiming || !P.moving ? (aiming ? P.yaw : P.bodyYaw) : Math.atan2(_v.x, _v.z);
  P.bodyYaw = turn(P.bodyYaw, faceYaw, dt * 12);

  animateAvatar(dt, t, aiming);
  updateCamera(dt);
  updateAim();
  updateCarry(dt, t);
  updateBuddy(dt, t);
}

function lavaBounce() {
  if (P._lavaT && performance.now() - P._lavaT < 600) return;
  P._lavaT = performance.now();
  P.vy = 14; P.onGround = false;
  FX.burst(P.pos.clone().setY(P.pos.y + 0.5), [0xff7a1f, 0xffd24a], 12, { speed: 6 });
  bus.emit('lava');
}

function turn(a, b, k) {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + clamp(d, -k, k);
}

let blinkT = 3, landSquash = 0, wasGround = true, stepPh = 0;
function animateAvatar(dt, t, aiming) {
  const { root, rig } = P.avatar;
  root.position.copy(P.pos);
  root.rotation.y = P.bodyYaw;
  const walk = clamp(P.speed / 16, 0, 1.3);
  const prevPh = P.walkPh;
  P.walkPh += dt * (6 + P.speed * 0.5) * (P.moving && P.onGround ? 1 : 0);
  // footsteps on each half cycle
  if (P.moving && P.onGround && Math.floor(prevPh / Math.PI) !== Math.floor(P.walkPh / Math.PI)) bus.emit('step', P.pos, P.speed);
  const sw = Math.sin(P.walkPh) * 0.95 * walk;
  const idle = 1 - clamp(walk * 3, 0, 1);
  const breathe = Math.sin(t * 2.1) * idle;
  if (P.onGround) {
    rig.legL.rotation.x = damp(rig.legL.rotation.x, sw, 20, dt);
    rig.legR.rotation.x = damp(rig.legR.rotation.x, -sw, 20, dt);
  } else {
    // jump pose: tuck one knee, swing the other leg back
    const up = P.vy > 0 ? 1 : 0.5;
    rig.legL.rotation.x = damp(rig.legL.rotation.x, -0.75 * up, 14, dt);
    rig.legR.rotation.x = damp(rig.legR.rotation.x, 0.45, 14, dt);
  }
  const ax = aiming ? -1.3 - P.pitch * 0.85 : P.onGround ? -sw * 0.8 - breathe * 0.04 : -2.4;
  rig.armL.rotation.x = damp(rig.armL.rotation.x, ax, 18, dt);
  rig.armL.rotation.z = damp(rig.armL.rotation.z, aiming ? -0.55 : P.onGround ? -0.06 - breathe * 0.03 : -0.35, 14, dt);
  rig.armL.rotation.y = aiming ? 0.25 : 0;
  // rifle arm: held across the body when walking, raised when aiming
  const rx = aiming ? -Math.PI / 2 - P.pitch : -1.05 + Math.sin(P.walkPh) * 0.12 * walk + breathe * 0.03;
  rig.armR.rotation.x = damp(rig.armR.rotation.x, rx, 18, dt);
  rig.armR.rotation.y = damp(rig.armR.rotation.y, aiming ? 0 : -0.55, 14, dt);
  const kick = clamp(1 - (performance.now() / 1000 - P.lastFire) * 8, 0, 1);
  rig.armR.rotation.x += kick * 0.3;
  rig.head.rotation.x = -P.pitch * 0.4 + breathe * 0.02;
  rig.head.rotation.y = aiming ? 0 : Math.sin(t * 0.37) * 0.25 * idle;
  rig.torso.rotation.y = aiming ? -0.18 : Math.sin(P.walkPh) * 0.08 * walk;
  rig.torso.rotation.x = P.moving ? walk * 0.08 : 0;
  // landing squash and stretch on the whole body
  if (P.onGround && !wasGround) landSquash = clamp(-P._lastVy / 50, 0.15, 0.45);
  wasGround = P.onGround; P._lastVy = P.vy;
  landSquash = Math.max(0, landSquash - dt * 2.2);
  const air = P.onGround ? 0 : clamp(Math.abs(P.vy) / 30, 0, 0.12);
  const sq = landSquash * Math.sin((0.45 - landSquash) / 0.45 * Math.PI + Math.PI * 0.5);
  root.scale.set(1 + sq * 0.25 - air * 0.4, 1 - sq * 0.3 + air, 1 + sq * 0.25 - air * 0.4);
  rig.torso.position.y = 2 + Math.abs(Math.sin(P.walkPh)) * 0.12 * walk + breathe * 0.03;
  rig.head.position.y = 4 + Math.abs(Math.sin(P.walkPh)) * 0.12 * walk + breathe * 0.035;
  rig.armL.position.y = rig.armR.position.y = 3.85 + Math.abs(Math.sin(P.walkPh)) * 0.12 * walk + breathe * 0.03;
  // blinking face
  if (rig.face) {
    blinkT -= dt;
    const shut = blinkT < 0.12;
    rig.face.material.map.offset.x = shut ? 0.5 : 0;
    if (blinkT < 0) blinkT = 2 + Math.random() * 3.5;
  }
  if (P.justLanded > 0) P.justLanded -= dt;
  root.visible = P.scopeK < 0.6;
}

const _ch = new THREE.Vector3(), _cc = new THREE.Vector3();
function updateCamera(dt) {
  const cam = P.camera;
  const k = P.scopeK;
  const head = _camTarget.set(P.pos.x, P.pos.y + 4.6, P.pos.z);
  const cp = Math.cos(P.pitch), sp = Math.sin(P.pitch);
  const dirX = Math.sin(P.yaw) * cp, dirY = sp, dirZ = Math.cos(P.yaw) * cp;
  // third person position, with a little lag-free sprint pull-back
  const want = P.camDist + clamp(P.speed / 16, 0, 1) * 1.2;
  const shoulder = 1.9;
  const rx = -Math.cos(P.yaw), rz = Math.sin(P.yaw);
  let tx = head.x - dirX * want + rx * shoulder, ty = head.y - dirY * want + 0.6, tz = head.z - dirZ * want + rz * shoulder;
  // pull in against trees, rocks, walls and terrain so the view never clips through
  _ch.set(head.x + rx * shoulder * 0.5, head.y + 0.3, head.z + rz * shoulder * 0.5);
  _cc.set(tx, ty, tz);
  const hit = segmentHitWorld(_ch, _cc, 0.6, true);
  let dist = want;
  if (hit >= 0) dist = Math.max(1.6, want * hit - 0.6);
  for (let i = 0; i < 6; i++) {
    tx = head.x - dirX * dist + rx * shoulder; ty = head.y - dirY * dist + 0.6; tz = head.z - dirZ * dist + rz * shoulder;
    if (ty > terrainH(tx, tz) + 0.8) break;
    dist *= 0.75;
  }
  // ease out when the way clears, snap in when blocked
  P._camD = P._camD === undefined ? dist : dist < P._camD ? dist : damp(P._camD, dist, 5, dt);
  dist = P._camD;
  tx = head.x - dirX * dist + rx * shoulder; ty = head.y - dirY * dist + 0.6; tz = head.z - dirZ * dist + rz * shoulder;
  ty = Math.max(ty, terrainH(tx, tz) + 0.8);
  const fx = head.x, fy = head.y, fz = head.z;
  cam.position.set(lerp(tx, fx, k), lerp(ty, fy, k), lerp(tz, fz, k));
  cam.lookAt(cam.position.x + dirX, cam.position.y + dirY, cam.position.z + dirZ);
  P.baseFov = lerp(BASE_FOV + clamp(P.speed / 16, 0, 1) * 4, BASE_FOV / RIFLES[S.rifle].zoom, k);
  if (Math.abs(cam.fov - P.baseFov) > 0.01) { cam.fov = P.baseFov; cam.updateProjectionMatrix(); }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
function updateAim() {
  const cam = P.camera;
  cam.getWorldDirection(_d);
  _a.copy(cam.position).addScaledVector(_d, P.scoped ? 0.5 : P.camDist * 0.9);
  _b.copy(cam.position).addScaledVector(_d, 420);
  const tw = segmentHitWorld(_a, _b, 1.4);
  const hc = segmentCritters(_a, _b);
  const aim = P.aim;
  if (hc && (tw < 0 || hc.t <= tw)) {
    aim.point.lerpVectors(_a, _b, hc.t); aim.critter = hc.c; aim.part = hc.part;
  } else {
    aim.point.lerpVectors(_a, _b, tw < 0 ? 1 : tw); aim.critter = null; aim.part = null;
  }
  aim.dist = aim.point.distanceTo(P.pos);
}

// ---------- carried pal cubes ----------
export function addCarry(item) {
  const cube = makePalCube(item.rar.hex);
  const mini = makeCritterModel(item.sp, item.mut, false);
  const fit = 0.78 / Math.max(mini.height, mini.radius * 2.2) * item.sp.size;
  mini.root.scale.setScalar(fit);
  mini.root.position.y = -0.42;
  cube.add(mini.root);
  cube.scale.setScalar(1.15);
  scene.add(cube);
  item.mesh = cube; item.mini = mini; item.fly = 0;
  P.carry.push(item);
}
export function clearCarry() {
  for (const c of P.carry) scene.remove(c.mesh);
  P.carry.length = 0;
}
export const carryFull = () => P.carry.length >= carryCap();

const _cp = new THREE.Vector3();
function updateCarry(dt, t) {
  const yaw = P.bodyYaw;
  P.carry.forEach((c, i) => {
    _cp.set(0, 5.2 + i * 1.25, -1.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(P.pos);
    _cp.y += Math.sin(t * 3 + i) * 0.08;
    if (c.fly < 1 && c.from) {
      c.fly = Math.min(1, c.fly + dt * 1.6);
      const k = c.fly;
      c.mesh.position.lerpVectors(c.from, _cp, k);
      c.mesh.position.y += Math.sin(k * Math.PI) * 6;
    } else c.mesh.position.copy(_cp);
    c.mesh.rotation.y = yaw + Math.sin(t * 2 + i) * 0.15;
    c.mini.root.rotation.y = t * 1.2;
    c.mesh.visible = P.scopeK < 0.6;
  });
}

// ---------- buddy pal ----------
export function refreshBuddy() {
  if (P.buddyUid === S.buddy) return;
  if (P.buddy) { scene.remove(P.buddy.root); P.buddy = null; }
  P.buddyUid = S.buddy;
  const pal = S.buddy && palById(S.buddy);
  if (!pal) return;
  const sp = SPECIES_BY_ID[pal.sp];
  const m = makeCritterModel(sp, pal.mut, true);
  const scale = clamp(sp.size * 0.85, 1.1, 2.4);
  m.root.scale.setScalar(scale);
  m.sp = sp; m.ph = 0; m.pos = P.pos.clone().add(new THREE.Vector3(2, 0, -2)); m.speed = 0; m.scale = scale;
  scene.add(m.root);
  P.buddy = m;
  FX.burst(m.pos.clone().setY(m.pos.y + 1), [0xffffff, RARITIES[RARITY_INDEX[sp.rarity]].hex], 16, { speed: 6 });
}

const _bt = new THREE.Vector3();
function updateBuddy(dt, t) {
  const b = P.buddy;
  if (!b) return;
  _bt.set(2.6, 0, -2.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), P.bodyYaw).add(P.pos);
  const dx = _bt.x - b.pos.x, dz = _bt.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d > 40) b.pos.copy(_bt);
  const want = d > 1 ? Math.min(d * 3, moveSpeed() * 1.3) : 0;
  b.speed = damp(b.speed, want, 8, dt);
  if (d > 0.01) { b.pos.x += dx / d * b.speed * dt; b.pos.z += dz / d * b.speed * dt; }
  const gh = terrainH(b.pos.x, b.pos.z);
  const fly = b.sp.flyH ? 3 + Math.sin(t * 2) * 0.4 : 0;
  b.pos.y = damp(b.pos.y, Math.max(gh, P.pos.y - 3) + fly, 12, dt);
  b.root.position.copy(b.pos);
  if (b.speed > 0.3) b.root.rotation.y = turn(b.root.rotation.y, Math.atan2(dx, dz), dt * 8);
  else b.root.rotation.y = turn(b.root.rotation.y, P.bodyYaw, dt * 3);
  b.ph += dt;
  poseRig(b.rig, b.sp, b.speed, b.ph, t);
  b.root.visible = P.scopeK < 0.6;
}

// Simple animator for pals outside the wild (buddy, pens, carried).
export function poseRig(r, sp, speed, ph, t) {
  const walk = clamp(speed / 6, 0, 1.4);
  const cyc = ph * (5 + speed);
  r.legs.forEach((l, i) => { l.rotation.x = Math.sin(cyc + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.7 * walk; });
  if (r.tail) r.tail.rotation.y = Math.sin(ph * 4) * 0.35;
  if (r.wings.length) r.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(ph * (sp.wingType === 'bug' ? 38 : 9)) * 0.7; });
  if (r.segs.length) r.segs.forEach((sg, i) => { const k = i + 1; sg.position.set(Math.sin(ph * 4 - k * 0.8) * 0.09 * k, 0.5 + Math.sin(ph * 3 - k * 0.7) * 0.1, -k * 0.38); });
  if (r.head) r.head.rotation.y = Math.sin(ph * 0.7) * 0.3 * (1 - walk);
  r.body.scale.y = 1 + Math.sin(ph * 2.4) * 0.03;
  if (r.eyes) r.eyes.scale.y = (ph % 4) < 0.12 ? 0.15 : 1;
  if (sp.arche === 'blob') r.body.position.y = Math.abs(Math.sin(ph * 3)) * 0.12 * (walk > 0.1 ? 3 : 1);
}

// Rocket Dash: a quick burst along the way you are moving (or facing).
export function dash(dist) {
  const dir = _v.lengthSq() > 0.01 && P.moving ? _v.clone().setY(0).normalize() : new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
  P.dashT = 0.3; P.dashV = dir.multiplyScalar(dist / 0.3);
  if (P.onGround) { P.vy = 9; P.onGround = false; }
}
export function teleportTo(x, z, yaw = 0) {
  P.pos.set(x, 0, z); P.pos.y = terrainH(x, z) + 0.2; P.vy = 0; P.dashT = 0;
  P.yaw = yaw; P.bodyYaw = yaw;
  if (P.buddy) P.buddy.pos.copy(P.pos).add(new THREE.Vector3(2, 0, -2));
}
export function teleportHome() {
  P.pos.copy(SPAWN); P.pos.y = terrainH(SPAWN.x, SPAWN.z); P.vy = 0;
  P.yaw = 0; P.pitch = -0.08; P.bodyYaw = 0;
  if (P.buddy) P.buddy.pos.copy(P.pos).add(new THREE.Vector3(2, 0, -2));
}
