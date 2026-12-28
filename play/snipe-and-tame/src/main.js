import * as THREE from '../vendor/three.module.min.js';
import { S, bus, load, save, setSaveHook, addPal, addCoins, incomePerSec, carryCap, unlockZone, startBoost, speciesRarity } from './state.js';
import { FARM_TIERS, SKILLS } from './config.js';
import { initRivals, updateRivals, leaderboard, chat } from './rivals.js';
import { SK, useSkill, updateSkills, focusActive } from './skills.js';
import { RARITY_INDEX, ZONES, QUESTS, GIFT_INTERVAL, RIFLES, MUTATIONS, SAVE_KEY } from './config.js';
import { buildWorld, updateWorld, refreshGates, W, inShelter, zoneIndexAt, terrainH, nearWarp, WARPS } from './world.js';
import { initFx, updateFx, burst, ring, floatText } from './fx.js';
import { tickMaterials, makePalCube } from './models.js';
import { initCritters, updateCritters, critters } from './critters.js';
import { P, initPlayer, updatePlayer, addCarry, clearCarry, carryFull, refreshBuddy, teleportHome, teleportTo } from './player.js';
import { G, initWeapon, tryFire, startReload, updateWeapon, resetWeapon } from './weapon.js';
import { ST, initStorm, updateStorm } from './storm.js';
import { buildBase, refreshPens, updateBase, updatePadSign, onPad, nearKiosk, nearShrine, nearFarmBoard, penWorldPos, FARM } from './base.js';
import { I, initInput, pollInput, requestLock, releaseLock } from './input.js';
import { initAudio, sfx, setMood, suspend, applyVolumes } from './audio.js';
import { initSdk, gameplayStart, gameplayStop, happytime, midgameAd, rewardedAd, loadingStart, loadingStop, SDK, pullCloudSave, pushCloudSave } from './sdk.js';
import { UI, initUI, updateHUD, toast, banner, zoneBanner, openMenu, closeMenu, isMenuOpen, refreshMenu, popup, closePopup, hitmarker, questDone, portrait, HELP_HTML, CREDITS_HTML } from './ui.js';
import { fmt, isTouch, clamp, rand } from './util.js';
import * as CI from './cine.js';
import { CINE } from './cine.js';
import { updateCamFade } from './camfade.js';
import { initAmbient, updateAmbient } from './ambient.js';
import { initLive, updateLive, liveOnStart } from './live.js';

const $ = id => document.getElementById(id);
const setLoad = (p, t) => { $('loadbar').style.width = (p * 100) + '%'; if (t) $('loadtxt').textContent = t; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

// ---------- quality ----------
function pickQuality() {
  let q = S.settings.quality;
  if (q === 'auto') {
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    q = isTouch() ? (cores >= 8 && mem >= 6 ? 'medium' : 'low') : cores >= 4 ? 'high' : 'medium';
  }
  const Q = {
    low: { name: 'low', pr: 1, shadows: false, shadowSize: 512, studs: false, aniso: 1, decor: 0.5, far: 260, aa: false },
    medium: { name: 'medium', pr: 1.5, shadows: true, shadowSize: 1024, studs: true, aniso: 2, decor: 0.8, far: 340, aa: false },
    high: { name: 'high', pr: 2, shadows: true, shadowSize: 2048, studs: true, aniso: 8, decor: 1, far: 420, aa: true },
  };
  return Q[q] || Q.medium;
}

let renderer, scene, camera, clock, quality;
let started = false, paused = false, time = 0;
let saveT = 0, curZone = -2, lostCarry = null, drops = [];
const game = { full: false, prompt: null, questVal: 0 };

async function boot() {
  await initSdk();
  loadingStart();
  await loadSave();
  if (isTouch()) document.body.classList.add('touch');
  try { await Promise.race([document.fonts.load('40px "Lilita One"'), new Promise(r => setTimeout(r, 1500))]); await document.fonts.load('600 16px Fredoka'); } catch (e) {}
  setLoad(0.1, 'Waking up the engine...');
  await nextFrame();
  quality = pickQuality();
  const canvas = $('game');
  try {
    const opts = { canvas, antialias: quality.aa, powerPreference: 'high-performance' };
    renderer = globalThis.__testRenderer ? globalThis.__testRenderer(opts) : new THREE.WebGLRenderer(opts);
  } catch (e) {
    $('loadtxt').textContent = 'Sorry, this browser could not start 3D graphics (WebGL).';
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.pr));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = quality.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xbfe6ff, 80, quality.far);
  camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, quality.far + 200);
  setLoad(0.25, 'Raising the island...');
  await nextFrame();
  buildWorld(scene, quality);
  setLoad(0.5, 'Building your base...');
  await nextFrame();
  buildBase(scene);
  initFx(scene);
  CI.initCine(scene);
  initAmbient(scene, quality);
  setLoad(0.65, 'Letting the pals loose...');
  await nextFrame();
  initCritters(scene, quality);
  initPlayer(scene, camera);
  initWeapon(scene);
  initStorm(scene);
  initRivals(scene, P.pos);
  initLive();
  refreshGates();
  refreshBuddy();
  initInput(canvas);
  initUI(camera);
  setLoad(0.85, 'Drawing portraits...');
  await nextFrame();
  wireEvents();
  setLoad(1, 'Ready!');
  loadingStop();
  window.addEventListener('resize', onResize);
  clock = new THREE.Clock();
  // menu camera
  P.yaw = 0; P.pitch = -0.05;
  $('loading').classList.add('hidden');
  $('menubtns').classList.remove('hidden'); $('menu').classList.add('ready');
  $('playbtn').onclick = play;
  $('howbtn').onclick = () => { initAudio(); sfx.click(); popup('How to Play', HELP_HTML, [{ label: 'Got it!' }]); };
  $('menuset').onclick = () => { initAudio(); sfx.click(); openMenu('settings'); };
  $('creditslink').onclick = e => { e.preventDefault(); popup('Credits', CREDITS_HTML, [{ label: 'Close' }]); };
  requestAnimationFrame(loop);
}

