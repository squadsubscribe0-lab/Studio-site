import * as THREE from '../vendor/three.module.min.js';
import { BoxBuilder, shadeHex, mixHex } from './blocks.js';
import { MAT, makeCritterModel } from './models.js';
import { addCollider } from './world.js';
import { camFade } from './camfade.js';
import { signTexture, updateSign } from './textures.js';
import { S, bus, palById, palIncome, incomeMult, penCount, mutOf } from './state.js';
import { SPECIES_BY_ID, RARITIES, RARITY_INDEX, GAME_TITLE, FARM_TIERS, FARM_SLOTS } from './config.js';
import { poseRig } from './player.js';
import { fmt, clamp } from './util.js';
import * as FX from './fx.js';

// Home island. North: the plaza (Collect pad, Shop, Rebirth shrine, Warp).
// Middle: your Ranch, a fenced farm with 10 big pens along a centre lane.
// South: the spawn pad, then four rival ranches run by the AI tamers.
export const PEN_W = 11, PEN_D = 8.6;
export const PEN_POS = [];
for (let r = 0; r < 5; r++) for (const s of [-1, 1]) PEN_POS.push({ x: s * 13, z: -22 - r * 9.4, side: s });
export const PAD = { x: 0, z: -7 };
export const KIOSK = { x: -16, z: -5 };
export const SHRINE = { x: 16, z: -5 };
export const FARM_BOARD = { x: 7.5, z: -13.5 };
export const SPAWN_PAD = { x: 0, z: -72 };
export const FARM = { x0: -21, x1: 21, z0: -66, z1: -16 };
export const RIVAL_FARMS = [{ x: -28, z: -92 }, { x: 28, z: -92 }, { x: -28, z: -124 }, { x: 28, z: -124 }];
const Y = 4;

const pens = [];
let scene, padTex, padSign, padMesh, farmGroup = null, farmTierBuilt = -1, farmSignTex = null, boardTex = null;
const rivalFarms = [];

// ---------- the player's ranch (rebuilt whenever its tier changes) ----------
function tierCols(t) { return FARM_TIERS[clamp(t | 0, 0, FARM_TIERS.length - 1)]; }

function buildPen(b, g, x, z, w, d, open, T, alt) {
  const floor = alt ? shadeHex(T.floor, 0.94) : T.floor;
  b.box(x, Y + 0.12, z, w, 0.24, d, shadeHex(floor, 0.85), { top: floor });
  // straw / sparkle tiles by tier
  for (const [ox, oz] of [[-0.28, 0.22], [0.2, -0.3], [0.32, 0.3]]) b.box(x + ox * w, Y + 0.26, z + oz * d, 1.2, 0.04, 1.2, mixHex(floor, T.trim, 0.35), { flat: true, ao: 0 });
  const rail = (cx, cz, lx, lz) => { b.box(cx, Y + 0.9, cz, lx, 0.3, lz, T.fence); b.box(cx, Y + 0.45, cz, lx, 0.3, lz, T.fence); };
  const hx = w / 2, hz = d / 2;
  // back + two side walls; the open side faces the lane
  const ox = open || 1; // +1: opening on +x, -1: opening on -x (0: a closed pen)
  rail(x - ox * hx, z, 0.3, d);
  rail(x, z - hz, w, 0.3);
  rail(x, z + hz, w, 0.3);
  if (!open) rail(x + hx, z, 0.3, d);
  else { rail(x + ox * hx, z - hz * 0.62, 0.3, d * 0.38); rail(x + ox * hx, z + hz * 0.62, 0.3, d * 0.38); }
  const posts = [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]];
  if (open) posts.push([ox * hx, -hz * 0.25], [ox * hx, hz * 0.25]);
  for (const [px, pz] of posts) {
    b.box(x + px, Y + 0.7, z + pz, 0.55, 1.4, 0.55, T.post, { top: T.trim });
    if (T.glow) g.box(x + px, Y + 1.5, z + pz, 0.36, 0.2, 0.36, T.glow, { flat: true, ao: 0 });
  }
  // trough and a tier ornament
  b.box(x - ox * (hx - 1.6), Y + 0.45, z - hz + 1.4, 1.2, 0.6, 2.4, shadeHex(T.post, 1.15), { top: 0x5fbf4a });
  if (T.glow) g.box(x - ox * (hx - 0.4), Y + 0.35, z, 0.12, 0.3, d * 0.8, T.glow, { flat: true, ao: 0 });
}

