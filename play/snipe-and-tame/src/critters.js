import * as THREE from '../vendor/three.module.min.js';
import { SPECIES, SPECIES_BY_ID, RARITIES, RARITY_INDEX, ZONES, ZONE_LEN } from './config.js';
import { makeCritterModel, MAT } from './models.js';
import { terrainH, isWalkableCell, randomSpawnPoint, zoneIndexAt, isLava, WATER_Y, collidersNear } from './world.js';
import { S, bus, luck, rollMutation, mutOf } from './state.js';
import { nameTagTexture, blobShadowTexture, ringTexture } from './textures.js';
import { weightedPick, pick, rand, clamp, damp } from './util.js';
import * as FX from './fx.js';

export const critters = [];
// World scale by rarity: commons stand about knee-to-shoulder on the player, mythics tower over the trees.
export const RARITY_SCALE = [1.6, 1.95, 2.35, 2.85, 3.4, 4.2, 6.4, 3.5];
export const GIANT_CHANCE = 0.08;
let scene, shadowTex, ringTex, quality;
const spawnTimers = ZONES.map(() => 0);
// Other hunters (AI rivals now, remote players later). Each entry: { id, pos: Vector3 }.
// Pals flee from whoever is closest, and only biomes near someone are kept populated.
export const hunters = [];
// Skill hooks: Focus Time slows every pal for a while; Snare Net roots one pal.
export const CRIT = { slow: 1, slowT: 0 };
export function slowAll(factor, dur) { CRIT.slow = factor; CRIT.slowT = dur; }
export function rootCritter(c, dur) { if (c && c.alive) { c.rootT = Math.max(c.rootT || 0, dur); c.state = c.state === 'sleep' ? 'sleep' : 'idle'; c.timer = dur; } }
const activeZones = new Set();
function zoneOfZ(z) { return z < 0 ? -1 : Math.min(ZONES.length - 1, Math.floor(z / ZONE_LEN)); }
function refreshActive(player, unlockedMax = ZONES.length - 1) {
  activeZones.clear();
  const add = z => { for (let k = z - 1; k <= z + 1; k++) if (k >= 0 && k < ZONES.length) activeZones.add(k); };
  add(Math.max(0, zoneOfZ(player.z)));
  for (const h of hunters) add(Math.max(0, zoneOfZ(h.pos.z)));
}
const keepZone = (z, player) => {
  if (Math.abs(z - Math.max(0, zoneOfZ(player.z))) <= 2) return true;
  for (const h of hunters) if (Math.abs(z - Math.max(0, zoneOfZ(h.pos.z))) <= 2) return true;
  return false;
};
export const isZoneActive = z => activeZones.has(z);

export function initCritters(sc, q) {
  scene = sc; quality = q;
  shadowTex = blobShadowTexture(); ringTex = ringTexture();
  refreshActive(new THREE.Vector3(0, 0, -10));
  for (const z of activeZones) for (let i = 0; i < ZONES[z].max; i++) spawn(z, null, true);
}

export function pickSpecies(zone) {
  const w = { ...ZONES[zone].weights };
  const L = luck();
  for (const k in w) w[k] *= Math.pow(L, RARITY_INDEX[k] * 0.5);
  const rar = weightedPick(w);
  if (zone >= 5) {
    // deep biomes keep their own residents; a missing tier falls back to the nearest one there
    const home = SPECIES.filter(s => s.zone === zone);
    let pool = home.filter(s => s.rarity === rar);
    if (!pool.length) {
      const ri = RARITY_INDEX[rar];
      let bestD = 99;
      for (const s of home) bestD = Math.min(bestD, Math.abs(RARITY_INDEX[s.rarity] - ri));
      pool = home.filter(s => Math.abs(RARITY_INDEX[s.rarity] - ri) === bestD && s.rarity !== 'secret');
    }
    return pick(pool);
  }
  let pool = SPECIES.filter(s => s.rarity === rar && s.zone >= 0 && s.zone <= 4 && Math.abs(s.zone - zone) <= 1);
  if (!pool.length) pool = SPECIES.filter(s => s.rarity === rar && s.zone >= 0 && s.zone <= 4);
  return pick(pool);
}