// Local save first; where the portal keeps player data, the newer of the two copies wins,
// and every later save is mirrored back to the portal (throttled, and in full when the page closes).
async function loadSave() {
  let local = null;
  try { local = localStorage.getItem(SAVE_KEY); } catch (e) {}
  const cloud = await pullCloudSave(SAVE_KEY);
  const seen = raw => { try { return JSON.parse(raw).lastSeen || 0; } catch (e) { return -1; } };
  if (cloud && (!local || seen(cloud) > seen(local))) { if (!load(cloud)) load(); } else load();
  setSaveHook(json => pushCloudSave(SAVE_KEY, json));
  addEventListener('pagehide', () => pushCloudSave(SAVE_KEY, JSON.stringify(S), true));
}

function play() {
  initAudio(); sfx.click(); sfx.whoosh();
  $('playbtn').disabled = true;
  if (!I.touch) { requestLock(); }
  CI.iris(() => {
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    started = true; I.enabled = true;
    gameplayStart();
    introFlyover();
  }, 0.2);
}
// Opening shot: sweep down over the five zones and settle behind the player.
function introFlyover() {
  // 15 biomes run north for 1200 m: a long high pass down the island, then over the ranch to the player
  const pts = [new THREE.Vector3(80, 150, 1180), new THREE.Vector3(70, 130, 900), new THREE.Vector3(60, 110, 620), new THREE.Vector3(55, 80, 340), new THREE.Vector3(40, 50, 120), new THREE.Vector3(22, 30, -10), new THREE.Vector3(6, 16, -50), new THREE.Vector3(2, 9, -83)];
  const looks = [new THREE.Vector3(0, 10, 1000), new THREE.Vector3(0, 10, 760), new THREE.Vector3(0, 10, 480), new THREE.Vector3(0, 8, 220), new THREE.Vector3(0, 6, 30), new THREE.Vector3(0, 4, -40), new THREE.Vector3(0, 4, -60), new THREE.Vector3(0, 5, -60)];
  sfx.swell();
  CI.play(CI.pathTrack(pts, looks, 8.5, { letter: true, lock: true, skippable: true, blendIn: 0.01, blendOut: 1.4,
    onEnd: () => {
      sfx.pop();
      if (S.playTime < 1) banner('Welcome, Tamer!', 'Follow the quest in the top right', '#ffd84a');
      offlineEarnings();
      liveOnStart();
    } }));
}

function offlineEarnings() {
  const away = Math.min(7200, (Date.now() - (S.lastSeen || Date.now())) / 1000);
  const ips = incomePerSec();
  if (away < 60 || ips <= 0) return;
  const earned = Math.floor(ips * away * 0.5);
  if (earned < 1) return;
  popup('Welcome back!', `<p>While you were away (${Math.round(away / 60)} min), your pals earned</p><div class="big2">${fmt(earned)}</div><p style="font-size:13px">coins</p>`, [
    { label: 'Collect', fn: () => { addCoins(earned); sfx.collect(); } },
    { label: SDK.hasAds ? 'Collect x2 (ad)' : 'Collect x2', cls: 'gold', fn: async () => { const ok = await rewardedAd(); addCoins(ok ? earned * 2 : earned); sfx.collect(); } },
  ]);
}

function onResize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

