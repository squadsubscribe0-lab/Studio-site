// World: loads the Blender models, builds materials, sky, light, water, signs and collision.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const TEX = 'tex/';
export const W = { scene: null, cols: [], floors: [], seats: [], pois: {}, rooms: [], power: true, hour: 9 };

const loader = new THREE.TextureLoader();
function tex(name, srgb = true) {
  const t = loader.load(TEX + name);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const M = {};
export const mats = M;
function std(o) { return new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85, metalness: 0, ...o }); }
function pbr(n, o = {}) { return std({ map: tex(n + '.jpg'), normalMap: tex(n + '_n.jpg', false), normalScale: new THREE.Vector2(.9, .9), ...o }); }
function makeMaterials() {
  const c = (hex, o) => std({ color: hex, ...o });
  Object.assign(M, {
    stone: pbr('stone', { roughness: .93 }), trim: pbr('trim', { roughness: .9 }), rubble: pbr('rubble', { roughness: .95 }),
    plaster: pbr('plaster'), plasteri: pbr('plaster', { color: 0xfbeecd, roughness: .95, normalScale: new THREE.Vector2(.25, .25) }), ceil: c(0xf4f1ea, { roughness: 1 }), cream: pbr('plaster', { color: 0xf2deb0 }), creamp: std({ color: 0xead2b2, normalMap: tex('plaster_n.jpg', false), roughness: .95 }),
    roof: pbr('roof', { roughness: .8 }), tile: pbr('tile', { roughness: .4, envMapIntensity: .45 }), tileg: pbr('plaster', { color: 0xcfcac0, roughness: .22 }),
    paver: pbr('paver', { roughness: .92 }), grass: pbr('grass', { roughness: 1 }), dirt: pbr('dirt', { roughness: 1 }), asphalt: pbr('asphalt', { roughness: .95 }),
    wood: pbr('wood', { roughness: .55 }), darkwood: pbr('wood', { color: 0x6a4433, roughness: .5 }), gwood: pbr('wood', { color: 0x2f7a4d, roughness: .5 }),
    city0: pbr('city0', { roughness: .9 }), city1: pbr('city1', { roughness: .85 }), city2: pbr('city2', { roughness: .95 }),
    books: std({ map: tex('books.jpg'), roughness: .8 }),
    citybase: c(0x8d8578, { roughness: 1 }), concrete: c(0xa39c90), hblc: c(0xd8cbb0), brick: c(0xa4573a), claytrim: c(0xa8492e), clay: c(0xb0502f), soil: c(0x4a3526), bark: c(0x6e5a45, { roughness: 1 }),
    iron: c(0x1d1f22, { roughness: .5, metalness: .7 }), steel: c(0xaab0b4, { roughness: .32, metalness: .85 }), brass: c(0xc79a3f, { roughness: .28, metalness: .9 }), copper: c(0x4f8f7c, { roughness: .6 }),
    red: c(0xb3271e, { roughness: .45 }), redd: c(0x8f1c16, { roughness: .45 }), redp: c(0xc23a26, { roughness: .4 }), redfab: c(0x8c1f28, { roughness: .95 }), velvet: c(0x174a35, { roughness: 1 }), redcarpet: c(0x7f1d26, { roughness: 1 }),
    maroon: c(0x7b2a2d), maroonp: c(0x7d3a33, { roughness: .6 }), white: c(0xf2efe8, { roughness: .6 }), paper: c(0xf0e4c4), blackp: c(0x1b1c1f, { roughness: .5 }), blueseat: c(0x25539a, { roughness: .5 }),
    gblue: c(0x2a5fb4, { roughness: .2, emissive: 0x10264a }), ggreen: c(0x2f9a63, { roughness: .2, emissive: 0x0c3320 }), gpale: c(0xcfe0ea, { roughness: .2, emissive: 0x2a3338 }),
    glass: std({ color: 0xbfd8dc, transparent: true, opacity: .22, roughness: .06, metalness: .1, depthWrite: false }), glassd: c(0x26323a, { roughness: .08, metalness: .55 }),
    screen: c(0x0d2038, { emissive: 0x3d8fd6, emissiveIntensity: .8 }), stagescreen: c(0x111111, { emissive: 0xffffff, emissiveIntensity: .75 }), greenscreen: c(0x1f9e45), tubelight: c(0xffffff, { emissive: 0xfff4dc, emissiveIntensity: 1.6 }), lampglass: c(0xfff1cf, { emissive: 0xffc774, emissiveIntensity: .1 }),
    tea: c(0x9a5c2e, { roughness: .2 }), hedge: c(0x355f27, { roughness: 1 }), fern: c(0x4f8f35), fern2: c(0x7fae45), fpink: c(0xd84a7e), fwhite: c(0xf4f0e6), fyel: c(0xedb72f),
    pink: std({ color: 0xe6b9a2, normalMap: tex('plaster_n.jpg', false), roughness: .95 }), yellowp: std({ color: 0xdcb46c, normalMap: tex('plaster_n.jpg', false), roughness: .9 }), beige: std({ color: 0xe2cfab, normalMap: tex('plaster_n.jpg', false), roughness: .9 }), offw: std({ color: 0xebe2cf, normalMap: tex('plaster_n.jpg', false), roughness: .9 }), curtain: c(0x1f9d78, { roughness: 1 }), blued: c(0x3f86b8, { roughness: .5 }), barkred: c(0x9c2f2a, { roughness: .9 }), tealroof: c(0x4f9a90, { roughness: .6 }), blueroof: c(0x8fa3b8, { roughness: .6 }),
    awning: c(0x5c9a83, { roughness: 1 }), umbg: c(0x1f7a55, { roughness: .9 }), watertank: c(0x2f5f9c), ricky: c(0xe8b21c, { roughness: .4 }), rickg: c(0x1f7d4c, { roughness: .4 }), busb: c(0x2358a5, { roughness: .4 }),
    carwhite: c(0xe9e9e6, { roughness: .25, metalness: .2 }), cargrey: c(0x6d747b, { roughness: .25, metalness: .5 }), carred: c(0x9e1f1f, { roughness: .25, metalness: .25 }), rubber: c(0x17181a), catfur: c(0xc98a4a, { roughness: 1 }), crowb: c(0x24252b, { roughness: .7 }),
    water: std({ color: 0x4aa3a8, roughness: .05, metalness: .3, transparent: true, opacity: .8 }),
  });
  for (const i of [0, 1]) M['leaf' + i] = std({ map: tex(`leaf${i}.png`), alphaTest: .42, roughness: .9, color: [0xc4c79a, 0xd6dcae][i] });
  // soft wind on foliage
  W.uTime = { value: 0 };
  for (const n of ['leaf0', 'leaf1']) M[n].onBeforeCompile = s => {
    s.uniforms.uT = W.uTime; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec3 ip=(instanceMatrix*vec4(position,1.)).xyz; float k=smoothstep(.8,6.,position.y);
      transformed.x+=k*.09*sin(uT*1.3+ip.x*.6+ip.z*.4); transformed.z+=k*.07*sin(uT*1.7+ip.z*.7); transformed.y+=k*.03*sin(uT*3.1+ip.x*2.);
    #endif`);
  };
  M.water.onBeforeCompile = s => { s.uniforms.uT = W.uTime; s.vertexShader = 'uniform float uT;varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); s.fragmentShader = 'uniform float uT;varying vec3 vP;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+.16*vec3(sin(vP.x*9.+uT*3.)+sin(vP.z*13.-uT*2.4),0.,cos(vP.z*11.+uT*2.7)));'); };
}

