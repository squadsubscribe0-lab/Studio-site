import * as THREE from '../vendor/three.module.min.js';
import { segmentCritters, hitCritter } from './critters.js';
import { segmentHitWorld } from './world.js';
import { S, bus, rifleStats } from './state.js';
import { RIFLES, RARITY_INDEX } from './config.js';
import { glowTexture } from './textures.js';
import { P, muzzleWorld } from './player.js';
import * as FX from './fx.js';
import * as CI from './cine.js';

// Tame darts are real projectiles: they travel, drop slightly and can be blocked.
export const G = { ammo: RIFLES[0].mag, reloading: 0, reloadTotal: 1, cool: 0 };
const darts = [];
let scene, dartGeo;

export function initWeapon(sc) {
  scene = sc;
  // Sleek tranquilizer dart: turned needle body, glass energy vial, soft fletching.
  const prof = [[0, -0.62], [0.05, -0.6], [0.085, -0.5], [0.085, 0.05], [0.11, 0.1], [0.11, 0.38], [0.07, 0.44], [0.035, 0.5], [0.018, 0.78], [0, 0.86]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  dartGeo = new THREE.LatheGeometry(prof, 12);
  dartGeo.rotateX(Math.PI / 2);
  G.ammo = rifleStats().mag;
  bus.on('rifle', () => { G.ammo = rifleStats().mag; G.reloading = 0; });
}

const TRAIL_N = 14;
function makeDart(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(dartGeo, new THREE.MeshPhongMaterial({ color: 0xf2f4fa, shininess: 90, specular: 0x777777 }));
  const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 10).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color }));
  vial.position.z = 0.24;
  const finMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const finGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.18), new THREE.Vector3(0, 0.26, -0.62), new THREE.Vector3(0, 0, -0.5)]);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(finGeo, finMat); f.rotation.z = i * Math.PI / 2 + Math.PI / 4; g.add(f); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  glow.scale.setScalar(1.1); glow.position.z = 0.2;
  g.add(body, vial, glow);
  g.scale.setScalar(1.25);
  // ribbon trail
  const pos = new Float32Array(TRAIL_N * 2 * 3), col = new Float32Array(TRAIL_N * 2 * 4);
  const idx = [];
  for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  tg.setAttribute('color', new THREE.BufferAttribute(col, 4));
  tg.setIndex(idx);
  const trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  trail.frustumCulled = false; trail.renderOrder = 6;
  scene.add(trail);
  return { g, vial, finMat, glow, trail, hist: [] };
}
function setDartColor(m, color) {
  m.vial.material.color.setHex(color); m.finMat.color.setHex(color); m.glow.material.color.setHex(color);
  const c = new THREE.Color(color), a = m.trail.geometry.attributes.color;
  for (let i = 0; i < TRAIL_N; i++) { const k = 1 - i / (TRAIL_N - 1); for (const j of [0, 1]) a.setXYZW(i * 2 + j, lerpc(c.r, k), lerpc(c.g, k), lerpc(c.b, k), k * k * 0.9); }
  a.needsUpdate = true;
}
const lerpc = (v, k) => v * 0.6 + 0.4 * k;
const _side = new THREE.Vector3(), _toCam = new THREE.Vector3(), _seg = new THREE.Vector3();
function updateTrail(d) {
  const h = d.m.hist;
  h.unshift(d.pos.clone()); if (h.length > TRAIL_N) h.pop();
  const p = d.m.trail.geometry.attributes.position;
  for (let i = 0; i < TRAIL_N; i++) {
    const a = h[Math.min(i, h.length - 1)], b = h[Math.min(i + 1, h.length - 1)];
    _seg.subVectors(a, b); if (_seg.lengthSq() < 1e-6) _seg.copy(d.vel);
    _toCam.subVectors(P.camera.position, a);
    _side.crossVectors(_seg, _toCam).normalize().multiplyScalar(0.16 * (1 - i / TRAIL_N) + 0.02);
    p.setXYZ(i * 2, a.x + _side.x, a.y + _side.y, a.z + _side.z);
    p.setXYZ(i * 2 + 1, a.x - _side.x, a.y - _side.y, a.z - _side.z);
  }
  p.needsUpdate = true;
  d.m.trail.visible = true;
}