// ---------- events ----------
function wireEvents() {
  bus.on('menu', open => {
    if (open) { releaseLock(); I.fire = false; }
    paused = UI.menu === 'pause' || (UI.popup && !started);
    if (open) gameplayStop(); else if (started) { gameplayStart(); if (!I.touch) requestLock(); }
  });
  bus.on('lock', locked => {
    $('clickhint').classList.toggle('hidden', locked || !started || isMenuOpen() || I.touch || I.lockFailed);
    if (!locked && started && !isMenuOpen() && !I.lockFailed) { /* user pressed Esc */ openMenu('pause'); }
  });
  bus.on('lockErr', () => { if (started && !isMenuOpen()) $('clickhint').classList.remove('hidden'); });
  bus.on('lockFailed', () => { $('clickhint').classList.add('hidden'); if (!game.lockToast) { game.lockToast = 1; toast('Drag with the mouse to look, click to fire', '', 4); } });
  bus.on('key', code => {
    if (!started) return;
    if (code === 'Escape' && isMenuOpen() && !UI.popup) { closeMenu(); return; }
    if (UI.popup) return;
    const map = { KeyB: 'shop', KeyP: 'pals', KeyI: 'index', Tab: 'index', KeyJ: 'daily' };
    if (map[code]) { if (UI.menu === map[code]) closeMenu(); else { sfx.click(); openMenu(map[code]); } }
    const sk = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 }[code];
    if (sk !== undefined && !isMenuOpen()) castSkill(SKILLS[sk].id);
    if (code === 'KeyT') { if (UI.menu === 'warp') closeMenu(); else { sfx.click(); openMenu('warp'); } }
    if (code === 'KeyM') { S.settings.music = S.settings.music > 0 ? 0 : 0.5; applyVolumes(); toast(S.settings.music ? 'Music on' : 'Music off'); }
  });
  bus.on('fire', () => sfx.fire());
  bus.on('critterEmote', (c, kind) => { CI.emote(c.root, c.model.height, kind); if (kind === 'alert' && c.root.position.distanceTo(P.pos) < 70) sfx.alert(); });
  bus.on('critterStomp', (c, dist, walking) => {
    const h = c.model.height;
    CI.shake(clamp(h / 30 * (1 - dist / 45) * (walking ? 0.4 : 1), 0, 0.7));
    burst(c.root.position.clone().setY(terrainH(c.root.position.x, c.root.position.z) + 0.3), [0xd8c8a8, 0xbfae8c], 6 + Math.round(h / 3), { speed: 3 + h * 0.2, up: 0.6, size: 0.3 + h * 0.03 });
    if (dist < 35) sfx.stomp(h);
  });
  bus.on('step', (pos, spd) => { if (spd > 10 && Math.random() < 0.7) burst(pos.clone().setY(pos.y + 0.15), [0xe8dcc4], 2, { speed: 1.4, up: 0.8, size: 0.22, gravity: -2, life: 0.5 }); sfx.step(); });
  bus.on('reload', () => sfx.reload());
  bus.on('jump', () => sfx.jump());
  bus.on('land', (pos, v) => {
    sfx.land();
    if (pos) { burst(pos.clone().setY(pos.y + 0.2), [0xeee4cc, 0xd8ccb0], 10, { speed: 4, up: 0.3, size: 0.3, gravity: -4 }); CI.shake(clamp((v - 18) / 40, 0.05, 0.35)); }
  });
  bus.on('lava', () => { sfx.deny(); toast('Ouch! Lava is hot.', 'bad', 1.5); });
  bus.on('killcam', () => sfx.killcam());
  bus.on('hit', ({ c, res, pos, killcam }) => {
    hitmarker(res.part === 'head');
    if (res.part === 'head') { CI.shake(0.22); CI.kick(1.5); }
    if (res.captured) captureMoment(c, killcam ? pos : null);
    const pct = c.tame / c.tameMax;
    if (res.armored) { sfx.armored(); floatText(pos, 'ARMORED', 'armor'); }
    else if (res.part === 'head') { sfx.headshot(pct); floatText(pos, 'HEADSHOT +' + fmt(res.dmg), 'head'); }
    else { sfx.hit(pct); floatText(pos, '+' + fmt(res.dmg), 'tame'); }
  });
  bus.on('captured', ({ sp, mut, pos, rar, giant, height, owner, from }) => {
    if (owner && owner !== 'you') return; // a rival tamed it; rivals.js handles their side
    if (from && from !== 'you') toast(`You snatched a pal a rival was taming!`, 'gold', 2.5);
    const ri = RARITY_INDEX[sp.rarity];
    CI.flash(pos.clone().setY(pos.y + 1), rar.hex, 5 + (height || 3) * 0.3, 0.5, { tex: 'ring', grow: 5 });
    CI.flash(pos.clone().setY(pos.y + 1), 0xffffff, 4, 0.25, { tex: 'star', grow: 2, spin: 4 });
    CI.beam(pos.clone().setY(pos.y - 1), rar.hex, 30 + ri * 12, 1.6 + ri * 0.2, 1.4 + ri * 0.25);
    CI.shake(0.25 + ri * 0.06);
    if (ri >= RARITY_INDEX.epic) summonLight(pos, rar, ri, height || 3);
    if (giant) {
      const bonus = Math.max(25, Math.round(rar.tameHp * 6 * (1 + S.rebirths * 0.5)));
      addCoins(bonus); coinShower(pos, 10);
      floatText(pos.clone().setY(pos.y + 5), 'GIANT BONUS +' + fmt(bonus), 'coin');
    }
    S.stats.tamed++;
    if (ri >= 2) S.stats.tamedRare++;
    if (ri >= 3) S.stats.tamedEpic++;
    if (ri >= 4) S.stats.tamedLegendary++;
    if (ri >= RARITY_INDEX.mythic) S.stats.tamedMythic++;
    if (sp.rarity === 'gigantic') S.stats.tamedGigantic = (S.stats.tamedGigantic || 0) + 1;
    if (ri >= RARITY_INDEX.secret) S.stats.tamedSecret++;
    if (mut !== 'normal') S.stats.tamedMutant++;
    const mutName = MUTATIONS.find(m => m.id === mut).name;
    const full = mutName ? mutName + ' ' + sp.name : sp.name;
    const item = { sp, mut, rar, from: pos.clone() };
    if (carryFull()) {
      dropCube(item, pos);
      toast(`Backpack full! ${full} dropped. Carry your pals home first.`, 'bad', 3.4);
    } else addCarry(item);
    if (ri >= 3 || mut !== 'normal') { sfx.rare(ri); banner(full.toUpperCase() + '!', rar.name + ' tamed! Carry it home', mut !== 'normal' ? MUTATIONS.find(m => m.id === mut).color : rar.color); happytime(); }
    else { sfx.capture(ri); toast(`Tamed <b style="color:${rar.color}">${full}</b>! Carry it home.`, 'good'); }
    if (!S.index[sp.id]) toast('New pal for your Index!', 'gold');
  });
  bus.on('enterBase', deposit);
  bus.on('caught', onCaught);
  bus.on('stormWarn', () => { sfx.stormWarn(); if (P.pos.z > 0) toast('Glitch Storm coming! Get to a striped shelter or run home.', 'bad', 4); });
  bus.on('stormStart', () => { sfx.storm(); setMood('storm'); });
  bus.on('stormEnd', () => { setMood(P.pos.z > 0 ? 'wild' : 'base'); });
  bus.on('stormSurvived', () => toast('You rode out the storm!', 'good'));
  bus.on('rareSpawn', c => {
    if (c.zone >= 0 && c.zone >= S.zones) return;
    sfx.spawnRare();
    rareReveal(c);
    if (c.sp.rarity === 'gigantic') { CI.shake(0.6); sfx.stomp(c.model.height); }
    const where = c.zone >= 0 ? ZONES[c.zone].name : 'the wilds';
    toast(`A <b style="color:${c.rar.color}">${c.rar.name} ${c.sp.name}</b> appeared in ${where}!`, 'gold', 4);
  });
  bus.on('pensChanged', () => refreshPens());
  bus.on('buddy', () => refreshBuddy());
  bus.on('upgrade', () => refreshPens());
  bus.on('rifle', () => resetWeapon());
  bus.on('rebirthed', onRebirth);
  bus.on('ui:interact', () => { I.interact = true; });
  bus.on('ui:skill', id => castSkill(id));
  bus.on('ui:warp', warpTo);
  bus.on('farmTier', t => {
    const T = FARM_TIERS[t];
    sfx.level(); banner(T.name.toUpperCase() + '!', `Pen income x${T.mult}`, '#' + (T.glow || T.trim).toString(16).padStart(6, '0'));
    CI.shake(0.3); refreshPens(true); refreshMenu(); save(); happytime();
    chat(null, `Your ranch is now <b>${T.name}</b>!`, 'sys');
  });
  bus.on('skill', () => { sfx.buy(); refreshMenu(); save(); });
  bus.on('skillUsed', (id, note) => {
    const k = SKILLS.find(x => x.id === id);
    sfx.whoosh(); if (note) toast(`<b style="color:${k.color}">${k.name}</b> ${note}`, '', 2.2);
  });
  bus.on('stolen', r => { sfx.deny(); CI.shake(0.2); toast(`<b>${r.name}</b> stole the pal you were taming!`, 'bad', 3); });
  bus.on('rivalFire', () => { if (Math.random() < 0.5) sfx.fire(); });
  bus.on('ui:gift', claimGift);
  bus.on('ui:boost', askBoost);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { save(); suspend(true); } else if (!SDK.adPlaying && !SDK.paused) suspend(false);
  });
  window.addEventListener('pagehide', save);
}