export function spawn(zone, avoid, initial = false, forceSp = null, opts = {}) {
  const sp = forceSp || pickSpecies(zone);
  const mut = opts.mut || rollMutation();
  const pos = opts.pos || randomSpawnPoint(zone, avoid, initial ? 0 : 30);
  const ri = RARITY_INDEX[sp.rarity];
  const giant = opts.giant != null ? !!opts.giant : sp.id !== 'glitchling' && sp.rarity !== 'gigantic' && Math.random() < GIANT_CHANCE;
  const scale = sp.size * RARITY_SCALE[ri] * rand(0.88, 1.12) * (giant ? 1.55 : 1);
  const model = makeCritterModel(sp, mut, quality.shadows && scale > 3.5, scale);
  const rar = RARITIES[ri];
  const root = model.root;
  root.position.copy(pos);
  const traits = new Set(sp.traits || []);
  const c = {
    sp, rar, mut, model, root, traits, zone, scale, giant, stride: Math.sqrt(scale / 3), emote: 0,
    heading: rand(0, Math.PI * 2), state: traits.has('sleepy') ? 'sleep' : 'idle', timer: rand(0.5, 3),
    target: new THREE.Vector3(), speed: 0, tame: 0, tameMax: rar.tameHp * (traits.has('fly') ? 0.9 : 1) * (giant ? 1.6 : 1) * (ZONES[zone] ? ZONES[zone].hpMul || 1 : 1),
    rootT: 0, hitBy: 'you',
    lastHit: -99, fleeT: 0, alive: true, hidden: false, phase: rand(0, 10), flash: 0, blinkCd: rand(2, 5),
    hopT: 0, y: pos.y, flyH: (sp.flyH || 0), capture: 0, sparkle: 0, blinkEyes: rand(2, 5), seen: false,
  };
  // label
  const mutName = mutOf(mut).name;
  const tex = nameTagTexture((giant ? 'Giant ' : '') + (mutName ? mutName + ' ' : '') + sp.name, rar.name, rar.color);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, color: tex ? 0xffffff : rar.hex }));
  const tagW = 4.4;
  tag.scale.set(tagW, tagW * 0.375, 1);
  tag.renderOrder = 5;
  c.tag = tag;
  // tame bar
  const barBg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x1b1530, depthWrite: false, transparent: true, opacity: 0.85 }));
  barBg.scale.set(3.2, 0.34, 1); barBg.renderOrder = 6;
  const barFg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x6bffe9, depthWrite: false, transparent: true }));
  barFg.center.set(0, 0.5); barFg.scale.set(0.01, 0.22, 1); barFg.renderOrder = 7;
  c.barBg = barBg; c.barFg = barFg; barBg.visible = barFg.visible = false;
  // shadow & rarity ring
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, color: shadowTex ? 0xffffff : 0x000000, opacity: shadowTex ? 1 : 0.25 }));
  sh.rotation.x = -Math.PI / 2; sh.scale.setScalar(model.radius * 2.4 + 0.6);
  c.shadow = sh;
  if (RARITY_INDEX[sp.rarity] >= 2) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, color: rar.hex, transparent: true, depthWrite: false, opacity: 0.85 }));
    r.rotation.x = -Math.PI / 2; r.scale.setScalar(model.radius * 3 + 1.4);
    c.ring = r; scene.add(r);
  }
  scene.add(root, tag, barBg, barFg, sh);
  critters.push(c);
  if (!initial && !opts.quiet && RARITY_INDEX[sp.rarity] >= RARITY_INDEX.legendary) bus.emit('rareSpawn', c);
  return c;
}

export function removeCritter(c) { if (c && c.alive) remove(c); }
function remove(c) {
  c.alive = false;
  scene.remove(c.root, c.tag, c.barBg, c.barFg, c.shadow);
  if (c.ring) scene.remove(c.ring);
  c.tag.material.dispose(); c.barBg.material.dispose(); c.barFg.material.dispose();
  c.shadow.material.dispose(); if (c.ring) c.ring.material.dispose();
  const i = critters.indexOf(c); if (i >= 0) critters.splice(i, 1);
}