// models are GLB files stored as base64 in JSON, so every visitor's browser can fetch them
async function loadG(l, u, cb) {
  const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); const rd = r.body.getReader(), parts = []; let n = 0;
  for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; cb(u, n); }
  const s = atob(JSON.parse(await new Blob(parts).text()).glb), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return l.parseAsync(a.buffer, '');
}
export async function loadWorld(scene, onProgress) {
  W.scene = scene; makeMaterials();
  const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const got = {}; const p = (u, n) => { got[u] = n; onProgress(Object.values(got).reduce((a, b) => a + b, 0)); };
  const [campus, kit, people, lay] = await Promise.all([loadG(l, 'campus.model.json', p), loadG(l, 'kit.model.json', p), loadG(l, 'people.model.json', p), fetch('layout.json').then(r => r.json())]);
  Object.assign(W, { cols: lay.cols, floors: lay.floors, pois: lay.pois, people, trees: lay.inst });
  W.seats = lay.seats.map((s, i) => ({ id: i, x: s[0], y: s[1], z: s[2], r: s[3], t: s[4], by: null }));
  W.rooms = lay.rooms.map(r => ({ name: r[0], x: r[1], z: r[2], hx: r[3], hz: r[4], r: r[5], y: r[6], lights: r[7] }));
  const swap = m => M[m.name] || (M[m.name] = std({ color: 0xff00ff }));
  campus.scene.traverse(o => { if (o.isMesh) { o.material = swap(o.material); const n = o.material; o.castShadow = !['glass', 'water', 'citybase', 'asphalt', 'paver', 'grass', 'dirt', 'redcarpet'].includes(o.material.name) && n !== M.glass && n !== M.water; o.receiveShadow = true; const top = topName(o); if (top === 'city' || top === 'hbl') { o.castShadow = false; } if (n === M.grass || n === M.paver || n === M.dirt) o.castShadow = false; } });
  function topName(o) { while (o.parent && o.parent !== campus.scene) o = o.parent; return o.name; }
  scene.add(campus.scene); campus.scene.updateMatrixWorld(true); campus.scene.traverse(o => o.matrixAutoUpdate = false);
  W.kit = {}; kit.scene.updateMatrixWorld(true);
  const flat = m => { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(m.geometry.attributes)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a[['getX', 'getY', 'getZ', 'getW'][j]](i); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } g.setIndex(m.geometry.index); return g.applyMatrix4(m.matrixWorld); };
  for (const n of [...kit.scene.children]) { const parts = []; n.traverse(o => { if (o.isMesh) parts.push({ geo: flat(o), mat: swap(o.material) }); }); W.kit[n.name] = parts; }
  buildInstances(lay.inst); indexCols(); buildSigns(); buildLights();
  return W;
}
export function kitObject(name) { const g = new THREE.Group(); for (const p of W.kit[name]) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = true; m.receiveShadow = true; g.add(m); } return g; }