function deposit() {
  setMood('base');
  if (!P.carry.length) return;
  let i = 0;
  for (const it of P.carry) {
    const res = addPal(it.sp.id, it.mut);
    S.stats.deposited++;
    const pi = S.pens.indexOf(res.pal.uid);
    const to = pi >= 0 ? penWorldPos(pi) : P.pos.clone();
    const from = it.mesh.position.clone();
    setTimeout(() => { burst(to, [0xffffff, it.rar.hex, 0xffd84a], 18, { speed: 7 }); floatText(to.clone().setY(to.y + 3), res.leveled ? 'LEVEL UP! Lv' + res.pal.lvl : 'NEW PAL!', res.leveled ? 'coin' : 'tame'); }, 150 + i * 160);
    if (res.leveled) toast(`${it.sp.name} leveled up to <b>Lv${res.pal.lvl}</b>!`, 'gold');
    else if (pi < 0) toast(`${it.sp.name} is in your Pals menu (pens are full)`, '', 3.2);
    burst(from, [it.rar.hex], 10, { speed: 5 });
    i++;
  }
  clearCarry();
  sfx.deposit(); CI.shake(0.15);
  refreshPens();
  refreshMenu();
  save();
  // back at base with a load banked is a natural pause: a short break, paced inside midgameAd
  setTimeout(() => { if (!CINE.lock && !isMenuOpen()) midgameAd(); }, 2200);
}