export function despawnZoneAll(predicate) {
  for (const c of [...critters]) if (predicate(c)) { FX.burst(c.root.position.clone().setY(c.root.position.y + 1), [0xb65cff, 0x3cfff0], 8, { speed: 5 }); remove(c); }
}

// ---------- hit testing ----------
const _inv = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _ctr = new THREE.Vector3();
function slab(a, b, box) {
  let tmin = 0, tmax = 1;
  for (const k of ['x', 'y', 'z']) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) { if (a[k] < box.min[k] || a[k] > box.max[k]) return -1; continue; }
    let t1 = (box.min[k] - a[k]) / d, t2 = (box.max[k] - a[k]) / d;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  return tmin;
}
const _head = new THREE.Box3(), _pad = new THREE.Vector3(0.06, 0.06, 0.06);
// Segment a->b against all critters. Returns { c, part, t } of the nearest hit.
export function segmentCritters(a, b, ignoreHidden = true) {
  let best = null;
  const dir = _b.subVectors(b, a); const len = dir.length();
  for (const c of critters) {
    if (!c.alive || c.capture > 0 || (ignoreHidden && c.hidden)) continue;
    _ctr.copy(c.root.position); _ctr.y += c.model.height * 0.5;
    const rad = Math.max(c.model.height, c.model.radius * 2) * 0.75 + 0.5;
    // closest point on segment to center
    const t0 = clamp(_a.subVectors(_ctr, a).dot(dir) / (len * len), 0, 1);
    const px = a.x + dir.x * t0 - _ctr.x, py = a.y + dir.y * t0 - _ctr.y, pz = a.z + dir.z * t0 - _ctr.z;
    if (px * px + py * py + pz * pz > rad * rad) continue;
    c.root.updateMatrixWorld();
    _inv.copy(c.root.matrixWorld).invert();
    const la = a.clone().applyMatrix4(_inv), lb = b.clone().applyMatrix4(_inv);
    _head.copy(c.model.hit.head).expandByVector(_pad);
    const th = slab(la, lb, _head);
    const tb = slab(la, lb, c.model.hit.body);
    let t = -1, part = 'body';
    if (th >= 0 && (tb < 0 || th <= tb + 0.02)) { t = th; part = 'head'; } else if (tb >= 0) t = tb;
    if (t >= 0 && (!best || t < best.t)) best = { c, part, t };
    dir.subVectors(b, a);
  }
  return best;
}

// Apply a dart. Returns { dmg, part, captured }.
export function hitCritter(c, part, dmg, now, from, owner = 'you') {
  if (!c.alive || c.capture > 0) return null;
  // the last hunter to land a dart gets the pal; a fresh hunter steals some progress away
  if (c.hitBy !== owner && c.tame > 0) { c.tame *= 0.6; c.contested = c.hitBy; }
  c.hitBy = owner;
  let k = part === 'head' ? 2 : 1;
  if (part === 'body' && c.traits.has('armored')) k = 0.35;
  const d = dmg * k;
  c.tame = Math.min(c.tameMax, c.tame + d);
  c.lastHit = now; c.flash = 0.12;
  c.fleeT = 4 + Math.random() * 2;
  c.state = 'flee';
  c.fleeFrom = from.clone();
  if (c.traits.has('blink') && Math.random() < 0.45 && c.tame < c.tameMax) c.blinkCd = Math.min(c.blinkCd, 0.25);
  if (c.traits.has('burrow') && Math.random() < 0.3 && c.tame < c.tameMax * 0.8) startBurrow(c);
  const captured = c.tame >= c.tameMax - 1e-6;
  if (captured) { c.capture = 0.001; c.state = 'capture'; }
  return { dmg: d, part, captured, armored: part === 'body' && c.traits.has('armored') };
}

