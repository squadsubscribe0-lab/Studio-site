import * as THREE from '../vendor/three.module.min.js';
import { ZONES, ZONE_LEN, RIFLES, FARM_TIERS, FARM_SLOTS, SPECIES_BY_ID, RARITIES, RARITY_INDEX, MUTATIONS } from './config.js';
import { S, bus, palIncome, rollMutation, incomePerSec } from './state.js';
import { terrainH, isWalkableCell, isLava, collidersNear, WARPS, inShelter, zoneIndexAt } from './world.js';
import { critters, hunters, pickSpecies, hitCritter } from './critters.js';
import { ST } from './storm.js';
import { fireDart } from './weapon.js';
import { makeAvatar, makePalCube } from './models.js';
import { nameTagTexture } from './textures.js';
import { setRivalFarm, rivalFarmPos, RIVAL_FARMS } from './base.js';
import { clamp, rand, pick, damp } from './util.js';
import * as FX from './fx.js';
import * as CI from './cine.js';

// ---------------------------------------------------------------------------
// Tamers. Every hunter in the world is an Actor with a controller:
//   'local'  - the player on this device (lives in player.js / main.js)
//   'ai'     - a rival run by the brain below
//   'remote' - a player on another device (multiplayer, later): its intents
//              (move target, aim, fire) arrive over the network instead of
//              from think(); everything else here stays the same.
// An Actor's saved/networked state is plain JSON (see snapshot()).
// ---------------------------------------------------------------------------

const PROFILES = [
  { id: 'nova',  name: 'Nova',        sharp: true,  color: 0xff4fd8, colors: { jacket: 0x2a1a4a, jacket2: 0x1a1030, trim: 0xff4fd8, hat: 0x1a1030, hatBand: 0x7af0ff, hair: 0xf4f4ff, pants: 0x1a1030, pack: 0x5a3aa8, pack2: 0x3a2a7a } },
  { id: 'pixel', name: 'PixelPaws',   sharp: false, color: 0x3fa7ff, colors: { jacket: 0x3fa7ff, jacket2: 0x2a7acc, trim: 0xffffff, hat: 0xffffff, hatBand: 0x3fa7ff, hair: 0x2a1a10, pants: 0x2a3a5a } },
  { id: 'bea',   name: 'Blocky_Bea',  sharp: false, color: 0xffb72b, colors: { jacket: 0xffb72b, jacket2: 0xd98a1a, trim: 0x6a3a1a, hat: 0xff6f8a, hatBand: 0xffffff, hair: 0xe85a2a, pants: 0x4a3a6a } },
  { id: 'turbo', name: 'TurboTamer',  sharp: false, color: 0x6ee36a, colors: { jacket: 0x6ee36a, jacket2: 0x3aa83a, trim: 0x1b1530, hat: 0x1b1530, hatBand: 0x6ee36a, hair: 0x1a1a1a, pants: 0x30343c, skin: 0xc68a5a } },
];
export const RIVAL_IDS = PROFILES.map(p => p.id);
export const rivals = [];
// Titan Hunt: the event's Gigantic pal, which rivals that joined race the player for
let TITAN = null;
const titanUp = () => TITAN && TITAN.alive && TITAN.capture <= 0;

let scene, player;
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _near = [];

function freshRival(p, i) {
  // rivals start a little behind the player so the race feels fair
  const z = Math.max(1, Math.min(ZONES.length, (S.zones || 1) - (p.sharp ? 0 : 1)));
  return { id: p.id, name: p.name, coins: 0, zones: z, rifle: Math.max(0, (S.rifle || 0) - (p.sharp ? 0 : 1)), farmTier: 0, carryCap: p.sharp ? 4 : 2, pals: [], tamed: 0, best: 0 };
}