function dropCube(item, pos) {
  const g = new THREE.Group();
  const cube = makePalCube(item.rar.hex); cube.scale.setScalar(1.4);
  g.add(cube);
  g.position.copy(pos); g.position.y = terrainH(pos.x, pos.z) + 1;
  scene.add(g);
  drops.push({ item, g, t: 0 });
}
function updateDrops(dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.t += dt;
    d.g.rotation.y += dt * 1.5;
    d.g.position.y = terrainH(d.g.position.x, d.g.position.z) + 1.2 + Math.sin(d.t * 3) * 0.2;
    if (d.t > 120) { scene.remove(d.g); drops.splice(i, 1); continue; }
    if (!carryFull() && d.g.position.distanceTo(P.pos) < 3.5) {
      scene.remove(d.g); drops.splice(i, 1);
      d.item.from = d.g.position.clone();
      addCarry(d.item); sfx.capture(0);
    }
  }
}

function onCaught() {
  CI.shake(0.8); CI.kick(8);
  if (!P.carry.length) {
    sfx.caught(); CI.iris(() => teleportHome(), 0.25); toast('The Glitch Storm zapped you back to base!', 'bad', 3.5);
    $('vignette').className = 'hurt';
    return;
  }
  sfx.caught();
  lostCarry = P.carry.map(c => ({ sp: c.sp, mut: c.mut, rar: c.rar }));
  clearCarry();
  CI.iris(() => teleportHome(), 0.25);
  $('vignette').className = 'hurt';
  const names = lostCarry.map(c => `<b style="color:${c.rar.color}">${c.sp.name}</b>`).join(', ');
  popup('Zapped by the storm!', `<p>The Glitch Storm scattered the pals you were carrying: ${names}.</p>`, [
    { label: 'Oh well', cls: 'grey', fn: () => { lostCarry = null; } },
    { label: SDK.hasAds ? 'Rescue them (ad)' : 'Rescue them', cls: 'gold', fn: async () => {
      const ok = await rewardedAd();
      if (ok && lostCarry) { for (const c of lostCarry) { addPal(c.sp.id, c.mut); S.stats.deposited++; } toast('Pals rescued and sent to your base!', 'good'); sfx.deposit(); refreshPens(); }
      lostCarry = null;
    } },
  ]);
}

function onRebirth() {
  clearCarry(); CI.iris(() => teleportHome(), 0.3); refreshGates(); refreshPens(); resetWeapon(); refreshBuddy();
  for (const d of drops) scene.remove(d.g); drops = [];
  sfx.rebirth(); banner('REBIRTH!', `Income x${(1 + S.rebirths * 0.5).toFixed(1)} forever`, '#d28cff');
  burst(P.pos.clone().setY(P.pos.y + 2), [0xd28cff, 0xffffff, 0xffd84a], 60, { speed: 12 });
  save();
  happytime();
  setTimeout(() => midgameAd(true), 1500);
}

async function claimGift() {
  if (S.giftTimer < GIFT_INTERVAL) { sfx.deny(); toast(`Next free gift in ${Math.ceil(GIFT_INTERVAL - S.giftTimer)}s`); return; }
  S.giftTimer = 0;
  const amount = Math.max(50, Math.round(incomePerSec() * 90 + S.stats.tamed * 5));
  addCoins(amount); sfx.gift();
  banner('FREE GIFT!', '+' + fmt(amount) + ' coins', '#ff7aa8');
  burst(P.pos.clone().setY(P.pos.y + 3), [0xffd84a, 0xff7aa8, 0xffffff], 30, { speed: 9 });
}
function askBoost() {
  if (S.boostLeft > 0) { toast(`x2 Cash active for ${Math.ceil(S.boostLeft)}s more`); return; }
  popup('Double Cash', `<p>Double all pen income for 5 minutes${SDK.hasAds ? ' by watching a short ad' : ''}.</p>`, [
    { label: 'No thanks', cls: 'grey' },
    { label: SDK.hasAds ? 'Watch ad' : 'Activate', cls: 'gold', fn: async () => { if (await rewardedAd()) { startBoost(); sfx.level(); banner('x2 CASH!', 'for 5 minutes', '#ffd84a'); refreshPens(); } } },
  ]);
}