// A dart from anyone: the player, an AI rival, or (later) a remote player.
export function fireDart(o) {
  let d = darts.find(x => !x.live);
  if (!d) { const m = makeDart(o.color); d = { m, mesh: m.g, live: false, color: -1 }; darts.push(d); scene.add(d.mesh); }
  if (d.color !== o.color) { setDartColor(d.m, o.color); d.color = o.color; }
  const from = o.from.clone(), dir = o.dir.clone().normalize();
  d.pos = from; d.vel = dir.multiplyScalar(o.speed); d.live = true; d.life = 3; d.stuck = 0; d.dmg = o.dmg;
  d.owner = o.owner || 'you'; d.src = o.src || from.clone(); d.fx = null; d.killcam = false; d.fxAcc = 0;
  d.mesh.visible = true; d.mesh.position.copy(from); d.spin = 0;
  d.m.hist.length = 0; d.m.trail.visible = false;
  orient(d);
  return d;
}

export function tryFire(t, volley = 0) {
  const st = rifleStats();
  if (!volley && (G.reloading > 0 || G.cool > 0 || P.frozen)) return false;
  if (!volley) {
    if (G.ammo <= 0) { startReload(); return false; }
    G.ammo--; G.cool = st.fire;
  }
  P.lastFire = performance.now() / 1000;
  S.stats.shots = (S.stats.shots || 0) + 1;
  const from = muzzleWorld(new THREE.Vector3());
  const dir = P.aim.point.clone().sub(from);
  if (dir.lengthSq() < 0.01) P.camera.getWorldDirection(dir);
  dir.normalize();
  // tiny spread when hip-firing; a volley fans out a little
  const spr = volley ? 0.05 : P.scoped ? 0 : 0.012;
  if (spr) { dir.x += (Math.random() - 0.5) * spr; dir.y += (Math.random() - 0.5) * spr * 0.6; dir.z += (Math.random() - 0.5) * spr; dir.normalize(); }
  const shot = fireDart({ from, dir, speed: st.speed, dmg: st.dmg * (volley ? 0.7 : 1), color: volley ? 0xff9af0 : (S.league && S.league.trail) || st.dart, owner: 'you', src: P.pos.clone() });
  shot.fx = volley ? null : elementOf(RIFLES[S.rifle]);
  if (!volley) maybeKillCam(shot);
  // muzzle flash, puff and a little kick
  CI.flash(from, st.dart, P.scoped ? 0.9 : 1.6, 0.07, { tex: 'star' });
  CI.flash(from, 0xffffff, P.scoped ? 0.5 : 0.9, 0.05);
  if (!P.scoped) CI.flash(from, st.dart, 0.6, 0.18, { tex: 'ring', grow: 3.2 });
  muzzleSparks(from, dir, shot.fx, st.dart);
  for (let i = 0; i < 4; i++) FX.emit(from.clone(), 0xeef2ff, { vel: dir.clone().multiplyScalar(3 + Math.random() * 3).add(new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2)), gravity: 2, size: 0.22, life: 0.35, drag: 0.9 });
  CI.shake(P.scoped ? 0.12 : 0.18); CI.kick(P.scoped ? 0.6 : 2.2);
  bus.emit('fire', st);
  if (!volley && G.ammo <= 0) setTimeout(() => startReload(), 220);
  return true;
}

// Dart Volley skill: a fan of free darts, one every 90 ms.
export function volley(n) {
  for (let i = 0; i < n; i++) setTimeout(() => tryFire(0, i + 1), i * 90);
}

export function startReload() {
  const st = rifleStats();
  if (G.reloading > 0 || G.ammo >= st.mag) return;
  G.reloading = st.reload; G.reloadTotal = st.reload;
  bus.emit('reload');
}

const _n = new THREE.Vector3(), _lk = new THREE.Vector3();
function orient(d) { _lk.copy(d.pos).add(d.vel); d.mesh.lookAt(_lk); }