function buildBarn(b, g, x, z, T, tier) {
  const wall = [0xc8402e, 0x9a9aa8, 0xf0c040, 0x8ae0ff, 0xfaf4ff, 0x3a2a7a][tier] || 0xc8402e;
  const roof = [0x6a3a2a, 0x5a5a68, 0xd99a1a, 0x4fb8ff, 0xffd24a, 0xff9af0][tier] || 0x6a3a2a;
  b.box(x, Y + 4, z, 12, 8, 10, wall, { top: wall });
  for (let i = 0; i < 4; i++) b.box(x, Y + 8.4 + i * 1.1, z, 12.6 - i * 3, 1.1, 10.6, roof, { top: shadeHex(roof, 1.15) });
  b.box(x + 6.05, Y + 2.8, z, 0.2, 5.4, 4.6, 0xffffff);
  b.box(x + 6.1, Y + 2.8, z, 0.2, 4.8, 4.0, shadeHex(wall, 0.7), { flat: true });
  for (const s of [-1, 1]) b.box(x + 6.15, Y + 2.8, z, 0.15, 6.6, 0.3, 0xffffff, { rx: s * 0.62, flat: true });
  b.box(x + 6.05, Y + 6.6, z, 0.2, 1.6, 1.6, 0xffffff);
  if (T.glow) { g.box(x + 6.2, Y + 6.6, z, 0.1, 1.2, 1.2, T.glow, { flat: true, ao: 0 }); g.box(x, Y + 13, z, 1, 1, 1, T.glow, { flat: true, ao: 0, ry: 0.78 }); }
  // hay bales
  for (const [dx, dz, y] of [[8.4, 3.4, 0], [8.4, 1.6, 0], [8.4, 2.5, 1.2]]) b.box(x + dx, Y + 0.6 + y, z + dz, 1.6, 1.2, 1.6, 0xe8c860, { top: 0xf4d870 });
}
function buildSilo(b, g, x, z, T, tier) {
  const c = [0xd8d8e0, 0xb8b8c4, 0xffd24a, 0xbff4ff, 0xffffff, 0x5a3aa8][tier] || 0xd8d8e0;
  b.box(x, Y + 6, z, 6, 12, 6, c, { round: 1.2 });
  b.box(x, Y + 12.6, z, 6.4, 1.6, 6.4, shadeHex(c, 0.8), { round: 1.4 });
  for (let y = 2; y < 12; y += 2.4) b.box(x, Y + y, z, 6.15, 0.25, 6.15, shadeHex(c, 0.75), { round: 1.2 });
  if (T.glow) g.box(x, Y + 13.8, z, 1.4, 1.4, 1.4, T.glow, { flat: true, ao: 0 });
}