class Actor {
  constructor(p, i, data) {
    this.p = p; this.i = i; this.id = p.id; this.name = p.name; this.sharp = p.sharp;
    this.controller = 'ai';
    this.d = data;                       // saved part
    this.pos = new THREE.Vector3(); this.yaw = 0; this.speed = 0; this.walkPh = Math.random() * 6;
    this.state = 'home'; this.timer = rand(2, 6); this.zone = -1; this.target = null; this.path = [];
    this.carry = []; this.cool = 1; this.ammo = 12; this.reloadT = 0; this.aimT = 0; this.stuckT = 0;
    this.sim = false; this.simT = 0; this.lastSeen = new THREE.Vector3(); this.tv = new THREE.Vector3(); this.prog = { x: 0, z: 0, best: 0, t: 0 }; this.stalled = false; this.tp = new THREE.Vector3(); this.tpOf = null;
    this.hunter = { id: p.id, pos: this.pos, scoped: false };
    this.cubes = [];
    this.makeModel();
    const home = rivalFarmPos(i);
    this.pos.set(home.x + rand(-3, 3), terrainH(home.x, home.z), home.z - 4);
    this.updateFarm(true);
  }
  makeModel() {
    this.av = makeAvatar(this.p.colors);
    this.av.root.scale.setScalar(0.98);
    scene.add(this.av.root);
    const tex = nameTagTexture(this.name, this.sharp ? 'Top Tamer' : 'Tamer', '#' + this.p.color.toString(16).padStart(6, '0'));
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, color: tex ? 0xffffff : this.p.color }));
    this.tag.scale.set(6, 2.25, 1); this.tag.position.y = 7.4;
    this.tag.renderOrder = 5;
    this.av.root.add(this.tag);
  }
  // --- economy ---
  income() {
    const T = FARM_TIERS[this.d.farmTier] || FARM_TIERS[0];
    let s = 0;
    for (const p of this.d.pals.slice(0, FARM_SLOTS)) s += palIncome(p);
    return s * T.mult;
  }
  updateFarm(force) { setRivalFarm(this.i, { name: this.name, color: this.p.color, tier: this.d.farmTier, pals: this.d.pals, score: this.income() }); }
  addPal(spId, mut) {
    const same = this.d.pals.find(p => p.sp === spId && p.mut === mut);
    if (same) same.lvl = Math.min(25, same.lvl + 1);
    else this.d.pals.push({ sp: spId, mut, lvl: 1 });
    this.d.pals.sort((a, b) => palIncome(b) - palIncome(a));
    if (this.d.pals.length > 30) this.d.pals.length = 30;
    this.d.tamed++;
  }
  shop() {
    const d = this.d;
    // unlock the next biome, then a better rifle, then a better ranch, then a bigger pack
    const nz = ZONES[d.zones];
    if (nz && d.coins >= nz.cost) { d.coins -= nz.cost; d.zones++; chat(this, `unlocked ${nz.name}!`, 'sys'); return; }
    const nr = RIFLES[d.rifle + 1];
    if (nr && d.coins >= nr.cost * 1.3) { d.coins -= nr.cost; d.rifle++; if (this.sharp) chat(this, `new rifle: ${nr.name}`, 'sys'); return; }
    const nt = FARM_TIERS[d.farmTier + 1];
    if (nt && d.coins >= nt.cost * 1.2) { d.coins -= nt.cost; d.farmTier++; chat(this, `upgraded to the ${nt.name}`, 'sys'); this.updateFarm(); return; }
    if (d.carryCap < (this.sharp ? 7 : 5) && d.coins >= 400 * Math.pow(6, d.carryCap)) { d.coins -= 400 * Math.pow(6, d.carryCap); d.carryCap++; }
  }
  pickZone() {
    const max = this.d.zones - 1;
    if (this.titanJoin && titanUp() && TITAN.zone <= max) return TITAN.zone;
    if (this.sharp) return max;
    return clamp(max - (Math.random() < 0.5 ? 0 : Math.random() < 0.6 ? 1 : 2), 0, max);
  }
  // --- movement ---
  stepTo(x, z, dt, run = 1) {
    const dx = x - this.pos.x, dz = z - this.pos.z, dist = Math.hypot(dx, dz);
    // progress watchdog: no real progress toward the same goal for 4 s means we are stuck
    const pg = this.prog;
    if (Math.hypot(pg.x - x, pg.z - z) > 3) { pg.x = x; pg.z = z; pg.best = dist; pg.t = 0; }
    else if (dist < pg.best - 1) { pg.best = dist; pg.t = 0; } else pg.t += dt;
    this.stalled = pg.t > 4;
    if (dist < (this.arrive || 0.6)) { this.speed = damp(this.speed, 0, 10, dt); return true; }
    const want = Math.atan2(dx, dz);
    let yaw = want, ok = false;
    // look ahead and bend around trees, rocks, water and lava
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
      const a = want + off + (this.detour || 0);
      const px = this.pos.x + Math.sin(a) * 2.4, pz = this.pos.z + Math.cos(a) * 2.4;
      if (this.free(px, pz)) { yaw = a; ok = true; break; }
    }
    if (!ok) { this.stuckT += dt; if (this.stuckT > 1) { this.detour = rand(-2, 2); this.stuckT = 0; } }
    else if (Math.random() < dt * 0.3) this.detour = 0;
    let dy = yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * Math.min(1, dt * 8);
    // ease off near the point so the turn rate can bring us in (no orbiting a waypoint)
    const spd = (this.sharp ? 21 : 17) * run * clamp(dist / 6, 0.35, 1);
    this.speed = damp(this.speed, ok ? spd : 4, 6, dt);
    const step = Math.min(dist, this.speed * dt);
    const nx = this.pos.x + Math.sin(this.yaw) * step, nz = this.pos.z + Math.cos(this.yaw) * step;
    if (this.free(nx, nz) || !ok) { this.pos.x = nx; this.pos.z = nz; }
    return false;
  }
  free(x, z) {
    if (Math.abs(x) > 50) return false;
    if (z > -1 && (!isWalkableCell(x, z) || isLava(x, z))) return false;
    const y = terrainH(x, z);
    for (const c of collidersNear(x, z, 0.8, _near)) {
      if (!c.solid || c.tag === 'warp') continue;
      if (x > c.min[0] - 0.7 && x < c.max[0] + 0.7 && z > c.min[2] - 0.7 && z < c.max[2] + 0.7 && c.max[1] > y + 1 && c.min[1] < y + 3) return false;
    }
    return true;
  }
  warpTo(zone) {
    const w = WARPS.find(v => v.zone === zone) || WARPS[0];
    const show = this.pos.distanceTo(player) < 120;
    if (show) { FX.burst(this.pos.clone().setY(this.pos.y + 2.5), [this.p.color, 0xffffff, 0x7af0ff], 22, { speed: 8 }); CI.flash(this.pos.clone().setY(this.pos.y + 2.5), 0x7af0ff, 4, 0.3, { tex: 'ring', grow: 4 }); }
    this.pos.set(w.x + rand(-1.5, 1.5), 0, w.z + 3 + rand(0, 2));
    this.pos.y = terrainH(this.pos.x, this.pos.z);
    this.zone = zone;
    if (this.pos.distanceTo(player) < 120) FX.burst(this.pos.clone().setY(this.pos.y + 2.5), [this.p.color, 0xffffff, 0x7af0ff], 22, { speed: 8 });
  }
  // --- brain ---
  think(dt, t) {
    const d = this.d;
    switch (this.state) {
      case 'home': {
        this.timer -= dt;
        if (this.carry.length) this.deposit();
        if (this.timer <= 0) {
          this.shop();
          this.huntZone = this.pickZone();
          // stay home while the storm is about to sweep
          if (ST.phase === 'sweep' || (ST.phase === 'calm' && ST.t < 14)) { this.timer = 3; break; }
          const side = Math.sign(RIVAL_FARMS[this.i].x);
          const f = RIVAL_FARMS[this.i];
          this.path = [[f.x, f.z + 14], [side * 9, f.z + 16], [side * 9, -72], [side * 24.5, -68], [side * 24.5, -14], [26, -8], [WARPS[0].x, WARPS[0].z]];
          this.state = 'toWarp';
        }
        break;
      }
      case 'toWarp':
      case 'toFarm': {
        const wp = this.path[0];
        if (!wp) { if (this.state === 'toWarp') { this.warpTo(this.huntZone); this.state = 'hunt'; this.timer = 0; } else { this.state = 'home'; this.timer = rand(3, 8); } break; }
        this.arrive = this.path.length > 1 ? 2.2 : 1;
        if (this.stepTo(wp[0], wp[1], dt)) this.path.shift();
        else if (this.stalled) this.unstick(wp[0], wp[1]);
        this.arrive = 0;
        break;
      }
      case 'leave': {
        // walk back to this biome's warp, then jump home
        const w = WARPS.find(v => v.zone === this.zone) || WARPS[0];
        // a stuck tamer uses their recall instead of walking
        if (this.stepTo(w.x, w.z, dt, 1.1) || this.stalled) {
          this.warpTo(-1);
          const side = Math.sign(RIVAL_FARMS[this.i].x), f = RIVAL_FARMS[this.i];
          this.path = [[26, -10], [side * 24.5, -14], [side * 24.5, -68], [side * 9, -72], [side * 9, f.z + 16], [f.x, f.z + 10]];
          this.state = 'toFarm';
        }
        break;
      }
      case 'hunt': this.hunt(dt, t); break;
    }
  }
  hunt(dt, t) {
    const z0 = this.zone * ZONE_LEN + 6, z1 = this.zone * ZONE_LEN + ZONE_LEN - 6;
    // storm sense: Nova always runs early; tamers mostly do
    const warned = (ST.phase === 'calm' && ST.t < (this.sharp ? 13 : 7)) || (ST.phase === 'sweep' && ST.z - this.pos.z < (this.sharp ? 140 : 60) && ST.z > this.pos.z);
    if (warned && !this.ignoreStorm) {
      if (!this.sharp && Math.random() < dt * 0.15) this.ignoreStorm = true; // sometimes greedy
      else { this.state = 'leave'; if (this.sharp && this.carry.length && Math.random() < 0.5) chat(this, 'storm incoming, heading home', ''); return; }
    }
    if (this.carry.length >= this.d.carryCap) { this.state = 'leave'; return; }
    if (this.sim) { this.simHunt(dt); this.wander(dt, z0, z1); return; }
    if (this.titanJoin && titanUp() && TITAN.zone === this.zone && this.target !== TITAN && !TITAN.hidden) this.target = TITAN;
    // keep the target if it is still a fair pick
    let c = this.target;
    if (!c || !c.alive || c.capture > 0 || c.hidden || c.zone !== this.zone || (this.hitByOther(c) && !this.sharp && Math.random() < dt * 0.4)) c = this.target = this.pickTarget();
    if (!c) { this.wander(dt, z0, z1); return; }
    const cp = c.root.position;
    const dist = Math.hypot(cp.x - this.pos.x, cp.z - this.pos.z);
    // close to a comfortable range, shoot from there; shy pals are worked from further out
    const shy = c.traits && c.traits.has('shy');
    const pref = (this.sharp ? 30 : 20) + (shy ? 14 : 0) + c.model.radius;
    const range = this.sharp ? 62 : 40;
    if (dist > range) { this.stepTo(cp.x, clamp(cp.z, z0, z1), dt); this.aimT = 0; if (this.stalled) { this.target = null; this.prog.t = 0; this.detour = rand(-2, 2); } return; }
    if (dist > pref + 6) this.stepTo(cp.x, clamp(cp.z, z0, z1), dt, 0.55);
    else if (dist < pref * 0.45) this.stepTo(this.pos.x - (cp.x - this.pos.x), clamp(this.pos.z - (cp.z - this.pos.z), z0, z1), dt, 0.6);
    else this.speed = damp(this.speed, 0, 10, dt);
    // face and fire
    let dy = Math.atan2(cp.x - this.pos.x, cp.z - this.pos.z) - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * Math.min(1, dt * 10);
    this.aimT += dt;
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = RIFLES[this.d.rifle].mag; return; }
    this.cool -= dt;
    if (this.cool <= 0 && this.aimT > (this.sharp ? 0.25 : 0.6) && Math.abs(dy) < 0.25) this.shoot(c);
  }
  hitByOther(c) { return c.hitBy && c.hitBy !== this.id && c.tame > c.tameMax * 0.4; }
  pickTarget() {
    if (this.titanJoin && titanUp() && TITAN.zone === this.zone && !TITAN.hidden) return TITAN;
    let best = null, bs = -1;
    const base = this.sharp ? 3.2 : 1.7;
    for (const c of critters) {
      if (!c.alive || c.capture > 0 || c.hidden || c.zone !== this.zone) continue;
      const ri = RARITY_INDEX[c.sp.rarity];
      const dist = Math.hypot(c.root.position.x - this.pos.x, c.root.position.z - this.pos.z);
      let s = Math.pow(base, ri) * (c.mut !== 'normal' ? 2 : 1) / (dist + 25);
      // Nova loves stealing a pal you have nearly tamed
      if (this.sharp && c.hitBy === 'you' && c.tame > c.tameMax * 0.5) s *= 2.5;
      if (!this.sharp && c.hitBy && c.hitBy !== this.id) s *= 0.4;
      if (c.hitBy === this.id) s *= 3;
      // skip pals this rifle cannot tame before the bar drains (giants, storm secrets)
      const per = RIFLES[this.d.rifle].dmg * (this.sharp ? 1.6 : 0.8);
      if (c.tameMax > per * (this.sharp ? 45 : 18)) continue;
      if (s > bs) { bs = s; best = c; }
    }
    return best;
  }
  shoot(c) {
    const r = RIFLES[this.d.rifle];
    const head = this.sharp ? Math.random() < 0.75 : Math.random() < 0.2;
    if (head && c.model.hit.head) { c.model.hit.head.getCenter(_a); c.root.updateMatrixWorld(); c.root.localToWorld(_a); }
    else _a.copy(c.root.position).setY(c.root.position.y + c.model.height * 0.45);
    const from = _v.set(this.pos.x + Math.sin(this.yaw) * 1.2, this.pos.y + 3.6, this.pos.z + Math.cos(this.yaw) * 1.2).clone();
    const dist = from.distanceTo(_a);
    const speed = r.speed, tt = dist / speed;
    // lead the target (Nova fully, tamers a little) and allow for dart drop
    _a.addScaledVector(this.tpOf === c ? this.tv : _b.set(0, 0, 0), tt * (this.sharp ? 1 : 0.6));
    _a.y += 0.5 * 9 * tt * tt;
    const err = (this.sharp ? 0.005 : 0.016) * dist;
    _a.x += rand(-err, err); _a.y += rand(-err, err) * 0.6; _a.z += rand(-err, err);
    fireDart({ from, dir: _a.clone().sub(from), speed, dmg: r.dmg * (this.sharp ? 1.1 : 0.9), color: this.p.color, owner: this.id, src: this.pos.clone() });
    this.cool = r.fire * (this.sharp ? 1.0 : 1.4);
    this.ammo--; this.lastFire = performance.now() / 1000;
    if (this.ammo <= 0) this.reloadT = r.reload * 1.4;
    if (this.pos.distanceTo(player) < 70) bus.emit('rivalFire', this.pos);
  }
  simHunt(dt) {
    // far from the player: no darts, just a fair dice roll on time spent hunting
    if (this.titanJoin && titanUp() && TITAN.zone === this.zone) {
      // racing for the titan out of sight: land a dart now and then
      this.titanT = (this.titanT || 0) - dt;
      if (this.titanT <= 0) {
        this.titanT = 1.2 + Math.random() * 0.4;
        if (Math.random() < (this.sharp ? 0.75 : 0.4)) hitCritter(TITAN, Math.random() < (this.sharp ? 0.6 : 0.2) ? 'head' : 'body', RIFLES[this.d.rifle].dmg * (this.sharp ? 1.1 : 0.9), this.gt || 0, this.pos, this.id);
      }
      return;
    }
    this.simT -= dt;
    if (this.simT > 0) return;
    this.simT = (this.sharp ? 7 : 12) + Math.random() * 8;
    const sp = pickSpecies(this.zone);
    if (!sp) return;
    this.onCapture({ sp, mut: rollMutation() });
  }
  wander(dt, z0, z1) {
    if (!this.wt || this.stepTo(this.wt[0], this.wt[1], dt, 0.7) || this.stalled) { this.wt = [rand(-40, 40), rand(z0, z1)]; this.prog.t = 0; }
  }
  // blocked on the way: out of the player's sight just hop to the point, in sight pick a new detour
  unstick(x, z) {
    this.prog.t = 0;
    if (this.pos.distanceTo(player) > 70 && Math.hypot(x - player.x, z - player.z) > 70) { this.pos.x = x; this.pos.z = z; }
    else { this.detour = rand(-2.2, 2.2); if (Math.random() < 0.35) { this.pos.x = x; this.pos.z = z; } }
  }
  onCapture({ sp, mut }) {
    this.carry.push({ sp: sp.id, mut });
    bus.emit('rivalTamed', this.id, sp, mut);
    const ri = RARITY_INDEX[sp.rarity];
    if (ri > this.d.best) this.d.best = ri;
    if (ri >= 3 || mut !== 'normal') {
      const m = MUTATIONS.find(x => x.id === mut);
      chat(this, `tamed a ${m && m.name ? m.name + ' ' : ''}<b style="color:${RARITIES[ri].color}">${sp.name}</b>!`, 'rare');
    }
    this.target = null;
  }
  deposit() {
    for (const c of this.carry) this.addPal(c.sp, c.mut);
    this.carry.length = 0;
    this.updateFarm();
  }
  caughtByStorm() {
    if (this.carry.length) chat(this, `got zapped by the storm and dropped ${this.carry.length} pal${this.carry.length > 1 ? 's' : ''}`, 'bad');
    this.carry.length = 0; this.ignoreStorm = false;
    if (this.pos.distanceTo(player) < 120) FX.burst(this.pos.clone().setY(this.pos.y + 3), [0xb46bff, 0x3ff3ff], 20, { speed: 8 });
    this.warpTo(-1);
    const f = RIVAL_FARMS[this.i], side = Math.sign(f.x);
    this.path = [[26, -10], [side * 24.5, -14], [side * 24.5, -68], [side * 9, -72], [side * 9, f.z + 16], [f.x, f.z + 10]];
    this.state = 'toFarm';
  }
  // --- per frame ---
  update(dt, t) {
    this.gt = t;
    this.d.coins += this.income() * dt;
    const pz = zoneIndexAt(player.z), mz = zoneIndexAt(this.pos.z);
    // only rivals near the player hunt for real; the rest are simulated cheaply
    const near = Math.abs(Math.max(0, mz) - Math.max(0, pz)) <= 1 || (mz < 0 && pz < 0);
    this.sim = !near;
    const hi = hunters.indexOf(this.hunter);
    if (this.state === 'hunt' && !this.sim) { if (hi < 0) hunters.push(this.hunter); }
    else if (hi >= 0) hunters.splice(hi, 1);
    // track the target's velocity ourselves (smoothed) so we can lead moving pals
    if (this.target) {
      const cp = this.target.root.position;
      if (this.tpOf === this.target && dt > 0) { _b.subVectors(cp, this.tp).divideScalar(dt); this.tv.lerp(_b, Math.min(1, dt * 6)); }
      else this.tv.set(0, 0, 0);
      this.tp.copy(cp); this.tpOf = this.target;
    }
    this.think(dt, t);
    this.pos.y = terrainH(this.pos.x, this.pos.z);
    // storm: anyone out in the open when the wall passes loses what they carry
    if (ST.phase === 'sweep' && this.pos.z > 0 && Math.abs(this.pos.z - ST.z) < 2.5 && !inShelter(this.pos)) this.caughtByStorm();
    this.animate(dt, t);
  }
  animate(dt, t) {
    const { root, rig } = this.av;
    const far = this.pos.distanceTo(player) > 200;
    root.visible = !far;
    root.position.copy(this.pos);
    root.rotation.y = this.yaw;
    if (far) return;
    const walk = clamp(this.speed / 16, 0, 1.3);
    this.walkPh += dt * (6 + this.speed * 0.5) * (walk > 0.05 ? 1 : 0);
    const sw = Math.sin(this.walkPh) * 0.95 * walk;
    rig.legL.rotation.x = sw; rig.legR.rotation.x = -sw;
    const aiming = this.state === 'hunt' && this.target && this.speed < 3;
    rig.armL.rotation.x = aiming ? -1.35 : -sw * 0.8;
    rig.armR.rotation.x = aiming ? -Math.PI / 2 : sw * 0.8;
    rig.torso.position.y = 2 + Math.abs(Math.sin(this.walkPh)) * 0.12 * walk;
    rig.head.position.y = 4 + Math.abs(Math.sin(this.walkPh)) * 0.12 * walk;
    // carried pal cubes stack over the backpack
    while (this.cubes.length < this.carry.length) { const m = makePalCube(0xffffff); m.scale.setScalar(0.55); root.add(m); this.cubes.push(m); }
    this.cubes.forEach((m, k) => {
      m.visible = k < this.carry.length;
      if (!m.visible) return;
      const sp = SPECIES_BY_ID[this.carry[k].sp];
      const hex = RARITIES[RARITY_INDEX[sp.rarity]].hex;
      if (m.userData.hex !== hex) { m.userData.hex = hex; m.traverse(o => { if (o.material && o.material.color) o.material.color.setHex(hex); }); }
      m.position.set(0, 5.6 + k * 0.75 + Math.sin(t * 3 + k) * 0.08, -1.1);
      m.rotation.y = t * 1.5 + k;
    });
  }
  snapshot() { return { id: this.id, x: this.pos.x, z: this.pos.z, yaw: this.yaw, state: this.state, carry: this.carry.length, ...this.d }; }
}