export function updateWeapon(dt, t) {
  if (G.cool > 0) G.cool -= dt;
  if (G.reloading > 0) {
    G.reloading -= dt;
    if (G.reloading <= 0) { G.reloading = 0; G.ammo = rifleStats().mag; bus.emit('reloaded'); }
  }
  for (const d of darts) {
    if (!d.live) continue;
    if (d.stuck > 0) { d.stuck -= dt; if (d.stuck <= 0) { d.live = false; d.mesh.visible = false; } continue; }
    if (!d.live) continue;
    d.life -= dt;
    if (d.life <= 0) { d.live = false; d.mesh.visible = false; d.m.trail.visible = false; if (d.killcam) endKillCam(false); continue; }
    d.vel.y -= 9 * dt;
    _n.copy(d.pos).addScaledVector(d.vel, dt);
    const hc = segmentCritters(d.pos, _n);
    const tw = segmentHitWorld(d.pos, _n, 1.2);
    if (hc && (tw < 0 || hc.t <= tw)) {
      const hitPos = d.pos.clone().lerp(_n, hc.t);
      const mine = d.owner === 'you';
      const res = hitCritter(hc.c, hc.part, d.dmg, t, d.src, d.owner);
      d.live = false; d.mesh.visible = false; d.m.trail.visible = false;
      if (d.killcam && !res) endKillCam(false);
      if (res && !mine) {
        FX.burst(hitPos, [0xffffff, hc.c.rar.hex], 6, { speed: 5, size: 0.25 });
        bus.emit('rivalHit', { c: hc.c, res, pos: hitPos, owner: d.owner });
      } else if (res) {
        if (res.part === 'head') S.stats.headshots = (S.stats.headshots || 0) + 1;
        FX.burst(hitPos, [0x6bffe9, 0xffffff, hc.c.rar.hex], res.part === 'head' ? 14 : 8, { speed: 7, size: 0.3 });
        CI.flash(hitPos, res.armored ? 0xcfd6e6 : res.part === 'head' ? 0xffe35a : 0x6bffe9, res.part === 'head' ? 3.2 : 2.2, 0.22, { tex: 'star', grow: 1.6, spin: 6 });
        CI.flash(hitPos, 0xffffff, 1.2, 0.3, { tex: 'ring', grow: 4 });
        impactFx(hitPos, d.vel, d.fx, d.color, res.part === 'head');
        const kc = !!d.killcam;
        if (kc) endKillCam(res.captured);
        bus.emit('hit', { c: hc.c, res, pos: hitPos, killcam: kc && res.captured });
      }
      continue;
    }
    if (tw >= 0) {
      d.pos.lerp(_n, tw);
      d.mesh.position.copy(d.pos);
      d.stuck = 1.5; d.m.trail.visible = false;
      FX.burst(d.pos.clone(), [0xfff7d6, 0xd8cfb8], 5, { speed: 3, size: 0.22 });
      CI.flash(d.pos, 0xfff2c8, 0.9, 0.12, { tex: 'star' });
      FX.burst(d.pos.clone(), [0xc9b48e, 0x9c8a6c], 6, { speed: 4, up: 1.4, size: 0.3, gravity: -10, life: 0.6 });
      if (d.fx && d.owner === 'you') impactFx(d.pos, d.vel, d.fx, d.color, false, 0.5);
      if (d.killcam) endKillCam(false);
      if (d.owner === 'you') bus.emit('miss', d.pos);
      continue;
    }
    d.pos.copy(_n);
    d.mesh.position.copy(d.pos);
    orient(d);
    d.spin += dt * 30; d.mesh.rotateZ(d.spin);
    updateTrail(d);
    if (d.fx && d.owner === 'you') flightFx(d, dt);
  }
}

export function resetWeapon() {
  G.ammo = rifleStats().mag; G.reloading = 0; G.cool = 0;
  for (const d of darts) { if (d.killcam) endKillCam(false); d.live = false; d.mesh.visible = false; d.m.trail.visible = false; }
}