function buildFarm() {
  if (farmGroup) { scene.remove(farmGroup); farmGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  farmGroup = new THREE.Group();
  const tier = S.farmTier | 0;
  const T = tierCols(tier);
  const b = new BoxBuilder(), g = new BoxBuilder();
  // lane through the ranch
  b.box(0, Y + 0.05, (FARM.z0 + FARM.z1) / 2, 6, 0.1, FARM.z1 - FARM.z0, shadeHex(T.floor, 0.8), { top: mixHex(0xd8c8a8, T.trim, 0.25), flat: true });
  for (let z = FARM.z1 - 3; z > FARM.z0 + 1; z -= 4) b.box(0, Y + 0.12, z, 0.8, 0.06, 2, T.trim, { flat: true, ao: 0 });
  // pens
  PEN_POS.forEach((p, i) => buildPen(b, g, p.x, p.z, PEN_W, PEN_D, -p.side, T, i % 4 > 1));
  // outer fence with gates north and south
  const fenceCol = shadeHex(T.fence, 0.9);
  for (const s of [-1, 1]) {
    const x = s * (FARM.x1);
    b.box(x, Y + 1.1, (FARM.z0 + FARM.z1) / 2, 0.4, 0.4, FARM.z1 - FARM.z0, fenceCol);
    b.box(x, Y + 0.55, (FARM.z0 + FARM.z1) / 2, 0.4, 0.4, FARM.z1 - FARM.z0, fenceCol);
    for (const z of [FARM.z0, FARM.z1]) {
      const cx = s * (FARM.x1 + 4) / 2;
      b.box(cx, Y + 1.1, z, FARM.x1 - 4, 0.4, 0.4, fenceCol);
      b.box(cx, Y + 0.55, z, FARM.x1 - 4, 0.4, 0.4, fenceCol);
      // gate posts
      b.box(s * 4, Y + 1.6, z, 0.9, 3.2, 0.9, T.post, { top: T.trim });
      if (T.glow) g.box(s * 4, Y + 3.35, z, 0.6, 0.3, 0.6, T.glow, { flat: true, ao: 0 });
    }
    for (let z = FARM.z0; z <= FARM.z1; z += 5) b.box(x, Y + 0.8, z, 0.6, 1.6, 0.6, T.post, { top: T.trim });
  }
  // arch over the north gate
  b.box(0, Y + 6.2, FARM.z1, 9.6, 1.2, 1.2, T.post, { top: T.trim });
  for (const s of [-1, 1]) b.box(s * 4.4, Y + 3.2, FARM.z1, 0.8, 6.4, 0.8, T.post, { top: T.trim });
  // barn, silo, windmill-ish pinwheel outside the fence
  buildBarn(b, g, -33, -38, T, tier);
  buildSilo(b, g, 32, -30, T, tier);
  buildSilo(b, g, 32, -50, T, tier);
  // tier extras: lanterns from gold up, floating crystals from crystal up
  if (tier >= 2) for (let r = 0; r < 5; r++) for (const s of [-1, 1]) {
    const z = -22 - r * 9.4;
    b.box(s * 4.2, Y + 1.6, z, 0.3, 3.2, 0.3, T.post);
    g.box(s * 4.2, Y + 3.4, z, 0.7, 0.7, 0.7, T.glow || 0xffe35a, { flat: true, ao: 0 });
  }
  if (tier >= 3) for (const [x, z] of [[-26, -20], [26, -20], [-26, -60], [26, -62]]) {
    b.box(x, Y + 0.4, z, 3, 0.8, 3, 0x6a7a90, { top: 0x8090a8 });
    g.box(x, Y + 3, z, 1.4, 4.4, 1.4, T.glow, { flat: true, ao: 0, round: 0.25 });
  }
  if (tier >= 5) for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    g.box(Math.cos(a) * 24, Y + 14 + Math.sin(i * 1.7) * 2, -41 + Math.sin(a) * 30, 0.5, 0.5, 0.5, i % 2 ? 0xff9af0 : 0x9ae8ff, { flat: true, ao: 0 });
  }
  const m = new THREE.Mesh(b.build(), MAT.std); m.castShadow = true; m.receiveShadow = true;
  farmGroup.add(m, new THREE.Mesh(g.build(), MAT.glow));
  // ranch name board over the gate
  farmSignTex = farmSignTex || signTexture([['YOUR RANCH', 58, '#fff'], [T.name, 36, '#ffe35a']], '#2b6a3a', 512, 160);
  updateSign(farmSignTex, [['YOUR RANCH', 58, '#fff'], [T.name + '  x' + T.mult, 36, '#ffe35a']], tier >= 5 ? '#2a1a5a' : tier >= 3 ? '#1f5a7a' : '#2b6a3a');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.4), new THREE.MeshBasicMaterial({ map: farmSignTex, color: farmSignTex ? 0xffffff : 0x2b6a3a }));
  sign.position.set(0, Y + 8, FARM.z1 + 0.65);
  const sign2 = sign.clone(); sign2.rotation.y = Math.PI; sign2.position.z = FARM.z1 - 0.65;
  farmGroup.add(sign, sign2); camFade(sign, sign2);
  scene.add(farmGroup);
  if (farmTierBuilt >= 0 && farmTierBuilt !== tier) {
    for (const p of PEN_POS) FX.burst(new THREE.Vector3(p.x, Y + 2, p.z), [T.fence, T.trim, 0xffffff], 14, { speed: 7 });
  }
  farmTierBuilt = tier;
  updateBoard();
}
function updateBoard() {
  if (!boardTex) return;
  const next = FARM_TIERS[(S.farmTier | 0) + 1];
  updateSign(boardTex, next ? [['UPGRADE RANCH', 44, '#fff'], [next.name + ': ' + fmt(next.cost), 32, '#ffe35a']] : [['RANCH MAXED', 46, '#fff'], ['Cosmic tier!', 32, '#ff9af0']], '#6a3a1a');
}