// ---------- instancing in 45 m cells so far cells and small props can be dropped ----------
const SMALL = { tabletchair: 24, chair: 24, pc: 24, audseat: 24, shelf: 28, rtable: 24, case: 24, plinth: 28, fan: 24, fanblades: 24, tube: 24, board: 24, camera: 24, softbox: 24, desk: 28, ctable: 70, pchair: 70, noticeboard: 60, pot_fern: 75, pot_bush: 75, pot_palm: 85, flowers: 55, hedge: 90, bin: 70, bench: 80, roundbench: 80, bike: 90, wicket: 90, ac: 110, louvre: 140, merlon: 190, gothic: 170, mwin: 260 };
const FAR = { tree_a: 1.5, tree_b: 1.7, tree_c: 1.3, palm: 0, up: .72, low_grille: .5, low_open: .4, bike: .5, bwall: .5, pot_fern: 0, pot_bush: 0, pot_palm: 0, car_w: .35, car_g: .35, car_r: .35, gothic: .3 };
// far version of a part: small pieces are dropped, foliage keeps every third leaf card and enlarges it
function lighten(geo, min, leaf) {
  const P = geo.attributes.position, I = geo.index.array, n = P.count, up = new Int32Array(n), key = new Map(); for (let i = 0; i < n; i++) { const k = leaf ? i : Math.round(P.getX(i) * 900) + ',' + Math.round(P.getY(i) * 900) + ',' + Math.round(P.getZ(i) * 900); if (key.has(k)) up[i] = key.get(k); else { key.set(k, i); up[i] = i; } }
  const root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < I.length; i += 3) { const a = root(I[i]), b = root(I[i + 1]), c = root(I[i + 2]); up[b] = a; up[root(c)] = root(a); }
  const box = new Map(); for (let i = 0; i < n; i++) { const r = root(i); let b = box.get(r); if (!b) box.set(r, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9, box.size]); const v = [P.getX(i), P.getY(i), P.getZ(i)]; for (let j = 0; j < 3; j++) { b[j] = Math.min(b[j], v[j]); b[j + 3] = Math.max(b[j + 3], v[j]); } }
  const keep = b => leaf ? b[6] % 3 === 0 : Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) >= min, out = []; for (let i = 0; i < I.length; i += 3) if (keep(box.get(root(I[i])))) out.push(I[i], I[i + 1], I[i + 2]);
  const g = geo.clone(); g.setIndex(out); if (leaf) { const q = g.attributes.position; for (let i = 0; i < n; i++) { const b = box.get(root(i)); if (keep(b)) q.setXYZ(i, ...[0, 1, 2].map(j => { const c = (b[j] + b[j + 3]) / 2; return c + ([P.getX(i), P.getY(i), P.getZ(i)][j] - c) * 1.62; })); } } return g;
}
const chunks = []; const dummy = new THREE.Object3D(); W.fans = [];
function buildInstances(inst) {
  for (const [k, list] of Object.entries(inst)) {
    if (!W.kit[k]) { console.warn('no kit', k); continue; }
    const cells = {}; for (const a of list) (cells[Math.floor(a[0] / 45) + ',' + Math.floor(a[2] / 45) + (a[1] > 4 && SMALL[k] ? 'u' : '')] ||= []).push(a);
    for (const c of Object.values(cells)) {
      let cx = 0, cz = 0; for (const a of c) { cx += a[0] / c.length; cz += a[2] / c.length; }
      const make = far => { const g = new THREE.Group(); for (const p of W.kit[k]) {
        const geo = far ? p.far ??= lighten(p.geo, FAR[k], /^leaf/.test(Object.keys(M).find(m => M[m] === p.mat))) : p.geo; if (!geo.index.count) continue;
        const im = new THREE.InstancedMesh(geo, p.mat, c.length);
        c.forEach((a, i) => { dummy.position.set(a[0], a[1], a[2]); dummy.rotation.set(0, a[3], 0); dummy.scale.set(a[4], a[5], a[6]); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
        im.castShadow = !['fan', 'tube', 'flowers', 'mwin', 'louvre', 'pc'].includes(k) && p.mat !== M.glass; im.receiveShadow = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false; g.add(im);
        if (k === 'fanblades') W.fans.push({ im, c });
      }
      g.matrixAutoUpdate = false; W.scene.add(g); return g; }; chunks.push({ g: make(false), f: k in FAR ? make(true) : null, cx, cz, r: SMALL[k] || 1e9 });
    }
  }
}
export function cullChunks(p, scale) { for (const c of chunks) { const d = Math.hypot(c.cx - p.x, c.cz - p.z); const on = d < (c.r + 24) * scale, near = !c.f || d < 22 + 20 * scale; c.g.visible = on && near; if (c.f) c.f.visible = on && !near; } for (const s of signs) { const q = s.userData.w ||= s.getWorldPosition(new THREE.Vector3()); s.visible = Math.hypot(q.x - p.x, q.z - p.z) < s.userData.r * scale; } }

// ---------- collision ----------
const HS = 6, hash = new Map();
function indexCols() {
  W.cols.forEach(c => { c.c = Math.cos(c[4]); c.s = Math.sin(c[4]); const ex = Math.abs(c[2] * c.c) + Math.abs(c[3] * c.s) + .6, ez = Math.abs(c[2] * c.s) + Math.abs(c[3] * c.c) + .6; for (let i = Math.floor((c[0] - ex) / HS); i <= Math.floor((c[0] + ex) / HS); i++) for (let j = Math.floor((c[1] - ez) / HS); j <= Math.floor((c[1] + ez) / HS); j++) { const k = i * 4096 + j; (hash.get(k) || hash.set(k, []).get(k)).push(c); } });
  W.floors.forEach(f => { f.c = Math.cos(f[4]); f.s = Math.sin(f[4]); });
}
const near = (x, z) => hash.get(Math.floor(x / HS) * 4096 + Math.floor(z / HS)) || [];
export function floorAt(x, z, y = 0, step = .62) {
  let best = 0; for (const f of W.floors) { const dx = x - f[0], dz = z - f[1]; const lx = dx * f.c - dz * f.s, lz = dx * f.s + dz * f.c; if (Math.abs(lx) <= f[2] && Math.abs(lz) <= f[3]) { const h = f[6] === f[5] ? f[5] : f[5] + (f[6] - f[5]) * (lx + f[2]) / (2 * f[2]); if (h <= y + step && h > best) best = h; } } return best;
}
export function ceilAt(x, z, y) { let c = 99; for (const f of W.floors) { if (f[5] < y + 2 || f[6] !== f[5]) continue; const dx = x - f[0], dz = z - f[1]; if (Math.abs(dx * f.c - dz * f.s) <= f[2] && Math.abs(dx * f.s + dz * f.c) <= f[3]) c = Math.min(c, f[5] - .3); } return c; }
export function resolve(p, r, y, h = 1.6) {
  for (let it = 0; it < 3; it++) { let hit = false; for (const c of near(p.x, p.z)) { if (c[5] > y + h || c[6] < y + .45) continue; const dx = p.x - c[0], dz = p.z - c[1]; const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c; const qx = Math.max(-c[2], Math.min(c[2], lx)), qz = Math.max(-c[3], Math.min(c[3], lz)); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez); if (d >= r) continue; hit = true; if (d < 1e-5) { const px = c[2] - Math.abs(lx), pz = c[3] - Math.abs(lz); if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; d = -px; } else { ex = 0; ez = Math.sign(lz) || 1; d = -pz; } } else { ex /= d; ez /= d; } const k = r - d; const mx = ex * k, mz = ez * k; p.x += mx * c.c + mz * c.s; p.z += -mx * c.s + mz * c.c; } if (!hit) break; }
  p.x = Math.max(-37.6, Math.min(221, p.x)); p.z = Math.max(-35.8, Math.min(141, p.z));
}
export function solidAt(x, y, z, pad = .12) { for (const c of near(x, z)) { if (y < c[5] || y > c[6]) continue; const dx = x - c[0], dz = z - c[1]; if (Math.abs(dx * c.c - dz * c.s) < c[2] + pad && Math.abs(dx * c.s + dz * c.c) < c[3] + pad) return true; } return false; }