// ---------- chat feed (Roblox-style) ----------
export function chat(who, html, kind = '') {
  bus.emit('chat', { name: who ? who.name : '', color: who ? '#' + who.p.color.toString(16).padStart(6, '0') : '#ffe35a', html, kind });
}
const IDLE_LINES = ['anyone seen a mythic today?', 'gg', 'my ranch is getting huge', 'that storm is brutal lol', 'brb collecting coins', 'who wants to race to the next biome', 'nice shot!', 'headshots are the way'];

export function initRivals(sc, playerPos) {
  scene = sc; player = playerPos;
  if (!S.rivals || S.rivals.length !== PROFILES.length) S.rivals = PROFILES.map((p, i) => freshRival(p, i));
  PROFILES.forEach((p, i) => {
    const d = { ...freshRival(p, i), ...S.rivals[i] };
    S.rivals[i] = d;
    rivals.push(new Actor(p, i, d));
  });
  // captures and steals between tamers
  bus.on('captured', e => {
    const r = rivals.find(x => x.id === e.owner);
    if (r) {
      r.onCapture(e);
      if (e.from === 'you') { chat(r, `stole your <b style="color:${e.rar.color}">${e.sp.name}</b>!`, 'bad'); bus.emit('stolen', r, e); }
    } else if (e.owner === 'you' && e.from && e.from !== 'you') {
      const v = rivals.find(x => x.id === e.from);
      S.stats.steals = (S.stats.steals || 0) + 1;
      if (v) chat(null, `You stole a <b style="color:${e.rar.color}">${e.sp.name}</b> from ${v.name}!`, 'good');
    }
  });
  bus.on('rebirthed', () => { for (const r of rivals) { r.d.zones = Math.max(1, Math.min(r.d.zones, S.zones + 1)); } });
  setTimeout(() => chat(rivals[0], 'hi! race you to the best ranch 😎', ''), 9000);
}