export function buildBase(sc) {
  scene = sc;
  const b = new BoxBuilder();
  const g = new BoxBuilder();
  // spawn pad (checker)
  for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++)
    b.box(SPAWN_PAD.x + i * 1.5 + 0.75, Y + 0.15, SPAWN_PAD.z + j * 1.5 + 0.75, 1.5, 0.3, 1.5, (i + j) % 2 ? 0x30343c : 0xeeeeee, { ao: 0 });
  // plaza walkway stripes
  for (let z = -13; z < -1; z += 6) b.box(0, Y + 0.03, z, 1.2, 0.06, 3, 0xffd35a, { ao: 0, flat: true });

  // the ranch pens: signs and per-pen state (geometry comes from buildFarm)
  PEN_POS.forEach((p, i) => {
    const sx = p.x - p.side * (PEN_W / 2 + 0.2), sz = p.z + PEN_D / 2 - 0.6;
    b.box(sx, Y + 1.6, sz, 0.3, 3.2, 0.3, 0x8a6a4a);
    const tex = signTexture([['Empty pen', 46, '#fff']], '#2b2350', 256, 128);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicMaterial({ map: tex, color: tex ? 0xffffff : 0x2b2350 }));
    sign.position.set(sx - p.side * 0.18, Y + 3.8, sz); sign.rotation.y = -p.side * Math.PI / 2;
    scene.add(sign); camFade(sign);
    pens.push({ i, ...p, sign, tex, model: null, uid: null, lvl: 0, mut: null, wx: p.x, wz: p.z, tx: p.x, tz: p.z, timer: 0, heading: 0, ph: Math.random() * 9, coinT: Math.random() * 3, signKey: '' });
  });
  // ranch fence colliders (built once; the look changes with the tier)
  for (const s of [-1, 1]) {
    addCollider(s * FARM.x1 - 0.3, Y - 1, FARM.z0, s * FARM.x1 + 0.3, Y + 1.4, FARM.z1, { tag: 'fence', shots: false });
    for (const z of [FARM.z0, FARM.z1]) addCollider(Math.min(s * 4, s * FARM.x1), Y - 1, z - 0.3, Math.max(s * 4, s * FARM.x1), Y + 1.4, z + 0.3, { tag: 'fence', shots: false });
  }
  // ranch gate arch (also keeps the camera from sitting inside its beam)
  addCollider(-4.8, Y + 5.6, FARM.z1 - 0.6, 4.8, Y + 6.8, FARM.z1 + 0.6, { tag: 'arch' });
  for (const s of [-1, 1]) addCollider(s * 4.4 - 0.4, Y, FARM.z1 - 0.4, s * 4.4 + 0.4, Y + 6.4, FARM.z1 + 0.4, { tag: 'arch' });
  addCollider(-39, Y - 1, -43, -27, Y + 13, -33, { tag: 'barn' });
  for (const z of [-30, -50]) addCollider(29, Y - 1, z - 3, 35, Y + 13, z + 3, { tag: 'silo' });

  // ranch upgrade board by the gate
  b.box(FARM_BOARD.x, Y + 1.3, FARM_BOARD.z, 0.4, 2.6, 0.4, 0x6a4a2a);
  b.box(FARM_BOARD.x, Y + 0.25, FARM_BOARD.z, 1.6, 0.5, 1.6, 0x8a6a4a);
  boardTex = signTexture([['UPGRADE RANCH', 44, '#fff']], '#6a3a1a', 384, 160);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.5), new THREE.MeshBasicMaterial({ map: boardTex, color: boardTex ? 0xffffff : 0x6a3a1a }));
  board.position.set(FARM_BOARD.x, Y + 3.2, FARM_BOARD.z + 0.25); scene.add(board);
  const board2 = board.clone(); board2.rotation.y = Math.PI; board2.position.z = FARM_BOARD.z - 0.25; scene.add(board2); camFade(board, board2);

  // collect pad
  b.box(PAD.x, Y + 0.12, PAD.z, 6.4, 0.24, 6.4, 0x2a8a4a, { top: 0x2a8a4a });
  g.box(PAD.x, Y + 0.27, PAD.z, 5.4, 0.06, 5.4, 0x4dff8a, { flat: true, ao: 0 });
  b.box(PAD.x, Y + 0.32, PAD.z, 4.0, 0.06, 4.0, 0x2a8a4a, { flat: true, ao: 0 });
  padTex = signTexture([['COLLECT', 54, '#fff'], ['0', 60, '#ffe35a']], '#1f6a3a', 512, 256);
  padSign = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: padTex, color: padTex ? 0xffffff : 0x1f6a3a }));
  padSign.position.set(PAD.x, Y + 6.2, PAD.z - 3.4); padSign.rotation.y = Math.PI;
  const padSign2 = padSign.clone(); padSign2.rotation.y = 0; padSign2.position.z = PAD.z - 3.3;
  b.box(PAD.x - 2.6, Y + 2.4, PAD.z - 3.5, 0.4, 4.8, 0.4, 0x6b7380); b.box(PAD.x + 2.6, Y + 2.4, PAD.z - 3.5, 0.4, 4.8, 0.4, 0x6b7380);
  scene.add(padSign, padSign2); camFade(padSign, padSign2);
  padMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), new THREE.MeshBasicMaterial({ color: 0x8affb0, transparent: true, opacity: 0.25, depthWrite: false }));
  padMesh.rotation.x = -Math.PI / 2; padMesh.position.set(PAD.x, Y + 0.4, PAD.z); scene.add(padMesh);

  // shop kiosk (striped awning)
  const kx = KIOSK.x, kz = KIOSK.z;
  b.box(kx, Y + 1, kz, 5, 2, 3, 0x2f9bff, { top: 0xffffff });
  b.box(kx, Y + 2.05, kz + 0.2, 5.2, 0.15, 3.4, 0xffffff);
  for (const s of [-1, 1]) b.box(kx + s * 2.3, Y + 3.2, kz - 1.2, 0.3, 4.4, 0.3, 0xdddddd);
  for (let i = 0; i < 6; i++) b.box(kx - 2.5 + 0.5 + i * 0.84, Y + 5.3, kz, 0.84, 0.4, 3.8, i % 2 ? 0xffffff : 0xff4d6d, { rx: -0.25 });
  addCollider(kx - 2.6, Y + 4.8, kz - 2, kx + 2.6, Y + 5.8, kz + 2, { tag: 'awning' });
  b.box(kx, Y + 0.2, kz + 1.6, 5, 0.4, 0.2, 0xffc531);
  g.box(kx - 1.3, Y + 2.4, kz + 0.6, 0.5, 0.5, 0.5, 0xffe35a, { flat: true });
  g.box(kx + 1.3, Y + 2.4, kz + 0.6, 0.5, 0.5, 0.5, 0x7ad8ff, { flat: true });
  addCollider(kx - 2.5, Y, kz - 1.5, kx + 2.5, Y + 2.2, kz + 1.5, { tag: 'kiosk' });
  const st = signTexture([['SHOP', 70, '#fff']], '#2f6fd8', 256, 128);
  const ss = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial({ map: st, color: st ? 0xffffff : 0x2f6fd8 }));
  ss.position.set(kx, Y + 6.5, kz + 1.4); scene.add(ss); camFade(ss);

  // rebirth shrine
  const rx = SHRINE.x, rz = SHRINE.z;
  b.box(rx, Y + 0.3, rz, 5, 0.6, 5, 0x6a5a8a, { top: 0x8a7ab0 });
  b.box(rx, Y + 0.8, rz, 3.6, 0.4, 3.6, 0x7a6a9a, { top: 0x9a8ac0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(rx + sx * 2, Y + 2.6, rz + sz * 2, 0.6, 4.6, 0.6, 0x5a4a7a, { top: 0xb58cff });
  g.box(rx, Y + 3.2, rz, 1.6, 1.6, 1.6, 0xd28cff, { flat: true, ry: 0.78, rx: 0.6 });
  addCollider(rx - 2.5, Y, rz - 2.5, rx + 2.5, Y + 1, rz + 2.5, { tag: 'shrine' });
  const rt = signTexture([['REBIRTH', 62, '#fff']], '#6b2fb8', 256, 128);
  const rs = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial({ map: rt, color: rt ? 0xffffff : 0x6b2fb8 }));
  rs.position.set(rx, Y + 6.3, rz + 0.1); scene.add(rs); camFade(rs);

  // home arch over the path to the wilds
  for (const s of [-1, 1]) {
    b.box(s * 6.5, Y + 4, -0.5, 1.6, 8, 1.6, 0xff7a2f, { top: 0xffd35a });
    addCollider(s * 6.5 - 0.8, Y, -1.3, s * 6.5 + 0.8, Y + 8, 0.3, { tag: 'arch' });
  }
  b.box(0, Y + 8.4, -0.5, 15, 1.4, 1.8, 0xff7a2f, { top: 0xffd35a });
  addCollider(-7.5, Y + 7.7, -1.4, 7.5, Y + 9.1, 0.4, { tag: 'arch' });
  const at = signTexture([[GAME_TITLE.toUpperCase(), 58, '#fff'], ['The wilds are this way!', 34, '#ffe35a']], '#e0582a', 512, 160);
  const as = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.75), new THREE.MeshBasicMaterial({ map: at, color: at ? 0xffffff : 0xe0582a }));
  as.position.set(0, Y + 10.6, -0.4); as.rotation.y = Math.PI; scene.add(as);
  const as2 = as.clone(); as2.position.z = -0.6; as2.rotation.y = Math.PI; scene.add(as2); camFade(as, as2);

  // lamp posts & planters around the plaza and lanes
  for (const [x, z] of [[-42, -10], [42, -10], [-24, -70], [24, -70], [-5, -78], [5, -78], [-5, -106], [5, -106], [-5, -138], [5, -138]]) {
    b.box(x, Y + 2.5, z, 0.4, 5, 0.4, 0x3a3f4a);
    g.box(x, Y + 5.2, z, 0.9, 0.9, 0.9, 0xfff1b0, { flat: true });
  }
  for (const [x, z] of [[-44, -14], [44, -14], [-12, -74], [12, -74], [-46, -70], [46, -70]]) {
    b.box(x, Y + 0.5, z, 3, 1, 3, 0x9a6a3e, { top: 0x6a4a2a });
    b.box(x, Y + 1.6, z, 2.2, 1.4, 2.2, 0x4fae4f, { top: 0x6fd06a });
    g.box(x + 0.6, Y + 2.4, z + 0.5, 0.4, 0.4, 0.4, 0xff6fa8, { flat: true });
    g.box(x - 0.5, Y + 2.4, z - 0.4, 0.4, 0.4, 0.4, 0xffe35a, { flat: true });
  }
  // signpost to the rival ranches
  b.box(0, Y + 2, -82, 0.4, 4, 0.4, 0x6a4a2a);
  const rtx = signTexture([['RIVAL RANCHES', 46, '#fff'], ['Who has the best pals?', 30, '#ffe35a']], '#8a2a4a', 512, 160);
  const rsn = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.6), new THREE.MeshBasicMaterial({ map: rtx, color: rtx ? 0xffffff : 0x8a2a4a }));
  rsn.position.set(0, Y + 4.4, -81.7); scene.add(rsn);
  const rsn2 = rsn.clone(); rsn2.rotation.y = Math.PI; rsn2.position.z = -82.3; scene.add(rsn2); camFade(rsn, rsn2);

  const m = new THREE.Mesh(b.build(), MAT.std); m.receiveShadow = true; m.castShadow = true;
  scene.add(m, new THREE.Mesh(g.build(), MAT.glow));
  buildFarm();
  RIVAL_FARMS.forEach((f, i) => rivalFarms.push({ ...f, i, group: null, tex: null, sign: null, models: [], key: '' }));
  refreshPens(true);
  bus.on('farmTier', () => { buildFarm(); refreshPens(true); });
  bus.on('coins', () => { if (boardTex && Math.random() < 0.05) updateBoard(); });
}

