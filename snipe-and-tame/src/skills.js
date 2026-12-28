import * as THREE from '../vendor/three.module.min.js';
import { SKILLS, RARITY_INDEX } from './config.js';
import { S, bus } from './state.js';
import { critters, slowAll, rootCritter, CRIT } from './critters.js';
import { P, dash } from './player.js';
import { volley } from './weapon.js';
import * as FX from './fx.js';
import * as CI from './cine.js';

// Active skills. Each has a level 0..5 in S.skills (0 = not bought yet) and a cooldown here.
export const SK = { cd: Object.fromEntries(SKILLS.map(k => [k.id, 0])), max: Object.fromEntries(SKILLS.map(k => [k.id, 1])), reveal: 0 };
const skill = id => SKILLS.find(k => k.id === id);
export const skillLevel = id => S.skills[id] || 0;

export function useSkill(id) {
  const k = skill(id); if (!k) return { ok: false, why: 'none' };
  const l = skillLevel(id);
  if (l <= 0) return { ok: false, why: 'locked', k };
  if (SK.cd[id] > 0) return { ok: false, why: 'cooldown', k, left: SK.cd[id] };
  if (P.frozen) return { ok: false, why: 'busy', k };
  const v = k.power(l);
  let note = '';
  switch (id) {
    case 'dash':
      dash(v);
      CI.kick(4); CI.shake(0.2);
      break;
    case 'focus':
      slowAll(0.22, v);
      CI.slowmo(0.6, 0.25);
      break;
    case 'net': {
      const c = netTarget();
      if (!c) return { ok: false, why: 'notarget', k };
      rootCritter(c, 2 + l * 0.6);
      if (c.hitBy && c.hitBy !== 'you' && c.tame > 0) c.contested = c.hitBy;
      c.hitBy = 'you';
      c.tame = Math.min(c.tameMax * 0.97, c.tame + c.tameMax * v);
      c.lastHit = performance.now() / 1000 + 9999; // keep the calm from fading while rooted
      setTimeout(() => { c.lastHit = 0; }, (2 + l * 0.6) * 1000);
      const at = c.root.position.clone().setY(c.root.position.y + c.model.height * 0.5);
      FX.ring(at, 0x6ee36a, 26, 8);
      FX.burst(at, [0x6ee36a, 0xffffff, 0x3aa83a], 26, { speed: 7 });
      CI.flash(at, 0x6ee36a, 3 + c.model.height * 0.3, 0.4, { tex: 'ring', grow: 3 });
      note = c.sp.name;
      break;
    }
    case 'pulse': {
      SK.reveal = 6;
      let n = 0, best = null;
      for (const c of critters) {
        if (!c.alive || c.capture > 0) continue;
        if (c.root.position.distanceTo(P.pos) > v) continue;
        n++;
        c.revealT = 6;
        if (!best || RARITY_INDEX[c.sp.rarity] > RARITY_INDEX[best.sp.rarity]) best = c;
        CI.beam(c.root.position.clone(), c.rar.hex, 18 + c.model.height, 2.4, 0.8 + c.model.radius * 0.2);
      }
      FX.ring(P.pos.clone().setY(P.pos.y + 0.5), 0xffd24a, 40, 30);
      note = n ? `${n} pal${n > 1 ? 's' : ''} found${best ? `, best: <b style="color:${best.rar.color}">${best.rar.name} ${best.sp.name}</b>` : ''}` : 'No pals nearby';
      break;
    }
    case 'volley':
      volley(Math.round(v));
      break;
  }
  const cd = k.cd(l);
  SK.cd[id] = cd; SK.max[id] = cd;
  S.stats.skillsUsed = (S.stats.skillsUsed || 0) + 1;
  bus.emit('skillUsed', id, note);
  return { ok: true, k, note };
}

// The pal under the crosshair, or failing that the nearest one in front of the player.
function netTarget() {
  if (P.aim.critter && P.aim.critter.alive && P.aim.dist < 90) return P.aim.critter;
  let best = null, bs = Infinity;
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  for (const c of critters) {
    if (!c.alive || c.capture > 0 || c.hidden) continue;
    const dx = c.root.position.x - P.pos.x, dz = c.root.position.z - P.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 45) continue;
    const front = (dx * fx + dz * fz) / (d || 1);
    if (front < 0.3) continue;
    const s = d * (2 - front);
    if (s < bs) { bs = s; best = c; }
  }
  return best;
}

export function updateSkills(dt) {
  for (const k in SK.cd) if (SK.cd[k] > 0) SK.cd[k] = Math.max(0, SK.cd[k] - dt);
  if (SK.reveal > 0) {
    SK.reveal -= dt;
    for (const c of critters) {
      if (!c.revealT) continue;
      c.revealT -= dt;
      const on = c.revealT > 0 && c.alive;
      if (c.tag) { c.tag.material.depthTest = !on; c.tag.renderOrder = on ? 10 : 0; }
      if (!on) c.revealT = 0;
    }
  }
}
export const focusActive = () => CRIT.slowT > 0;