// ---------- signs ----------
const signs = []; let signGeo, faceGeo;
export function sign(lines, x, y, z, ry, w, h, o = {}) {
  const c = document.createElement('canvas'); const s = Math.min(256, 1400 / w); c.width = w * s; c.height = h * s; const g = c.getContext('2d'); g.fillStyle = o.bg || '#173f7c'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = o.line || o.fg || '#fff'; g.lineWidth = s * .015; const q = s * .04; if (!o.plain) g.strokeRect(q, q, c.width - 2 * q, c.height - 2 * q);
  g.fillStyle = o.fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = [].concat(lines); const total = L.reduce((a, t) => a + (t.s || 1), 0); let yy = (c.height - c.height * .8) / 2;
  for (const t of L) { const hh = c.height * .8 * (t.s || 1) / total; let fs = hh * .78; g.font = `${t.w || 700} ${fs}px ${t.f || 'Marcellus, Georgia, serif'}`; const mw = g.measureText(t.t).width; if (mw > c.width * .9) { fs *= c.width * .9 / mw; g.font = `${t.w || 700} ${fs}px ${t.f || 'Marcellus, Georgia, serif'}`; } if (t.c) g.fillStyle = t.c; g.fillText(t.t, c.width / 2, yy + hh / 2); g.fillStyle = o.fg || '#fff'; yy += hh; }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const m = new THREE.Mesh(signGeo ||= new THREE.BoxGeometry(1, 1, .06), M.steel); m.scale.set(w, h, 1); const f = new THREE.Mesh(faceGeo ||= new THREE.PlaneGeometry(1, 1).translate(0, 0, .0315), new THREE.MeshStandardMaterial({ map: tx, roughness: .5, emissive: o.glow ? 0xffffff : 0, emissiveMap: o.glow ? tx : null, emissiveIntensity: o.glow || 0 })); f.receiveShadow = true; m.add(f); m.userData.r = Math.min(260, 34 + 24 * w * Math.sqrt(h)); signs.push(m); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; W.scene.add(m); return m;
}
function buildSigns() {
  const P = Math.PI, A = 16 * P / 180, TR = P - A, ivory = { bg: '#e9d9ae', fg: '#5a1f22' }, green = { bg: '#123f31', fg: '#f6e7bd' }, tan = { bg: '#d8bd86', fg: '#4a3423', plain: 1 };
  const room = (t, x, z, r, y = 3.98) => sign({ t }, x, y, z, r, Math.max(1.5, t.length * .115), .34, { bg: '#5a1f22', fg: '#f7e9c8' });
  const fr = (cx, cz, r) => (lines, x, y, z, ry, W_, H_, o) => sign(lines, cx + x * Math.cos(r) + z * Math.sin(r), y, cz - x * Math.sin(r) + z * Math.cos(r), r + ry, W_, H_, o);
  // Gate No. 3, the entrance everyone uses
  const g3 = fr(134.3, 78.8 + .2867 * 134.3, -A);
  g3([{ t: 'Sindh Madressatul Islam' }, { t: 'University  Gate No. 3', s: .9 }], 0, 7.75, .72, 0, 7.6, 1.15, { bg: '#e8bf6e', fg: '#1c1713', plain: 1 }); g3([{ t: 'Welcome to SMIU' }, { t: 'Enter to learn, go forth to serve', s: .6, w: 400 }], 0, 7.75, -.72, P, 7.2, 1.2, green);
  sign([{ t: 'Gate No. 1' }, { t: 'Closed. Please use Gate No. 3', s: .6, w: 400 }], -38.6, 3.4, 30, P / 2, 3.6, .8, { bg: '#f1ede2', fg: '#1d3a2c' });
  // Main Building
  sign([{ t: 'SMI University', s: 1.2 }], -28.1 - 3.1, 8.2, -1.7, -P / 2, 4.6, .8, ivory); sign([{ t: 'Main Building', s: 1.2 }, { t: '1887 to 1890', s: .7, w: 400 }], 0, 5.0, 29.98, 0, 3.4, .62, ivory);
  sign([{ t: 'SMIU', s: 1.4, c: '#ffffff' }, { t: 'Main Campus', s: .7, w: 400 }], -30.33, .55, 26.6, -P / 2, 3.2, .75, { bg: '#17181a', fg: '#d8d8d8', plain: 1 });
  room('Sir Shahnawaz Bhutto Auditorium', -2.48, 17, P / 2, 4.2); room('Jinnah Museum', 2.48, 17, -P / 2, 4.2);
  room('Software Engineering', -10.28, -10, P / 2); room('Student Facilitation', -10.28, 4.5, P / 2); room('Computer Lab', 10.28, -7, -P / 2); room('Smart Classroom', 10.28, 1.5, -P / 2); room('Lecture Hall 1', -6, -16.78, 0); room('TV and Media Studio', 6, -16.78, 0);
  sign([{ t: 'Sindh Madressatul Islam University', s: .7, w: 400 }, { t: 'Khan Bahadur Hassanally Effendi Library' }], 2.4, 5.7, 48.0, P, 4.6, .8);
  // Talpur House and the admission office
  const tp = fr(72, 87.9, TR); tp([{ t: 'TALPUR HOUSE' }], 0, 5.75, 1.12, 0, 3.4, .55, tan); tp({ t: 'Business Administration' }, 6.6, 4.05, -2.78, 0, 2.9, .34, { bg: '#5a1f22', fg: '#f7e9c8' }); tp([{ t: 'Department of Business Administration' }, { t: 'Second Floor', s: .7, w: 400 }], -2.9, 2.4, -2.72, 0, 1.6, .5, { bg: '#d9d9d6', fg: '#222' });
  tp([{ t: 'Admission Office' }], -53.4, 3.15, -.05, 0, 3.2, .5, green);
  fr(29, 72.6, TR)([{ t: 'Medical Centre' }], 2, 3.4, .1, 0, 3, .5, { bg: '#f7f7f4', fg: '#a3231d' });
  fr(27.2, 66.3, TR)([{ t: 'Reduce' }, { t: 'Reuse' }, { t: 'Recycle' }], 0, 1.4, .56, 0, 1.9, 1.7, { bg: '#1f7a5c', fg: '#fff', plain: 1 });
  sign({ t: 'SMIU Coffee Shop' }, .8, 3.5, 51.3, P, 4, .5, { bg: '#1b1c1f', fg: '#f3d9a4' }); sign([{ t: 'Chai 60   Coffee 180   Brownie 120', w: 400 }], 4.7, 2.5, 57.5, -P / 2, 4.2, .5, { bg: '#1a1a1a', fg: '#f7d774', plain: 1 });
  // the east side
  sign([{ t: 'I.T. TOWER' }], 188, 10.2, 90.62, 0, 5.4, .8, tan); room('AI and Data Science', 193.78, 84.6, -P / 2, 3.5); room('Software Project Lab', 204.78, 73.6, -P / 2, 3.5);
  sign([{ t: 'SMIU MODEL SCHOOL' }], 198.7, 6.75, 95.9 + .02, P, 5, .55, tan);
  sign([{ t: 'Prof. Hashmatullah Lodi' }, { t: 'Youth Development Center' }], 172.6, 3.55, 99.33, P, 6.2, .95, { bg: '#efe3c6', fg: '#a07a1c', plain: 1 });
  sign([{ t: 'Cafeteria' }], 158, 3.45, 90.12, 0, 3.4, .5, { bg: '#1c3f7c', fg: '#fff' }); for (const [x, t] of [[151, 'Chai 60   Samosa 50'], [159, 'Biryani 250   Juice 90']]) sign([{ t, w: 400 }], x, 3.03, 78.4, 0, 4.2, .5, { bg: '#1a1a1a', fg: '#f7d774', plain: 1 });
  sign([{ t: 'G' }, { t: 'R' }, { t: 'C' }], 138.6, 5.6, 90.06, 0, 1.1, 3.4, { bg: '#f2efe8', fg: '#1f7a3f', plain: 1 });
  fr(158.4, 104, -A)([{ t: 'Department of English' }], 0, 4.62, -9.12, P, 3.6, .5, ivory);
  // science college, neighbours across the ground
  sign([{ t: 'S.M. Science College' }, { t: 'Old hostel side', s: .65, w: 400 }], 100, 7.4, -35.7, 0, 6, 1, ivory); sign([{ t: 'S.M. Science College' }], 145.9, 7.4, 4, -P / 2, 6, .8, ivory);
  sign([{ t: 'Thomas Henry Vines Lawn' }, { t: 'SMIU', s: .7, w: 400 }], -4.2, 1.2, 36.4, P * .75, 2.2, .6, { bg: '#0e4536', fg: '#f6dc9c' });
  sign([{ t: 'Welcome, new batch' }, { t: 'Orientation Week', s: .7, w: 400 }], -21.52, 3.15, 17.3, P / 2, 7.9, 2.8, { bg: '#102a43', fg: '#ffe7a8', glow: .7 });
  const bd = (a, b, c, x, y, z, r) => sign([{ t: a, c }, { t: b, w: 400, s: .72, c: '#333' }], x, y, z, r, 3, 1.2, { bg: '#f7f7f4', plain: 1 });
  bd('Software Engineering', 'SDLC: plan, design, build, test, deploy', '#1b4fa0', -16.2, 1.95, -16.72, 0); bd('Today: Recursion', 'f(n) = f(n-1) + f(n-2)', '#a0261b', -2.27, 1.95, -21.8, -P / 2); bd('Machine Learning', 'train, validate, test', '#1d6b45', 194.32, 1.95, 77.4, P / 2);
  tp([{ t: 'Marketing', c: '#a0261b' }, { t: 'product, price, place, promotion', w: 400, s: .72, c: '#333' }], 4.78, 1.95, -6.9, P / 2, 3, 1.2, { bg: '#f7f7f4', plain: 1 });
}