function penSignLines(i, pal) {
  if (!pal) return [['Empty pen', 44, '#fff'], ['Tame a pal!', 30, '#bfe6ff']];
  const sp = SPECIES_BY_ID[pal.sp];
  const r = RARITIES[RARITY_INDEX[sp.rarity]];
  const m = mutOf(pal.mut);
  return [[(m.name ? m.name + ' ' : '') + sp.name + '  Lv' + pal.lvl, 34, r.color], ['+' + fmt(palIncome(pal) * incomeMult()) + '/s', 44, '#7dff9a']];
}

export function refreshPens(force = false) {
  const mult = incomeMult();
  if (farmTierBuilt !== (S.farmTier | 0) && scene) buildFarm();
  for (const pen of pens) {
    const uid = S.pens[pen.i];
    const pal = uid != null ? palById(uid) : null;
    const key = pal ? pal.uid + ':' + pal.lvl + ':' + mult.toFixed(3) : 'E';
    if (key !== pen.signKey || force) {
      pen.signKey = key;
      updateSign(pen.tex, penSignLines(pen.i, pal), pal ? '#2b2350' : '#2b3550');
      if (pen.tex) pen.tex.needsUpdate = true;
    }
    const want = pal ? pal.uid + ':' + pal.mut : null;
    if (want !== pen.uid) {
      if (pen.model) { scene.remove(pen.model.root); pen.model = null; }
      pen.uid = want;
      if (want) {
        const sp = SPECIES_BY_ID[pal.sp];
        const mdl = makeCritterModel(sp, pal.mut, true);
        const s = clamp(sp.size, 1, 2.2);
        mdl.root.scale.setScalar(s);
        mdl.sp = sp; mdl.speed = 0;
        mdl.root.position.set(pen.x, Y, pen.z);
        scene.add(mdl.root);
        pen.model = mdl; pen.wx = pen.x; pen.wz = pen.z; pen.timer = 1;
        if (!force) FX.burst(new THREE.Vector3(pen.x, Y + 1.5, pen.z), [0xffffff, RARITIES[RARITY_INDEX[sp.rarity]].hex, 0xffe35a], 22, { speed: 8 });
      }
    }
  }
}