// ---------- dart effects by rifle element ----------
// Each rifle's darts carry a look of their own: sparkles in flight and a matching burst on impact.
const ELEMENTS = {
  twig: 'leaf', meadow: 'leaf', long: 'spark', frost: 'ice', thunder: 'bolt', star: 'star',
  coral: 'bubble', spore: 'spore', bamboo: 'leaf', gumdrop: 'candy', storm: 'bolt', prism: 'ice',
  mire: 'spore', cog: 'spark', zephyr: 'wind', cosmic: 'star',
};
const EL = {
  leaf:   { cols: [0x8fe36a, 0xd6ff9a], g: -3,  size: 0.22, rate: 18 },
  spark:  { cols: [0xffd27a, 0xffffff], g: -14, size: 0.16, rate: 26 },
  ice:    { cols: [0xbff3ff, 0xffffff, 0x8ad8ff], g: -6, size: 0.2, rate: 24 },
  bolt:   { cols: [0xfff27a, 0x9ad8ff, 0xffffff], g: 0, size: 0.18, rate: 34, jitter: 4 },
  star:   { cols: [0xffe8ff, 0xc8a0ff, 0xfff6b0], g: 0, size: 0.24, rate: 28 },
  bubble: { cols: [0x9ff0ff, 0xe8ffff], g: 3,  size: 0.24, rate: 16 },
  spore:  { cols: [0xc6ff7a, 0xff9ad8, 0xffe08a], g: 1.5, size: 0.2, rate: 18 },
  candy:  { cols: [0xff7ac8, 0x7ae8ff, 0xfff07a, 0x9aff8a], g: -9, size: 0.22, rate: 22 },
  wind:   { cols: [0xe8fff8, 0xbff5e6], g: 0, size: 0.2, rate: 20, jitter: 2 },
};
function elementOf(r) {
  const tier = RIFLES.indexOf(r);
  return { ...EL[ELEMENTS[r.id] || 'spark'], kind: ELEMENTS[r.id] || 'spark', tier: Math.max(0, tier) / Math.max(1, RIFLES.length - 1) };
}
const _v = new THREE.Vector3(), _rv = () => (Math.random() - 0.5);
function muzzleSparks(from, dir, fx, color) {
  const cols = fx ? fx.cols : [color, 0xffffff];
  for (let i = 0; i < 6; i++) {
    _v.copy(dir).multiplyScalar(6 + Math.random() * 8).add(new THREE.Vector3(_rv() * 5, _rv() * 4, _rv() * 5));
    FX.emit(from.clone(), cols[i % cols.length], { vel: _v.clone(), gravity: -6, size: 0.12, life: 0.22, drag: 0.86 });
  }
}
function flightFx(d, dt) {
  const fx = d.fx;
  d.fxAcc = (d.fxAcc || 0) + dt * fx.rate * (0.6 + fx.tier);
  const j = fx.jitter || 0.6;
  while (d.fxAcc >= 1) {
    d.fxAcc--;
    FX.emit(d.pos.clone(), fx.cols[(Math.random() * fx.cols.length) | 0], {
      vel: new THREE.Vector3(_rv() * j, _rv() * j, _rv() * j), gravity: fx.g, size: fx.size * (0.8 + fx.tier * 0.6), life: 0.35 + Math.random() * 0.25, drag: 0.92,
    });
  }
  // the better rifles also leave a soft glowing core along the path
  if (fx.tier > 0.45 && Math.random() < dt * 30) CI.flash(d.pos, d.color, 0.7 + fx.tier * 0.6, 0.18, { grow: 0.4 });
}
function impactFx(pos, vel, fx, color, crit, scale = 1) {
  if (!fx) return;
  const n = Math.round((crit ? 20 : 12) * scale), back = vel.clone().normalize().multiplyScalar(-1);
  for (let i = 0; i < n; i++) {
    const sp = fx.kind === 'bubble' || fx.kind === 'spore' ? 3 : 8;
    _v.set(_rv(), Math.random() * 0.8, _rv()).normalize().multiplyScalar(sp * (0.4 + Math.random())).addScaledVector(back, 3);
    FX.emit(pos.clone(), fx.cols[i % fx.cols.length], { vel: _v.clone(), gravity: fx.g * 1.5 - 4, size: fx.size * 1.4, life: 0.5 + Math.random() * 0.4, drag: 0.9 });
  }
  if (fx.kind === 'bolt' || fx.kind === 'star') CI.flash(pos, fx.cols[0], (crit ? 3.4 : 2.4) * scale, 0.16, { tex: 'star', spin: 9 });
  if (fx.kind === 'ice') CI.flash(pos, 0xcff6ff, 2.4 * scale, 0.35, { tex: 'ring', grow: 2.4 });
  if (crit) CI.flash(pos, 0xffe35a, 4.2, 0.3, { tex: 'star', grow: 2.2, spin: -7 });
}