// ---------- sky, sun, lamps ----------
const pool = [], lampPool = []; let sun, hemi, sky, envRT, pm, lastEnv = -9;
export const L = {};
function buildLights() {
  sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; const s = sun.shadow; s.mapSize.set(2048, 2048); s.camera.near = 10; s.camera.far = 260; const R = 46; Object.assign(s.camera, { left: -R, right: R, top: R, bottom: -R }); s.bias = -.0004; s.normalBias = .05; W.scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight(0xbfd9ff, 0xa08a66, .8); W.scene.add(hemi);
  sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sd: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() }, night: { value: 0 }, t: W.uTime, cl: { value: .45 } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sd,sc;uniform float night,t,cl;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
    void main(){vec3 q=normalize(d);float y=max(q.y,0.);vec3 c=mix(hor,top,pow(y,.48));float m=max(dot(q,sd),0.);c+=sc*(pow(m,900.)*9.+pow(m,30.)*.35+pow(m,5.)*.12);
    if(q.y>.015){vec2 p=q.xz/(q.y+.12)*1.5+t*.004;float f=smoothstep(1.-cl*1.05,1.12-cl*.62,fb(p)+.14*fb(p*3.));float sh=fb(p+sd.xz*.12);vec3 cc=mix(hor*1.05+sc*.12,vec3(1.)*(1.-night*.93)+sc*.1,clamp(1.25-sh*.9,0.,1.));c=mix(c,cc,f*.85*smoothstep(.015,.16,q.y));}
    vec2 g=floor(q.xz/(q.y+.4)*190.);c+=night*step(.9965,h(g))*vec3(.8)*smoothstep(.05,.3,q.y);gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` }));
  sky.frustumCulled = false; sky.renderOrder = -5; W.scene.add(sky);
  for (let i = 0; i < 4; i++) { const p = new THREE.PointLight(0xffe9c9, 0, 17, 1.35); W.scene.add(p); pool.push(p); }
  for (let i = 0; i < 4; i++) { const p = new THREE.PointLight(0xffb35c, 0, 17, 1.5); W.scene.add(p); lampPool.push(p); }
  W.lamps = []; W.scene.fog = new THREE.Fog(0xcfd8dc, 90, 520); L.sun = sun; L.sky = sky; L.hemi = hemi;
}
const C = (h) => new THREE.Color(h), KEY = [ // hour, top, horizon, sun colour, sun intensity, ambient
  [0, '#050914', '#1a2136', '#223', .0, .20], [5.2, '#0b1430', '#3a3550', '#335', .0, .24], [6.3, '#3f6da8', '#f3b07a', '#ff9a55', 1.2, .42], [7.6, '#3d86d0', '#d6e2e6', '#ffd9a0', 2.7, .62], [12.5, '#2f7ed0', '#c9e0ea', '#fff2d8', 3.7, .78], [16, '#3b86cf', '#dfe0d4', '#ffe0a8', 3.1, .68], [17.7, '#46699f', '#f0a566', '#ff8f45', 1.7, .46], [18.7, '#1c2650', '#a55f5c', '#8a4a5a', .15, .30], [19.7, '#080e20', '#29304a', '#223', .0, .22], [24, '#050914', '#1a2136', '#223', .0, .20]].map(k => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], k[5]]);
const a = C(0), b = C(0), c2 = C(0);
export function updateSky(renderer, hour, focus, dt, rain, quality) {
  W.uTime.value += dt; W.hour = hour; let i = 0; while (KEY[i + 1][0] < hour) i++; const k = KEY[i], n = KEY[i + 1], f = (hour - k[0]) / (n[0] - k[0]); a.copy(k[1]).lerp(n[1], f); b.copy(k[2]).lerp(n[2], f); c2.copy(k[3]).lerp(n[3], f); let I = k[4] + (n[4] - k[4]) * f, A = k[5] + (n[5] - k[5]) * f; const night = Math.max(0, Math.min(1, (.42 - A) / .2));
  if (rain) { a.lerp(C('#5e6b78').multiplyScalar(A * 1.3), rain * .8); b.lerp(C('#98a3a8').multiplyScalar(A * 1.3), rain * .8); I *= 1 - rain * .82; }
  const th = (hour - 6) / 12.4 * Math.PI, sd = new THREE.Vector3(Math.cos(th) * .86, Math.max(.09, Math.sin(th)), .46).normalize(); const u = sky.material.uniforms; u.top.value.copy(a); u.hor.value.copy(b); u.sd.value.copy(sd); u.sc.value.copy(c2).multiplyScalar(hour > 5.6 && hour < 18.9 ? 1 - rain : 0); u.night.value = night; u.cl.value = .5 + rain * .5;
  sky.position.set(focus.x, 0, focus.z); sun.color.copy(c2).lerp(C('#fff'), .45); sun.intensity = I; const st = 92 / 2048; const fx = Math.round(focus.x / st / 8) * st * 8, fz = Math.round(focus.z / st / 8) * st * 8; sun.target.position.set(fx, 0, fz); sun.position.set(fx + sd.x * 120, sd.y * 120, fz + sd.z * 120); sun.target.updateMatrixWorld();
  hemi.color.copy(a).lerp(b, .55); hemi.groundColor.set('#c3b499').multiplyScalar(.8); W.indoor = W.rooms.some(r => Math.abs(focus.x - r.x) < r.hx + .5 && Math.abs(focus.z - r.z) < r.hz + .5 && Math.abs(focus.y - r.y) < 3.5) ? 1 : 0; W.inK = (W.inK || 0) + (W.indoor - (W.inK || 0)) * Math.min(1, dt * 2.5); hemi.intensity = A * (.95 - .42 * W.inK); W.scene.environmentIntensity = 1; W.scene.fog.color.copy(b).lerp(a, .15); W.scene.fog.near = rain ? 40 : 95; W.scene.fog.far = rain ? 300 : 560;
  if (Math.abs(hour - lastEnv) > .35) { lastEnv = hour; pm ||= new THREE.PMREMGenerator(renderer); const s2 = new THREE.Scene(); const cp = sky.clone(); cp.position.set(0, 0, 0); s2.add(cp); const gr = new THREE.Mesh(new THREE.CircleGeometry(800, 16).rotateX(-Math.PI / 2).translate(0, -20, 0), new THREE.MeshBasicMaterial({ color: C('#9a8460').multiplyScalar(A * 1.1) })); s2.add(gr); const rt = pm.fromScene(s2, .02, 1, 1000); W.scene.environment = rt.texture; envRT?.dispose(); envRT = rt; }
  const on = W.power ? 1 : 0; M.tubelight.emissiveIntensity = 1.7 * on; M.screen.emissiveIntensity = .8 * on; M.lampglass.emissiveIntensity = (night > .25 ? 2.4 : .08) * (on || .05); M.city0.emissive.set('#000');
  // move a few real lights to the nearest fittings
  const cand = []; if (on) for (const r of W.rooms) { if (Math.abs(r.x - focus.x) > 34 || Math.abs(r.z - focus.z) > 34 || focus.y > r.y + 4) continue; for (const l of r.lights) cand.push([Math.hypot(l[0] - focus.x, l[2] - focus.z), l]); } cand.sort((p, q) => p[0] - q[0]); pool.forEach((p, i) => { const q = cand[i]; if (q && q[0] < 22) { p.position.set(...q[1]); p.intensity = 42; } else p.intensity = 0; });
  if (night > .2 && on) { const ls = W.lampPos ||= collectLamps(); const s = ls.map(l => [Math.hypot(l[0] - focus.x, l[2] - focus.z), l]).sort((p, q) => p[0] - q[0]); lampPool.forEach((p, i) => { p.position.set(s[i][1][0], 3.5, s[i][1][2]); p.intensity = 34 * night; }); } else lampPool.forEach(p => p.intensity = 0);
  if (on) for (const f of W.fans) { if (Math.hypot(f.c[0][0] - focus.x, f.c[0][2] - focus.z) > 40) continue; f.c.forEach((q, i) => { dummy.position.set(q[0], q[1], q[2]); dummy.rotation.set(0, W.uTime.value * 9 + i, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); f.im.setMatrixAt(i, dummy.matrix); }); f.im.instanceMatrix.needsUpdate = true; }
}
function collectLamps() { const r = []; W.scene.traverse(o => { if (o.isInstancedMesh && o.material === M.lampglass) { const m = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const e = m.elements; if (e[13] < 3) r.push([e[12], e[13], e[14]]); } } }); return r.length ? r : [[0, 0, 0]]; }