// ---------- rival ranches ----------
// info: { name, color, tier, pals: [{ sp, mut }] (best first), score }
export function setRivalFarm(i, info) {
  const f = rivalFarms[i]; if (!f) return;
  const T = tierCols(info.tier);
  const key = info.name + ':' + info.tier;
  if (key !== f.key) {
    f.key = key;
    if (f.group) { scene.remove(f.group); f.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    const b = new BoxBuilder(), g = new BoxBuilder();
    b.box(f.x, Y + 0.06, f.z, 42, 0.12, 24, shadeHex(T.floor, 0.85), { top: mixHex(T.floor, 0x6fc24c, 0.4), flat: true });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) {
      const x = f.x - 16 + c * 8, z = f.z + (r ? -5 : 5);
      buildPen(b, g, x, z, 7, 7.4, 0, T, (r + c) % 2);
    }
    const col = info.color;
    b.box(f.x, Y + 2.2, f.z + 12.6, 0.4, 4.4, 0.4, 0x6a4a2a);
    // team flags in the rival's colour at the four corners
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.box(f.x + sx * 20.5, Y + 3, f.z + sz * 11.5, 0.3, 6, 0.3, 0xdddddd);
      b.box(f.x + sx * 20.5 - sx * 1, Y + 5.3, f.z + sz * 11.5, 2, 1.3, 0.12, col, { flat: true });
    }
    f.group = new THREE.Group();
    const m = new THREE.Mesh(b.build(), MAT.std); m.receiveShadow = true;
    f.group.add(m, new THREE.Mesh(g.build(), MAT.glow));
    f.tex = f.tex || signTexture([[info.name, 48, '#fff']], '#2b2350', 512, 160);
    f.sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.9), new THREE.MeshBasicMaterial({ map: f.tex, color: f.tex ? 0xffffff : 0x2b2350 }));
    f.sign.position.set(f.x, Y + 5.2, f.z + 12.9);
    const s2 = f.sign.clone(); s2.rotation.y = Math.PI; s2.position.z = f.z + 12.3;
    f.group.add(f.sign, s2); camFade(f.sign, s2);
    scene.add(f.group);
  }
  const hex = '#' + info.color.toString(16).padStart(6, '0');
  updateSign(f.tex, [[info.name + "'s Ranch", 46, '#fff'], [T.name + ' · ' + fmt(info.score || 0) + '/s', 30, '#ffe35a']], hex);
  // show its best pals (cheap: only rebuilt when the line-up changes)
  const want = (info.pals || []).slice(0, FARM_SLOTS).map(p => p.sp + ':' + p.mut).join(',');
  if (want !== f.palKey) {
    f.palKey = want;
    for (const md of f.models) scene.remove(md.root);
    f.models = [];
    (info.pals || []).slice(0, FARM_SLOTS).forEach((p, k) => {
      const sp = SPECIES_BY_ID[p.sp]; if (!sp) return;
      const md = makeCritterModel(sp, p.mut, false);
      md.root.scale.setScalar(clamp(sp.size, 1, 1.8) * 0.8);
      const r = k % 2, c = Math.floor(k / 2);
      md.hx = f.x - 16 + c * 8; md.hz = f.z + (r ? -5 : 5);
      md.root.position.set(md.hx, Y, md.hz);
      md.sp = sp; md.ph = Math.random() * 9; md.wx = md.hx; md.wz = md.hz; md.tx = md.hx; md.tz = md.hz; md.timer = 0; md.speed = 0; md.heading = 0;
      scene.add(md.root);
      f.models.push(md);
    });
  }
}
export function rivalFarmPos(i) { const f = RIVAL_FARMS[i]; return new THREE.Vector3(f.x, Y, f.z + 13); }