let chatT = 30, beatT = 0;
export function updateRivals(dt, t) {
  let reach = 0;
  for (const r of rivals) {
    r.update(dt, t);
    if (r.state === 'hunt' || r.state === 'leave') reach = Math.max(reach, r.zone);
  }
  ST.reach = reach;
  chatT -= dt;
  if (chatT <= 0) { chatT = rand(45, 110); const r = pick(rivals); chat(r, pick(IDLE_LINES), ''); }
  // leaderboard stats for quests
  beatT -= dt;
  if (beatT <= 0) {
    beatT = 2;
    const mine = incomePerSec();
    let beat = 0;
    for (const r of rivals) if (mine > r.income()) beat++;
    S.stats.beatRival = Math.max(S.stats.beatRival || 0, beat);
    const nova = rivals.find(r => r.sharp);
    if (nova && mine > nova.income()) S.stats.beatNova = 1;
  }
}

// A Titan Hunt has started: Nova always races for it, the others most of the time.
export function joinTitan(c) {
  TITAN = c;
  if (!c) { for (const r of rivals) r.titanJoin = false; return []; }
  const joined = [];
  for (const r of rivals) {
    r.titanJoin = r.d.zones > c.zone && (r.sharp || Math.random() < 0.6);
    if (!r.titanJoin) continue;
    joined.push(r);
    if (r.state === 'hunt' && r.zone !== c.zone) { r.warpTo(c.zone); r.target = null; }
    else if (r.state === 'home') r.timer = Math.min(r.timer, 0.5);
  }
  return joined;
}

// Leaderboard rows: you plus every rival, best first.
export function leaderboard() {
  const lg = S.league || {};
  const rows = [{ name: 'You', color: '#ffe35a', score: incomePerSec(), tamed: S.stats.tamed, you: true, badge: lg.badge && lg.badgeWeek === lg.week ? lg.badge : null }];
  for (const r of rivals) rows.push({ name: r.name, color: '#' + r.p.color.toString(16).padStart(6, '0'), score: r.income(), tamed: r.d.tamed, sharp: r.sharp });
  return rows.sort((a, b) => b.score - a.score);
}
