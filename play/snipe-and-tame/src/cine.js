import * as THREE from '../vendor/three.module.min.js';
import { glowTexture, starTexture, beamTexture, emoteTexture, ringTexture, runeTexture, HAS_DOM } from './textures.js';
import { clamp, lerp, smooth } from './util.js';

// Camera juice, cinematic camera tracks, screen transitions and sprite VFX.
export const CINE = {
  shake: 0, kick: 0, timeScale: 1, slowT: 0, slowScale: 1,
  letter: 0, track: null, lock: false, iris: 1, irisDir: 0, irisMid: null, irisHold: 0,
};
let scene = null, dom = {};
const pool = [], beams = [], decals = [];
const _v = new THREE.Vector3(), _look = new THREE.Vector3(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _r = new THREE.Vector3();

export function initCine(sc) {
  scene = sc;
  if (!HAS_DOM) return;
  dom = { top: document.getElementById('lbTop'), bot: document.getElementById('lbBot'), iris: document.getElementById('iris'), skip: document.getElementById('cineSkip') };
}

// ---------- juice ----------
export function shake(a) { CINE.shake = Math.min(1.4, Math.max(CINE.shake, a)); }
export function kick(deg) { CINE.kick = Math.max(CINE.kick, deg); }
export function slowmo(scale, dur) { CINE.slowScale = scale; CINE.slowT = Math.max(CINE.slowT, dur); }
// Jump straight to a time scale (no easing), for bullet cams where every frame counts.
export function setTimeScale(scale, dur) { CINE.timeScale = CINE.slowScale = scale; CINE.slowT = dur; }
export function endSlowmo() { CINE.slowT = 0; }
// Ease the current camera track out early (a bullet cam whose dart missed).
export function endTrack(blend = 0.35) {
  const tr = CINE.track; if (!tr) return;
  tr.blendOut = blend; tr.dur = Math.min(tr.dur, tr.t + blend);
}

// ---------- sprite VFX (additive, pooled) ----------
const TEX = {};
function tex(name) {
  if (!(name in TEX)) TEX[name] = name === 'star' ? starTexture() : name === 'ring' ? ringTexture() : name === 'rune' ? runeTexture() : name.startsWith('emote_') ? emoteTexture(name.slice(6)) : glowTexture();
  return TEX[name];
}
function getSprite() {
  let s = pool.find(p => p.life <= 0);
  if (!s) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    spr.renderOrder = 8; spr.visible = false;
    if (scene) scene.add(spr);
    s = { spr, life: 0, max: 1, size: 1, grow: 1, follow: null, off: new THREE.Vector3(), vel: new THREE.Vector3(), spin: 0, pop: false, fade: true };
    pool.push(s);
  }
  return s;
}
// o: tex ('glow'|'star'|'ring'|'emote_alert'...), grow (end size multiplier), follow (Object3D), vel, spin, additive, pop, depthTest
export function flash(pos, color, size, life = 0.15, o = {}) {
  const s = getSprite();
  const m = s.spr.material;
  m.map = tex(o.tex || 'glow'); m.color.setHex(color);
  m.blending = o.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending;
  m.depthTest = o.depthTest !== false; m.opacity = 1; m.rotation = Math.random() * Math.PI; m.needsUpdate = true;
  s.spr.position.copy(pos); s.off.copy(pos);
  s.life = s.max = life; s.size = size; s.grow = o.grow ?? 1; s.follow = o.follow || null; s.spin = o.spin ?? 0;
  s.vel.copy(o.vel || _v.set(0, 0, 0)); s.pop = !!o.pop; s.fade = o.fade !== false;
  if (s.follow) s.off.sub(s.follow.position);
  s.spr.scale.setScalar(size); s.spr.visible = true;
  return s;
}
export function emote(target, height, kind) {
  const p = target.position.clone(); p.y += height + 1.2 + height * 0.08;
  flash(p, 0xffffff, 1.6 + height * 0.12, kind === 'heart' ? 1.1 : 0.9, { tex: 'emote_' + kind, additive: false, follow: target, pop: true, vel: new THREE.Vector3(0, kind === 'heart' ? 1.5 : 0.4, 0), depthTest: false });
}