// ---------- cinematic moments ----------
// hitPos is set when a kill cam carried the finishing dart: cut straight from the dart to an orbit of the pal.
function captureMoment(c, hitPos = null) {
  const ri = RARITY_INDEX[c.sp.rarity];
  const h = c.model.height, center = c.root.position.clone(); center.y += h * 0.5;
  const toCam = (hitPos ? hitPos.clone().sub(P.pos).multiplyScalar(-1) : camera.position.clone().sub(center));
  const ang = Math.atan2(toCam.x, toCam.z);
  const radius = Math.max(9, h * 1.5 + 6);
  sfx.vortex(ri);
  if (ri >= RARITY_INDEX.epic) {
    // a summoning circle opens under the pal while it is being tamed
    const g = c.root.position.clone(); g.y = terrainH(g.x, g.z) + 0.12;
    CI.decal(g, c.rar.hex, Math.max(7, c.model.radius * 3.2 + h * 0.5), 2.4, { tex: 'rune', grow: 1.15, spin: 0.9, fadeIn: 0.2 });
    CI.decal(g, 0xffffff, Math.max(5, c.model.radius * 2.2), 2.4, { tex: 'rune', grow: 0.85, spin: -1.4, fadeIn: 0.3 });
  }
  if (hitPos) {
    sfx.summon(ri);
    CI.flash(hitPos, 0xffffff, 6, 0.25, { tex: 'star', grow: 2.4, spin: 5 });
    CI.setTimeScale(0.25, 1.6);
    CI.shake(0.5);
    CI.play(CI.orbitTrack(center, radius, h * 0.35 + 2, ang + 0.5, 1.4, 3.2, { letter: true, lock: true, blendIn: 0.001, blendOut: 0.6, skippable: true }));
    return;
  }
  if (ri >= 2 || c.giant || c.mut !== 'normal') {
    CI.slowmo(0.3, ri >= 4 ? 0.9 : 0.6);
    CI.play(CI.orbitTrack(center, radius, h * 0.35 + 2, ang, ri >= 4 ? 1.6 : 0.9, ri >= 4 ? 2.6 : 1.7, { letter: ri >= 4, lock: true, blendIn: 0.35, blendOut: 0.55 }));
  } else { CI.slowmo(0.45, 0.25); CI.kick(3); }
}
// Pillar of light, rising sparks and a shock ring when an Epic or rarer pal is tamed.
function summonLight(pos, rar, ri, height) {
  const g = pos.clone(); g.y = terrainH(g.x, g.z) + 0.15;
  const big = ri >= RARITY_INDEX.legendary, w = Math.max(2, height * 0.3);
  CI.beam(g.clone().setY(g.y - 1), 0xffffff, 80 + ri * 10, 1.8, w * 0.55);
  CI.decal(g, rar.hex, Math.max(6, height * 1.1), 0.9, { tex: 'ring', grow: big ? 7 : 4.5, fadeIn: 0.05 });
  CI.decal(g, 0xffffff, Math.max(4, height * 0.7), 0.6, { tex: 'ring', grow: big ? 5 : 3.5, fadeIn: 0.04 });
  const n = big ? 46 : 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 6, r = w * (0.6 + (i % 5) * 0.25);
    const p = g.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.4 + (i / n) * height * 0.4, Math.sin(a) * r));
    burst(p, i % 3 ? rar.hex : 0xffffff, 1, { vel: new THREE.Vector3(-Math.sin(a) * 2.5, 6 + Math.random() * 7, Math.cos(a) * 2.5), gravity: 3, size: 0.35, life: 1.4, drag: 0.97 });
  }
  ring(g.clone().setY(g.y + 0.4), rar.hex, big ? 32 : 22, big ? 16 : 11);
  if (ri >= RARITY_INDEX.mythic) { CI.flash(g.clone().setY(g.y + height * 0.6), rar.hex, 14 + height, 0.6, { tex: 'star', grow: 1.8, spin: 2 }); CI.shake(0.55); }
  sfx.summon(ri);
}
function rareReveal(c) {
  const d = c.root.position.distanceTo(P.pos);
  CI.beam(c.root.position.clone(), c.rar.hex, 120, 6, 2.5 + c.model.radius * 0.5);
  if (d > 170 || UI.menu || UI.popup || CINE.track) return;
  const h = c.model.height, center = c.root.position.clone(); center.y += h * 0.45;
  const ang = Math.atan2(P.pos.x - center.x, P.pos.z - center.z);
  CI.play(CI.orbitTrack(center, Math.max(14, h * 1.7 + 8), h * 0.4 + 3, ang, 0.7, 3.2, { letter: true, lock: true, blendIn: 0.8, blendOut: 0.8 }));
}
function gatePan(gt) {
  const center = new THREE.Vector3(0, gt.y + 5, gt.z);
  CI.play(CI.pathTrack([new THREE.Vector3(-16, gt.y + 9, gt.z - 22), new THREE.Vector3(-6, gt.y + 13, gt.z - 14), new THREE.Vector3(10, gt.y + 16, gt.z - 6)],
    [center, center.clone().setZ(gt.z + 10), center.clone().setZ(gt.z + 40)], 2.6, { letter: true, lock: true, blendIn: 0.5, blendOut: 0.7 }));
  CI.shake(0.4);
}
const _camHead = new THREE.Vector3();
// 3D coins that pop out and fly to the coin counter.
function coinShower(pos, n) {
  for (let i = 0; i < n; i++) {
    const p = pos.clone(); p.y += 2 + Math.random() * 2;
    CI.flash(p, 0xffffff, 0.9, 0.55 + Math.random() * 0.3, { tex: 'emote_coin', additive: false, pop: true, vel: new THREE.Vector3(rand(-4, 4), rand(5, 9), rand(-4, 4)) });
  }
  bus.emit('coinFly', Math.min(8, n));
}