// ---------- kill cam ----------
// When the shot you just fired will finish an Epic or rarer pal, the camera rides behind the dart in slow motion.
const KC = { dart: null, target: null };
const _kp = new THREE.Vector3(), _kv = new THREE.Vector3(), _kn = new THREE.Vector3();
export function predictHit(from, vel, maxT = 2.5) {
  _kp.copy(from); _kv.copy(vel);
  const step = 1 / 90;
  for (let t = 0; t < maxT; t += step) {
    _kv.y -= 9 * step;
    _kn.copy(_kp).addScaledVector(_kv, step);
    const hc = segmentCritters(_kp, _kn);
    const tw = segmentHitWorld(_kp, _kn, 1.2);
    if (hc && (tw < 0 || hc.t <= tw)) return { c: hc.c, part: hc.part, time: t + hc.t * step };
    if (tw >= 0) return null;
    _kp.copy(_kn);
  }
  return null;
}
// Will this dart's damage fill the pal's tame bar? Mirrors hitCritter.
export function wouldCapture(c, part, dmg) {
  let tame = c.tame;
  if (c.hitBy !== 'you' && tame > 0) tame *= 0.6;
  let k = part === 'head' ? 2 : 1;
  if (part === 'body' && c.traits.has('armored')) k = 0.35;
  return tame + dmg * k >= c.tameMax - 1e-6;
}
function maybeKillCam(d) {
  if (!S.settings.killCam || KC.dart || CI.CINE.track) return;
  const ac = P.aim.critter;
  if (!ac || RARITY_INDEX[ac.sp.rarity] < RARITY_INDEX.epic) return;
  if (P.aim.dist !== undefined && P.aim.dist < 12) return;
  const pr = predictHit(d.pos, d.vel);
  if (!pr || pr.c !== ac || pr.time < 0.06 || !wouldCapture(pr.c, pr.part, d.dmg)) return;
  startKillCam(d, pr);
}
const _kd = new THREE.Vector3(), _ks = new THREE.Vector3(), _kc = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);
function startKillCam(d, pr) {
  d.killcam = true; KC.dart = d; KC.target = pr.c;
  const real = 1.25 + Math.min(0.6, pr.time);           // seconds the shot takes on screen
  const scale = Math.min(0.5, Math.max(0.05, pr.time / real));
  CI.setTimeScale(scale, pr.time / scale + 0.3);
  const c = pr.c, side = Math.random() < 0.5 ? 1 : -1;
  CI.play({
    dur: pr.time / scale + 2, letter: true, lock: true, blendIn: 0.14, blendOut: 0.3,
    pose(t, k, out) {
      _kd.copy(d.vel).normalize();
      _ks.crossVectors(_kd, _UP).normalize().multiplyScalar(0.55 * side);
      out.pos.copy(d.pos).addScaledVector(_kd, -3).addScaledVector(_UP, 0.75).add(_ks);
      // look down the flight path, swinging onto the pal as the dart closes in
      _kc.copy(c.root.position); _kc.y += c.model.height * 0.55;
      const near = 1 - Math.min(1, d.pos.distanceTo(_kc) / 30);
      out.look.copy(d.pos).addScaledVector(_kd, 10).lerp(_kc, near * 0.8);
    },
  });
  bus.emit('killcam', c);
}
function endKillCam(captured) {
  const d = KC.dart;
  if (d) d.killcam = false;
  KC.dart = KC.target = null;
  if (!captured) { CI.endTrack(0.3); CI.endSlowmo(); }
}
export const killCamActive = () => !!KC.dart;