// Rarity light beam (tall additive cylinder) used for captures and rare reveals.
let beamGeo = null;
export function beam(pos, color, height = 40, life = 2, radius = 2.2) {
  if (!scene) return;
  if (!beamGeo) { beamGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); beamGeo.translate(0, 0.5, 0); }
  const mat = new THREE.MeshBasicMaterial({ map: beamTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const m = new THREE.Mesh(beamGeo, mat);
  m.position.copy(pos); m.scale.set(radius, height, radius); m.renderOrder = 7;
  scene.add(m);
  beams.push({ m, life, max: life, r: radius });
}

// Flat additive circles on the ground (summoning circles, shock rings). o: tex, grow, spin, rise, fadeIn
let decalGeo = null;
export function decal(pos, color, size, life = 1, o = {}) {
  if (!scene) return null;
  if (!decalGeo) { decalGeo = new THREE.PlaneGeometry(1, 1); decalGeo.rotateX(-Math.PI / 2); }
  let d = decals.find(x => x.life <= 0);
  if (!d) {
    const m = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.renderOrder = 7; m.visible = false; scene.add(m);
    d = { m, life: 0 }; decals.push(d);
  }
  const mt = d.m.material;
  mt.map = tex(o.tex || 'ring'); mt.color.setHex(color); mt.opacity = 0; mt.needsUpdate = true;
  d.m.position.copy(pos); d.m.rotation.set(0, Math.random() * Math.PI * 2, 0); d.m.scale.setScalar(size); d.m.visible = true;
  Object.assign(d, { life, max: life, size, grow: o.grow ?? 1, spin: o.spin ?? 0, rise: o.rise ?? 0, fadeIn: o.fadeIn ?? 0.12 });
  return d;
}

// ---------- camera tracks ----------
// track: { dur, pose(t, k, out:{pos, look}), letter, lock, blendIn, blendOut, skippable, onEnd }
export function play(track) {
  if (CINE.track && CINE.track.onEnd) CINE.track.onEnd();
  CINE.track = { t: 0, blendIn: 0.6, blendOut: 0.7, ...track, out: { pos: new THREE.Vector3(), look: new THREE.Vector3() } };
  CINE.lock = !!track.lock;
}
export const playing = () => !!CINE.track;
export function skip() { const tr = CINE.track; if (tr && tr.skippable && tr.t < tr.dur - tr.blendOut) tr.t = tr.dur - tr.blendOut; }

// Called after the gameplay camera is placed; blends the cinematic pose over it, then adds shake and FOV kick.
export function applyCamera(rdt, cam, baseFov) {
  const tr = CINE.track;
  if (tr) {
    tr.t += rdt;
    const k = clamp(tr.t / tr.dur, 0, 1);
    tr.pose(tr.t, k, tr.out);
    const w = smooth(clamp(Math.min(tr.t / tr.blendIn, (tr.dur - tr.t) / tr.blendOut), 0, 1));
    _q0.copy(cam.quaternion);
    _m.lookAt(tr.out.pos, tr.out.look, _up); _q1.setFromRotationMatrix(_m);
    cam.position.lerp(tr.out.pos, w);
    cam.quaternion.slerpQuaternions(_q0, _q1, w);
    if (tr.t >= tr.dur) { CINE.track = null; CINE.lock = false; if (tr.onEnd) tr.onEnd(); }
  }
  if (CINE.shake > 0.001) {
    const s = CINE.shake * CINE.shake, t = performance.now() / 1000;
    _r.set(Math.sin(t * 71.3) + Math.sin(t * 43.1) * 0.5, Math.sin(t * 63.7 + 1) + Math.sin(t * 37.9) * 0.5, 0).multiplyScalar(0.35 * s);
    _r.applyQuaternion(cam.quaternion);
    cam.position.add(_r);
    cam.rotateZ(Math.sin(t * 53.3) * 0.03 * s);
    CINE.shake = Math.max(0, CINE.shake - rdt * 2.6);
  }
  const fov = baseFov + CINE.kick;
  if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  CINE.kick = Math.max(0, CINE.kick - rdt * CINE.kick * 9 - rdt);
}

// ---------- screen transitions (iris wipe) ----------
export function iris(midFn, hold = 0.12) {
  CINE.irisDir = -1; CINE.irisMid = midFn; CINE.irisHold = hold;
}

// Returns the scaled game dt.
export function updateCine(rdt, camera) {
  // slow motion eases back to normal
  if (CINE.slowT > 0) { CINE.slowT -= rdt; CINE.timeScale = lerp(CINE.timeScale, CINE.slowScale, 1 - Math.exp(-rdt * 14)); }
  else CINE.timeScale = lerp(CINE.timeScale, 1, 1 - Math.exp(-rdt * 6));
  const want = CINE.track && CINE.track.letter ? 1 : 0;
  CINE.letter = lerp(CINE.letter, want, 1 - Math.exp(-rdt * 7));
  // iris
  if (CINE.irisDir < 0) {
    CINE.iris = Math.max(0, CINE.iris - rdt * 3.2);
    if (CINE.iris <= 0) { if (CINE.irisMid) { const f = CINE.irisMid; CINE.irisMid = null; f(); } CINE.irisHold -= rdt; if (CINE.irisHold <= 0) CINE.irisDir = 1; }
  } else if (CINE.irisDir > 0) {
    CINE.iris = Math.min(1, CINE.iris + rdt * 2.4);
    if (CINE.iris >= 1) CINE.irisDir = 0;
  }
  if (dom.top) {
    const h = (CINE.letter * 11).toFixed(2) + 'vh';
    dom.top.style.height = h; dom.bot.style.height = h;
    const r = CINE.iris >= 1 ? 'hidden' : '';
    if (dom.iris) {
      dom.iris.className = r;
      if (!r) dom.iris.style.setProperty('--r', (smooth(CINE.iris) * 120).toFixed(2) + 'vmax');
    }
    if (dom.skip) dom.skip.classList.toggle('hidden', !(CINE.track && CINE.track.skippable));
  }
  // sprites
  for (const s of pool) {
    if (s.life <= 0) continue;
    s.life -= rdt;
    if (s.life <= 0) { s.spr.visible = false; s.follow = null; continue; }
    const k = 1 - s.life / s.max;
    s.off.addScaledVector(s.vel, rdt);
    if (s.follow) s.spr.position.copy(s.follow.position).add(s.off); else s.spr.position.copy(s.off);
    let sc = s.size * lerp(1, s.grow, k);
    if (s.pop) sc *= k < 0.18 ? smooth(k / 0.18) * 1.25 : k < 0.3 ? lerp(1.25, 1, (k - 0.18) / 0.12) : 1;
    s.spr.scale.setScalar(sc);
    s.spr.material.rotation += s.spin * rdt;
    if (s.fade) s.spr.material.opacity = s.pop ? clamp((1 - k) * 4, 0, 1) : 1 - k * k;
  }
  for (const d of decals) {
    if (d.life <= 0) continue;
    d.life -= rdt;
    if (d.life <= 0) { d.m.visible = false; continue; }
    const k = 1 - d.life / d.max;
    d.m.scale.setScalar(d.size * lerp(1, d.grow, smooth(k)));
    d.m.rotation.y += d.spin * rdt;
    d.m.position.y += d.rise * rdt;
    d.m.material.opacity = k < d.fadeIn ? k / d.fadeIn : clamp(1 - (k - 0.6) / 0.4, 0, 1);
  }
  for (let i = beams.length - 1; i >= 0; i--) {
    const b = beams[i];
    b.life -= rdt;
    const k = 1 - b.life / b.max;
    const w = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4);
    b.m.scale.x = b.m.scale.z = b.r * (0.3 + 0.7 * w);
    b.m.material.opacity = clamp(w, 0, 1);
    b.m.rotation.y += rdt * 1.5;
    if (b.life <= 0) { scene.remove(b.m); b.m.material.dispose(); beams.splice(i, 1); }
  }
  return rdt * CINE.timeScale;
}

// ---------- ready-made tracks ----------
// Orbit a point (capture moments, rare reveals).
export function orbitTrack(center, radius, height, startAng, sweep, dur, extra = {}) {
  return {
    dur, ...extra,
    pose(t, k, out) {
      const a = startAng + sweep * smooth(k);
      out.pos.set(center.x + Math.sin(a) * radius, center.y + height, center.z + Math.cos(a) * radius);
      out.look.copy(center);
    },
  };
}
// Fly along a path of points, looking along another path.
export function pathTrack(points, looks, dur, extra = {}) {
  const pc = new THREE.CatmullRomCurve3(points), lc = new THREE.CatmullRomCurve3(looks);
  return { dur, ...extra, pose(t, k, out) { const e = smooth(k); pc.getPoint(e, out.pos); lc.getPoint(e, out.look); } };
}