// ---------- interactions ----------
function findPrompt() {
  const p = P.pos;
  if (p.z < 0) {
    if (nearKiosk(p)) return { text: 'Open Shop', run: () => openMenu('shop') };
    if (nearShrine(p)) return { text: 'Rebirth Shrine', run: () => openMenu('rebirth') };
    if (nearFarmBoard(p)) {
      const nt = FARM_TIERS[S.farmTier + 1];
      return { text: nt ? `Ranch Upgrade: ${nt.name}` : 'Ranch is maxed!', run: () => openMenu('shop', 'farm') };
    }
    if (nearWarp(p)) return { text: 'Warp Stone: travel', run: () => openMenu('warp') };
    return null;
  }
  if (nearWarp(p)) return { text: 'Warp Stone: travel', run: () => openMenu('warp') };
  for (const gt of W.gates) {
    if (gt.open) continue;
    if (Math.abs(p.z - gt.z) < 7 && Math.abs(p.x) < 10 && p.z < gt.z) {
      const z = ZONES[gt.zone];
      if (gt.zone > S.zones) return { text: `Unlock ${ZONES[S.zones].name} first`, ok: false, run: () => { sfx.deny(); } };
      const ok = S.coins >= z.cost;
      return { text: `Unlock ${z.name}: ${fmt(z.cost)} coins`, ok, run: () => {
        if (unlockZone(gt.zone)) {
          refreshGates(); sfx.zone(); banner(z.name.toUpperCase(), 'New zone unlocked!', '#7ad8ff');
          gatePan(gt);
          ring(new THREE.Vector3(0, gt.y + 2, gt.z), 0x7ad8ff, 30, 14); burst(new THREE.Vector3(0, gt.y + 5, gt.z), [0x7ad8ff, 0xffffff], 40, { speed: 10 });
          save(); happytime();
        } else { sfx.deny(); toast(`You need ${fmt(z.cost - S.coins)} more coins`, 'bad'); }
      } };
    }
  }
  return null;
}

function castSkill(id) {
  if (!started || CINE.lock) return;
  const r = useSkill(id);
  if (r.ok) return;
  sfx.deny();
  if (r.why === 'locked') toast(`<b>${r.k.name}</b> is locked. Buy it in the Shop (Skills tab).`, 'bad', 2.6);
  else if (r.why === 'cooldown') toast(`<b>${r.k.name}</b> ready in ${Math.ceil(r.left)}s`, '', 1.4);
  else if (r.why === 'notarget') toast(`No pal in front of you for <b>${r.k.name}</b>`, 'bad', 1.8);
}
// Warp Stones: travel to home or any unlocked zone.
function warpTo(zone) {
  const w = WARPS.find(x => x.zone === zone);
  if (!w) return;
  if (zone >= S.zones) { sfx.deny(); toast('Unlock that zone first', 'bad'); return; }
  if (ST.phase === 'sweep' && zone >= 0 && Math.abs(ST.z - (w.z + 3)) < 30) { sfx.deny(); toast('The Glitch Storm is right there. Wait for it to pass!', 'bad'); return; }
  closeMenu(); sfx.whoosh();
  burst(P.pos.clone().setY(P.pos.y + 1), [0x9b7bff, 0xffffff], 26, { speed: 8 });
  CI.iris(() => {
    teleportTo(w.x, w.z + 3, 0);
    S.stats.warps = (S.stats.warps || 0) + 1;
    burst(P.pos.clone().setY(P.pos.y + 1), [0x9b7bff, 0xffffff], 30, { speed: 9 });
    ring(P.pos.clone().setY(P.pos.y + 0.3), 0x9b7bff, 10, 6);
  }, 0.25);
}

function questValue(q) {
  if (q.stat === 'farmTier') return S.farmTier;
  if (q.stat === 'rifleTier') return S.rifles.lastIndexOf(true);
  if (q.stat === 'zones') return S.zones;
  if (q.stat === 'rebirths') return S.rebirths;
  return S.stats[q.stat] || 0;
}
function checkQuest() {
  const q = QUESTS[S.quest];
  if (!q) { game.questVal = 0; return; }
  const v = questValue(q);
  game.questVal = v;
  if (v >= q.goal) {
    S.quest++;
    if (q.reward) addCoins(q.reward);
    sfx.quest(); questDone();
    toast(`Quest complete!${q.reward ? ` +${fmt(q.reward)} coins` : ''}`, 'good');
    save();
  }
}