function startBurrow(c) {
  c.hidden = true; c.state = 'burrow'; c.timer = 2.2 + Math.random() * 1.5;
  FX.burst(c.root.position.clone().setY(c.root.position.y + 0.5), [0x6a4a3a, 0xff7a2a], 10, { speed: 5, size: 0.4 });
}

// ---------- AI & animation ----------
function zoneBounds(c) {
  const z = c.zone;
  return { z0: z * ZONE_LEN + 5, z1: z * ZONE_LEN + ZONE_LEN - 5 };
}
function canStand(c, x, z, fromH) {
  if (!isWalkableCell(x, z) || isLava(x, z)) return false;
  const b = zoneBounds(c);
  if (z < b.z0 || z > b.z1 || Math.abs(x) > 49) return false;
  if (c.flyH > 0) return true;
  return Math.abs(terrainH(x, z) - fromH) < 2.5 + c.model.height * 0.12;
}
// Small and mid pals walk around trees and rocks; giants and flyers go over them.
const _nearProps = [];
function hitsProp(c, x, z, feet) {
  if (c.flyH > 0 || c.model.height > 14) return false;
  const r = Math.min(c.model.radius * 0.6, 3);
  for (const k of collidersNear(x, z, r + 1, _nearProps)) {
    if (!k.solid || k.max[1] <= feet + 1.2) continue;
    if (x + r <= k.min[0] || x - r >= k.max[0] || z + r <= k.min[2] || z - r >= k.max[2]) continue;
    return true;
  }
  return false;
}

