import * as THREE from '../vendor/three.module.min.js';
import { STORM, ZONES, ZONE_LEN } from './config.js';
import { inShelter } from './world.js';
import { bus, S } from './state.js';
import { spawnGlitchling } from './critters.js';
import * as FX from './fx.js';

// The Glitch Storm: a wall of static that sweeps the wilds from north to south.
// Players caught in the open lose the pals they are carrying.
export const ST = { phase: 'calm', t: STORM.firstDelay, z: 0, active: false, wasOut: false, caughtThisPass: false, reach: 0, playerZ: 0 };
// The sweep starts just past the furthest biome anyone is in (or has unlocked), so it never
// takes minutes to arrive, however big the map gets.
export function stormStartZ() {
  const far = Math.max(S.zones - 1, ST.reach | 0, Math.floor(Math.max(0, ST.playerZ) / ZONE_LEN));
  return Math.min(ZONES.length * ZONE_LEN, (far + 1) * ZONE_LEN) + 20;
}
ST.z = 120;
let wall, mat;

export function initStorm(scene) {
  mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float t; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec2 cell = floor(vec2(vUv.x * 60.0, vUv.y * 30.0 - t * 4.0));
        float n = h(cell + floor(t * 8.0));
        float band = step(0.5, fract(vUv.y * 12.0 + t * 1.5));
        vec3 a = vec3(0.55, 0.2, 1.0), b = vec3(0.1, 0.95, 1.0), c = vec3(1.0, 0.25, 0.75);
        vec3 col = mix(a, mix(b, c, step(0.7, n)), step(0.55, n));
        float edge = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
        float alpha = (0.45 + 0.35 * n + 0.1 * band) * edge;
        gl_FragColor = vec4(col * (0.8 + 0.4 * n), alpha);
      }`,
  });
  wall = new THREE.Group();
  const front = new THREE.Mesh(new THREE.PlaneGeometry(130, 70, 1, 1), mat);
  front.position.y = 30;
  const back = front.clone(); back.position.z = 6;
  const back2 = front.clone(); back2.position.z = 14;
  wall.add(front, back, back2);
  wall.visible = false;
  scene.add(wall);
}

export function resetStorm() { ST.phase = 'calm'; ST.t = STORM.interval; ST.z = stormStartZ(); wall.visible = false; }

export function updateStorm(dt, t, player, baseSafe) {
  mat.uniforms.t.value = t;
  ST.playerZ = player.z;
  if (ST.phase === 'calm') {
    ST.t -= dt;
    if (ST.t <= STORM.warn && !ST.warned) { ST.warned = true; bus.emit('stormWarn'); }
    if (ST.t <= 0) {
      ST.phase = 'sweep'; ST.z = stormStartZ(); ST.wasOut = false; ST.caughtThisPass = false; ST.warned = false;
      wall.visible = true; bus.emit('stormStart');
    }
  } else {
    ST.z -= STORM.speed * dt;
    wall.position.set(0, 0, ST.z);
    if (Math.random() < 0.8) FX.emit(new THREE.Vector3((Math.random() - 0.5) * 100, Math.random() * 25 + 2, ST.z), Math.random() < 0.5 ? 0xb46bff : 0x3ff3ff, { speed: 4, size: 0.6, gravity: 0, life: 1 });
    if (player.z > 2) ST.wasOut = true;
    // the wall passes through the player
    if (!ST.caughtThisPass && Math.abs(player.z - ST.z) < 2.5 && player.z > 0 && !inShelter(player)) {
      ST.caughtThisPass = true;
      bus.emit('caught');
    }
    if (ST.z < STORM.endZ - 10) {
      ST.phase = 'calm'; ST.t = STORM.interval; wall.visible = false;
      if (ST.wasOut && !ST.caughtThisPass) { S.stats.stormsSurvived++; bus.emit('stormSurvived'); }
      bus.emit('stormEnd');
      if (Math.random() < 0.35) spawnGlitchling();
    }
  }
}

// Seconds until the storm reaches a given z (for the HUD).
export function stormEtaAt(z) {
  if (ST.phase === 'calm') return ST.t + Math.max(0, stormStartZ() - z) / STORM.speed;
  return Math.max(0, (ST.z - z) / STORM.speed);
}