// ---------- main loop ----------
let fpsT = 0, fpsN = 0;
function loop() {
  requestAnimationFrame(loop);
  const rdt = Math.min(clock.getDelta(), 0.05);
  fpsT += rdt; fpsN++;
  if (fpsT > 0.5) { $('fps').textContent = S.settings.showFps ? Math.round(fpsN / fpsT) + ' fps · ' + quality.name : ''; fpsT = 0; fpsN = 0; }
  if (!started) { CI.updateCine(rdt, camera); menuCamera(rdt); renderer.render(scene, camera); return; }
  if (paused || SDK.adPlaying || SDK.paused) { renderer.render(scene, camera); return; }
  const dt = CI.updateCine(rdt, camera);
  if (CINE.track && CINE.track.skippable && (I.fire || I.tapFire || I.jump || I.interact)) { CI.skip(); I.fire = false; I.tapFire = false; I.jump = false; I.interact = false; }
  time += dt;
  S.playTime += dt;
  pollInput(dt);
  const menu = isMenuOpen();
  P.frozen = menu || CINE.lock;
  if (!menu && !CINE.lock) {
    if (I.fire || I.tapFire) { tryFire(time); I.tapFire = false; }
    if (I.reload) { startReload(); I.reload = false; }
    game.prompt = findPrompt();
    if (I.interact) { I.interact = false; if (game.prompt) { sfx.click(); game.prompt.run(); } }
  } else { I.interact = false; I.reload = false; I.tapFire = false; }
  updatePlayer(dt, time, I);
  updateWeapon(dt, time);
  updateCritters(dt, time, P.pos, P.scoped, camera.position);
  updateStorm(dt, time, P.pos);
  updateDrops(dt);
  updateBase(dt, time, P.pos.z < 30, P.pos);
  updateRivals(dt, time);
  updateLive(dt, time);
  updateSkills(dt);
  updateWorld(dt, time, P.pos, scene);
  updateFx(dt);
  updateAmbient(dt, time, P.pos);
  tickMaterials(time);
  CI.applyCamera(rdt, camera, P.baseFov);
  _camHead.set(P.pos.x, P.pos.y + 4.6, P.pos.z); updateCamFade(camera.position, _camHead, rdt);
  if (P.scoped !== game.wasScoped) { game.wasScoped = P.scoped; if (P.scoped) sfx.scope(); }

  // economy
  S.bank += incomePerSec() * dt;
  if (onPad(P.pos) && S.bank >= 1) {
    const v = Math.floor(S.bank);
    S.bank -= v; addCoins(v); S.stats.collected++;
    sfx.collect(); floatText(P.pos.clone().setY(P.pos.y + 6), '+' + fmt(v), 'coin');
    coinShower(P.pos, Math.min(14, 3 + Math.round(Math.log2(v + 1))));
    burst(P.pos.clone().setY(P.pos.y + 1), [0xffd84a, 0xffe98a], Math.min(40, 8 + Math.log2(v + 1) * 3), { speed: 8, up: 3 });
  }
  updatePadSign();
  S.giftTimer = Math.min(GIFT_INTERVAL, S.giftTimer + dt);
  if (S.boostLeft > 0) { S.boostLeft -= dt; if (S.boostLeft <= 0) { S.boostLeft = 0; toast('x2 Cash ended'); refreshPens(); } }
  refreshPensSoft(dt);

  // zone banners & music
  const z = zoneIndexAt(P.pos.z);
  if (z !== curZone) {
    if (curZone !== -2) zoneBanner(z < 0 ? 'Your Base' : ZONES[z].name, z < 0 ? 'Safe from the storm' : ZONES[z].tip);
    curZone = z;
    if (ST.phase !== 'sweep') setMood(z < 0 ? 'base' : 'wild');
  }
  checkQuest();
  game.full = carryFull();
  updateHUD(dt, {
    storm: ST, inShelter: !!inShelter(P.pos), inBase: P.pos.z < 0, carry: P.carry, ammo: G.ammo, reloading: G.reloading, reloadTotal: G.reloadTotal,
    scopeK: P.scopeK, aim: P.aim, lastFire: P.lastFire, prompt: game.prompt, menuOpen: menu, questVal: game.questVal, full: game.full,
    skills: SK, focus: focusActive(), board: game.board,
  });
  game.boardT = (game.boardT || 0) - dt;
  if (game.boardT <= 0) { game.boardT = 1; game.board = leaderboard(); }
  if (focusActive() && $('vignette').className === '') $('vignette').className = 'focus';
  if ($('vignette').className === 'hurt') { game.hurtT = (game.hurtT || 0) + dt; if (game.hurtT > 1.2) { game.hurtT = 0; $('vignette').className = ''; } }
  saveT += dt;
  if (saveT > 10) { saveT = 0; save(); }
  renderer.render(scene, camera);
}

let penT = 0;
function refreshPensSoft(dt) { penT += dt; if (penT > 2) { penT = 0; refreshPens(); } }

let menuT = 0;
function menuCamera(dt) {
  menuT += dt;
  const a = menuT * 0.06;
  // slow orbit over the ranch, the rival ranches and the start of the wilds
  camera.position.set(Math.sin(a) * 58, 32, -45 + Math.cos(a) * 58);
  camera.lookAt(0, 4, -30);
  updateCritters(dt, menuT, new THREE.Vector3(0, 0, -999), false, camera.position);
  updateBase(dt, menuT, true, P.pos);
  updateRivals(dt, menuT);
  updateWorld(dt, menuT, new THREE.Vector3(0, 4, 0), scene);
  updateFx(dt);
  tickMaterials(menuT);
  P.avatar.root.position.copy(P.pos); P.avatar.root.rotation.y = Math.PI * 0.85;
}

boot();