const _tmp = new THREE.Vector3();
export function updateCritters(dt, t, player, scoped, camPos) {
  refreshActive(player);
  if (CRIT.slowT > 0) { CRIT.slowT -= dt; if (CRIT.slowT <= 0) CRIT.slow = 1; }
  const slow = CRIT.slowT > 0 ? CRIT.slow : 1;
  for (let i = critters.length - 1; i >= 0; i--) {
    const c = critters[i];
    const root = c.root;
    const dx = root.position.x - player.x, dz = root.position.z - player.z;
    const dist = Math.hypot(dx, dz);
    c.pdist = dist;
    const far = dist > 170;
    c.phase += dt;

    // capture animation
    if (c.capture > 0) {
      c.capture += dt;
      const k = c.capture / 0.75;
      if (c.capture < dt * 1.5) { FX.burst(root.position.clone().setY(root.position.y + c.model.height * 0.6), [0xff7aa8, 0xffffff], 10, { speed: 5, up: 3, size: 0.35 }); bus.emit('critterEmote', c, 'heart'); }
      root.rotation.y += dt * 14;
      root.scale.setScalar(c.scale * Math.max(0.05, 1 - k * k));
      root.position.y += dt * 2;
      // spiral vortex pulling sparks into the pal as it shrinks into a cube
      for (let n = 0; n < 2; n++) {
        const a = c.phase * 9 + n * Math.PI, rr = (c.model.radius * 1.4 + 2) * (1 - k * 0.6);
        _tmp.set(root.position.x + Math.cos(a) * rr, root.position.y + c.model.height * (0.2 + Math.random() * 0.8) * (1 - k * 0.5), root.position.z + Math.sin(a) * rr);
        const vel = new THREE.Vector3(-Math.cos(a) * rr * 2.2 - Math.sin(a) * rr * 2, 1, -Math.sin(a) * rr * 2.2 + Math.cos(a) * rr * 2);
        FX.emit(_tmp, n ? 0xffffff : c.rar.hex, { vel, gravity: 0, drag: 0.94, size: 0.2 + c.stride * 0.12, life: 0.45 });
      }
      c.tag.visible = c.barBg.visible = c.barFg.visible = false;
      if (k >= 1) {
        bus.emit('captured', { sp: c.sp, mut: c.mut, pos: root.position.clone(), rar: c.rar, giant: c.giant, height: c.model.height, owner: c.hitBy || 'you', zone: c.zone, titan: !!c.titan, from: c.contested && c.contested !== c.hitBy ? c.contested : null });
        FX.ring(root.position.clone(), c.rar.hex, 20, 10);
        remove(c);
        spawnTimers[c.zone >= 0 ? c.zone : 0] = Math.min(spawnTimers[c.zone >= 0 ? c.zone : 0], 3);
      }
      continue;
    }

    // tame decay
    if (c.tame > 0 && t - c.lastHit > 2.5) c.tame = Math.max(0, c.tame - c.tameMax * 0.12 * dt);

    // senses: the nearest hunter (you or a rival) is the one a pal watches
    let sd = dist, spos = player, sScoped = scoped;
    for (const h of hunters) {
      const hd = Math.hypot(root.position.x - h.pos.x, root.position.z - h.pos.z);
      if (hd < sd) { sd = hd; spos = h.pos; sScoped = !!h.scoped; }
    }
    const detect = (c.rar.detect + c.model.radius) * (sScoped ? 0.7 : 1);
    if (c.rootT > 0) {
      c.rootT -= dt;
      if (c.state === 'flee' || c.state === 'wander') { c.state = 'idle'; c.timer = c.rootT; }
      if (!far && Math.random() < dt * 8) FX.emit(_tmp.set(root.position.x + rand(-1, 1) * c.model.radius, root.position.y + 0.4, root.position.z + rand(-1, 1) * c.model.radius), 0x7affc8, { speed: 1, up: 1.5, gravity: 0, size: 0.25, life: 0.6 });
    } else {
      if (c.state !== 'flee' && c.state !== 'burrow' && sd < detect && c.state !== 'sleep') { c.state = 'flee'; c.fleeT = 3; c.fleeFrom = spos.clone(); c.emote = 0.9; bus.emit('critterEmote', c, 'alert'); }
      if (c.state === 'sleep' && sd < 4.5 + c.model.radius) { c.state = 'flee'; c.fleeT = 3; c.fleeFrom = spos.clone(); c.emote = 0.9; bus.emit('critterEmote', c, 'alert'); }
    }
    if (c.emote > 0) c.emote -= dt;

    // state machine
    const baseH = terrainH(root.position.x, root.position.z);
    let moveSpd = 0;
    if (c.state === 'sleep') { moveSpd = 0; }
    else if (c.state === 'burrow') {
      c.timer -= dt;
      if (c.timer <= 0) {
        // pop up somewhere nearby
        for (let a = 0; a < 12; a++) {
          const ang = Math.random() * Math.PI * 2, r = 8 + Math.random() * 10;
          const nx = root.position.x + Math.cos(ang) * r, nz = root.position.z + Math.sin(ang) * r;
          if (canStand(c, nx, nz, terrainH(nx, nz))) { root.position.x = nx; root.position.z = nz; break; }
        }
        c.hidden = false; c.state = c.fleeT > 0 ? 'flee' : 'idle'; c.timer = 1;
        FX.burst(root.position.clone().setY(terrainH(root.position.x, root.position.z) + 0.5), [0x6a4a3a, 0xff7a2a], 10, { speed: 5, size: 0.4 });
      }
    } else if (c.state === 'flee') {
      c.fleeT -= dt;
      const from = c.fleeFrom || player;
      const ax = root.position.x - from.x, az = root.position.z - from.z;
      const want = Math.atan2(ax, az) + Math.sin(c.phase * 1.7) * 0.6;
      c.heading = turnTo(c.heading, want, dt * 5);
      moveSpd = 8.5 * c.rar.flee * (c.traits.has('fast') ? 1.35 : 1) * (0.75 + c.stride * 0.3) * (c.emote > 0.6 ? 0.2 : 1);
      if (c.fleeT <= 0 && sd > detect + 4) { c.state = 'idle'; c.timer = rand(1, 2.5); }
      if (c.traits.has('burrow') && Math.random() < dt * 0.25) startBurrow(c);
    } else if (c.state === 'idle') {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.state = 'wander'; c.timer = rand(2.5, 6);
        c.heading = c.heading + rand(-1.6, 1.6);
      }
    } else if (c.state === 'wander') {
      c.timer -= dt;
      moveSpd = (c.flyH ? 4 : 2.6) * (c.traits.has('fast') ? 1.3 : 1) * (0.6 + c.stride * 0.45);
      c.heading += Math.sin(c.phase * 0.7) * dt * 0.6;
      if (c.timer <= 0) { c.state = 'idle'; c.timer = rand(1.2, 4); }
    }

    // blink teleports
    moveSpd *= slow;
    if (c.traits.has('blink') && c.state === 'flee' && c.rootT <= 0) {
      c.blinkCd -= dt;
      if (c.blinkCd <= 0) {
        c.blinkCd = rand(2.5, 4.5);
        for (let a = 0; a < 12; a++) {
          const ang = Math.random() * Math.PI * 2, r = 10 + Math.random() * 10;
          const nx = root.position.x + Math.cos(ang) * r, nz = root.position.z + Math.sin(ang) * r;
          if (canStand(c, nx, nz, terrainH(nx, nz))) {
            FX.burst(root.position.clone().setY(root.position.y + 1), [c.rar.hex, 0xffffff], 14, { speed: 7 });
            root.position.x = nx; root.position.z = nz;
            root.position.y = terrainH(nx, nz) + (c.flyH || 0);
            FX.burst(root.position.clone().setY(root.position.y + 1), [c.rar.hex, 0xffffff], 14, { speed: 7 });
            break;
          }
        }
      }
    }

    // movement with hop rhythm
    if (c.traits.has('hop') && moveSpd > 0) {
      c.hopT += dt * (c.state === 'flee' ? 3.2 : 2);
      const ph = c.hopT % 1;
      moveSpd *= ph < 0.6 ? 1.7 : 0;
    }
    if (moveSpd > 0) {
      const step = moveSpd * dt;
      const nx = root.position.x + Math.sin(c.heading) * step, nz = root.position.z + Math.cos(c.heading) * step;
      if (canStand(c, nx, nz, baseH) && !hitsProp(c, nx, nz, baseH)) { root.position.x = nx; root.position.z = nz; }
      else { c.heading += Math.PI * (0.6 + Math.random() * 0.6); if (c.state === 'flee') c.fleeFrom = null; }
    }
    c.speed = damp(c.speed, moveSpd, 8, dt);

    // height
    const gh = terrainH(root.position.x, root.position.z);
    let ty = gh;
    if (c.flyH) ty = Math.max(gh, WATER_Y) + c.flyH * (0.8 + c.stride * 0.4) * (c.state === 'flee' ? 1.35 : 1) + Math.sin(c.phase * 2) * 0.5 * c.stride;
    else if (c.traits.has('hop')) { const ph = c.hopT % 1; ty = gh + (ph < 0.6 && c.speed > 0.3 ? Math.sin(ph / 0.6 * Math.PI) * 1.1 * c.stride : 0); if (ph > 0.58 && ph < 0.6 + dt * 3 && c.speed > 0.3 && c.stride > 1.2 && dist < 40) bus.emit('critterStomp', c, dist); }
    c.y = c.flyH || c.traits.has('hop') ? ty : damp(c.y, ty, 14, dt);
    root.position.y = c.y;
    root.rotation.y = turnTo(root.rotation.y, c.heading, dt * 8);
    root.visible = !c.hidden;

    if (!far) animate(c, dt, t);
    else if (Math.random() < 0.02) animate(c, dt, t);

    // flash on hit
    // hit squash, then spring back; the "!" notice pops the pal up a little
    if (c.flash > 0) { c.flash -= dt; const f = c.flash / 0.12; root.scale.set(c.scale * (1 + f * 0.18), c.scale * (1 - f * 0.22), c.scale * (1 + f * 0.18)); }
    else if (c.emote > 0.5) { const f = Math.sin((0.9 - c.emote) / 0.4 * Math.PI); root.scale.set(c.scale * (1 - f * 0.06), c.scale * (1 + f * 0.14), c.scale * (1 - f * 0.06)); }
    else root.scale.setScalar(c.scale);

    // sparkles for mutations / high rarity
    c.sparkle -= dt;
    if (!far && c.sparkle <= 0 && !c.hidden && (c.mut !== 'normal' || RARITY_INDEX[c.sp.rarity] >= 4)) {
      c.sparkle = c.mut === 'rainbow' ? 0.06 : 0.18;
      const col = c.mut === 'gold' ? 0xffe35a : c.mut === 'diamond' ? 0xbff8ff : c.mut === 'rainbow' ? new THREE.Color().setHSL(Math.random(), 1, 0.65).getHex() : c.rar.hex;
      _tmp.set(root.position.x + rand(-1, 1) * c.model.radius, root.position.y + rand(0.2, 1) * c.model.height, root.position.z + rand(-1, 1) * c.model.radius);
      FX.emit(_tmp, col, { speed: 1, up: 3, gravity: 2, size: 0.18, life: 0.9 });
    }

    // label, bar, shadow, ring
    const topY = root.position.y + c.model.height + 0.9;
    const showTag = (!c.hidden || c.revealT > 0) && (dist < 55 + c.model.height * 2 || (scoped && dist < 260) || c.revealT > 0);
    c.tag.visible = showTag;
    const ts = clamp(dist / 30, 1, scoped ? 3.6 : 2.2) * (1 + Math.min(1, c.model.height / 30));
    c.tag.scale.set(4.4 * ts, 1.65 * ts, 1);
    c.tag.position.set(root.position.x, topY + 0.6 * ts, root.position.z);
    const showBar = c.tame > 0 && !c.hidden;
    c.barBg.visible = c.barFg.visible = showBar;
    if (showBar) {
      c.barBg.position.set(root.position.x, topY - 0.15, root.position.z);
      c.barBg.scale.set(3.2 * ts, 0.34 * ts, 1);
      c.barFg.position.set(root.position.x - 1.5 * ts, topY - 0.15, root.position.z);
      c.barFg.scale.set(3.0 * ts * (c.tame / c.tameMax) + 0.001, 0.22 * ts, 1);
      c.barFg.material.color.setHex(c.tame / c.tameMax > 0.75 ? 0xffe35a : 0x6bffe9);
    }
    c.shadow.visible = !c.hidden && !far;
    c.shadow.position.set(root.position.x, gh + 0.06, root.position.z);
    const sk = c.flyH ? clamp(1 - (root.position.y - gh) / 30, 0.35, 1) : 1;
    c.shadow.material.opacity = sk;
    if (c.ring) { c.ring.visible = !c.hidden && dist < 120; c.ring.position.set(root.position.x, gh + 0.08, root.position.z); c.ring.rotation.z = t * 0.8; }
  }

  // keep biomes near a hunter populated; let far-away ones empty out
  const counts = ZONES.map(() => 0);
  for (const c of critters) if (c.zone >= 0) counts[c.zone]++;
  for (let z = 0; z < ZONES.length; z++) {
    if (activeZones.has(z)) {
      if (counts[z] === 0) { for (let i = 0; i < ZONES[z].max; i++) spawn(z, player, true); spawnTimers[z] = rand(2.5, 6); continue; }
      if (counts[z] < ZONES[z].max) {
        spawnTimers[z] -= dt;
        if (spawnTimers[z] <= 0) { spawn(z, player); spawnTimers[z] = rand(2.5, 6); }
      }
    } else if (counts[z] && !keepZone(z, player)) {
      for (const c of [...critters]) if (c.zone === z && c.capture <= 0 && c.tame <= 0 && c.sp.id !== 'glitchling' && !c.titan) remove(c);
    }
  }
}