function wanderIn(m, cx, cz, r, dt, t, animate) {
  m.ph = (m.ph || 0) + dt;
  m.timer -= dt;
  if (m.timer <= 0) { m.timer = 1.5 + Math.random() * 3; if (Math.random() < 0.6) { m.tx = cx + (Math.random() - 0.5) * r; m.tz = cz + (Math.random() - 0.5) * r; } }
  const dx = m.tx - m.wx, dz = m.tz - m.wz, d = Math.hypot(dx, dz);
  const spd = d > 0.2 ? 2.2 : 0;
  m.speed += (spd - m.speed) * Math.min(1, dt * 6);
  if (d > 0.05) { m.wx += dx / d * m.speed * dt; m.wz += dz / d * m.speed * dt; m.heading = Math.atan2(dx, dz); }
  const fly = m.sp.flyH ? 1.5 + Math.sin(m.ph * 2) * 0.3 : 0;
  m.root.position.set(m.wx, Y + 0.24 + fly, m.wz);
  let dh = m.heading - m.root.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  m.root.rotation.y += dh * Math.min(1, dt * 6);
  if (animate) poseRig(m.rig, m.sp, m.speed, m.ph, t);
  return fly;
}

export function updateBase(dt, t, nearBase, focus) {
  // pals wander inside their pens
  for (const pen of pens) {
    const m = pen.model;
    if (!m) continue;
    pen.ph += dt;
    if (!nearBase) continue;
    pen.timer -= dt;
    if (pen.timer <= 0) {
      pen.timer = 1.5 + Math.random() * 3;
      if (Math.random() < 0.6) { pen.tx = pen.x + (Math.random() - 0.5) * (PEN_W - 4); pen.tz = pen.z + (Math.random() - 0.5) * (PEN_D - 3); }
    }
    const dx = pen.tx - pen.wx, dz = pen.tz - pen.wz, d = Math.hypot(dx, dz);
    const spd = d > 0.2 ? 2.2 : 0;
    m.speed += (spd - m.speed) * Math.min(1, dt * 6);
    if (d > 0.05) { pen.wx += dx / d * m.speed * dt; pen.wz += dz / d * m.speed * dt; pen.heading = Math.atan2(dx, dz); }
    const fly = m.sp.flyH ? 1.5 + Math.sin(pen.ph * 2) * 0.3 : 0;
    m.root.position.set(pen.wx, Y + 0.24 + fly, pen.wz);
    let dh = pen.heading - m.root.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    m.root.rotation.y += dh * Math.min(1, dt * 6);
    poseRig(m.rig, m.sp, m.speed, pen.ph, t);
    // little coin pops while earning
    pen.coinT -= dt;
    if (pen.coinT <= 0) {
      pen.coinT = 2.5 + Math.random() * 2;
      FX.emit(new THREE.Vector3(pen.wx, Y + 2.5 + fly, pen.wz), 0xffd84a, { speed: 3, size: 0.35, up: 3, life: 0.7 });
    }
  }
  // rival ranch pals: only animate when someone can see them
  for (const f of rivalFarms) {
    const vis = nearBase && (!focus || Math.hypot(focus.x - f.x, focus.z - f.z) < 120);
    for (const m of f.models) { m.root.visible = vis; if (vis) wanderIn(m, m.hx, m.hz, 3.4, dt, t, true); }
  }
  padMesh.material.opacity = 0.18 + Math.sin(t * 3) * 0.08 + (S.bank > 0 ? 0.12 : 0);
}

let lastPadVal = -1;
export function updatePadSign() {
  const v = Math.floor(S.bank);
  if (v === lastPadVal) return;
  lastPadVal = v;
  updateSign(padTex, [['COLLECT', 54, '#fff'], [fmt(v), 64, '#ffe35a']], '#1f6a3a');
  if (padTex) padTex.needsUpdate = true;
}

export function penWorldPos(i) { const p = PEN_POS[i]; return new THREE.Vector3(p.x, Y + 1, p.z); }
export const onPad = p => Math.abs(p.x - PAD.x) < 3 && Math.abs(p.z - PAD.z) < 3 && p.y < Y + 2;
export const nearKiosk = p => Math.hypot(p.x - KIOSK.x, p.z - (KIOSK.z + 2.5)) < 4.5;
export const nearShrine = p => Math.hypot(p.x - SHRINE.x, p.z - SHRINE.z) < 5.5;
export const nearFarmBoard = p => Math.hypot(p.x - FARM_BOARD.x, p.z - FARM_BOARD.z) < 3.6;
export function refreshFarmBoard() { updateBoard(); }