function turnTo(a, b, k) {
  let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + clamp(d, -k, k);
}

function animate(c, dt, t) {
  const r = c.model.rig, s = c.speed, ph = c.phase;
  const walk = clamp(s / (6 * c.stride), 0, 1.4);
  const cyc = ph * (4 + s * 1.2 / c.stride);
  if (c.state === 'sleep') {
    r.body.position.y = r.body.position.y; // keep
    if (r.eyes) r.eyes.scale.y = 0.12;
    if (r.head) r.head.rotation.x = 0.35 + Math.sin(t * 1.5) * 0.03;
    r.body.scale.y = 1 + Math.sin(t * 1.6) * 0.04;
    if (Math.random() < dt * 0.6) FX.emit(c.root.position.clone().setY(c.root.position.y + c.model.height + 0.3), 0xffffff, { vel: new THREE.Vector3(0.4, 1.4, 0), gravity: 0, size: 0.22, life: 1.4, shrink: true });
    return;
  }
  if (r.head) r.head.rotation.x = Math.sin(ph * 1.3) * 0.08 * (1 - walk * 0.5);
  if (r.head && c.state === 'idle') r.head.rotation.y = Math.sin(ph * 0.6) * 0.45;
  else if (r.head) r.head.rotation.y = damp(r.head.rotation.y, 0, 6, dt);
  // breathing
  r.body.scale.y = 1 + Math.sin(ph * 2.4) * 0.025;
  // blink
  if (r.eyes) {
    c.blinkEyes -= dt;
    r.eyes.scale.y = c.blinkEyes < 0.12 ? 0.15 : 1;
    if (c.blinkEyes < 0) c.blinkEyes = rand(2, 5);
  }
  r.legs.forEach((l, i) => { l.rotation.x = Math.sin(cyc + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.7 * walk; });
  // titans shake the ground with every footfall
  if (c.model.height > 12 && walk > 0.15 && c.pdist < 45 && r.legs.length) {
    const sg = Math.sin(cyc) > 0;
    if (c.stepSg !== undefined && sg !== c.stepSg) bus.emit('critterStomp', c, c.pdist, true);
    c.stepSg = sg;
  }
  if (r.legs.length === 6) r.legs.forEach((l, i) => { l.rotation.y = Math.sin(cyc + i) * 0.4 * walk; l.rotation.x = 0; });
  r.arms.forEach((a, i) => { a.rotation.x = Math.sin(cyc + (i ? 0 : Math.PI)) * 0.6 * walk; a.rotation.z = c.sp.wingsSmall || c.sp.beak ? (i ? -1 : 1) * (0.2 + Math.abs(Math.sin(ph * 10)) * 0.4 * walk) : 0; });
  if (r.tail) { r.tail.rotation.y = Math.sin(ph * (3 + walk * 5)) * 0.35; r.tail.rotation.x = Math.sin(ph * 2) * 0.08; }
  if (r.wings.length) {
    const f = c.sp.wingType === 'bug' ? 40 : c.state === 'flee' ? 16 : 9;
    const amp = c.sp.wingType === 'bug' ? 0.5 : 0.75;
    r.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(ph * f) * amp; });
    r.body.rotation.x = c.state === 'flee' ? 0.25 : 0.08;
  }
  if (r.segs.length) {
    let px = 0, pz = 0;
    r.segs.forEach((sg, i) => {
      const k = i + 1;
      sg.position.set(Math.sin(ph * 4 - k * 0.8) * 0.18 * k * 0.5, 0.5 + Math.sin(ph * 3 - k * 0.7) * 0.12, -k * 0.38);
      sg.rotation.y = Math.cos(ph * 4 - k * 0.8) * 0.3;
      px = sg.position.x; pz = sg.position.z;
    });
    r.head.rotation.y = Math.sin(ph * 4) * 0.15;
  }
  // body bob while walking
  r.body.position.y = r.body.userData.y0 ?? (r.body.userData.y0 = r.body.position.y);
  r.body.position.y = r.body.userData.y0 + Math.abs(Math.sin(cyc)) * 0.05 * walk;
}

export function nearestCritterTo(p, maxD = 9999) {
  let best = null, bd = maxD;
  for (const c of critters) { if (!c.alive || c.hidden) continue; const d = c.root.position.distanceTo(p); if (d < bd) { bd = d; best = c; } }
  return best;
}
export function spawnGlitchling() {
  const zones = [];
  for (let z = 0; z < S.zones; z++) zones.push(z);
  const zone = pick(zones);
  const c = spawn(zone, null, false, SPECIES_BY_ID.glitchling);
  bus.emit('rareSpawn', c);
  return c;
}
