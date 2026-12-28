import * as THREE from '../vendor/three.module.min.js';
import { S, bus, save, wipe, incomePerSec, incomeMult, palIncome, palPerkValue, palById, penCount, penOf, placeBest, sellPal,
  buyUpgrade, buyRifle, canRebirth, doRebirth, carryCap, mutOf, speciesRarity, indexBonus, rifleStats, buyFarmTier, buySkill } from './state.js';
import { FARM_TIERS, SKILLS, SKILL_MAX, skillCost } from './config.js';
import { RARITIES, RARITY_INDEX, SPECIES, SPECIES_BY_ID, RIFLES, UPGRADES, upgradeCost, rebirthCost, rebirthMult, ZONES, QUESTS, PERKS, MUTATIONS, GIFT_INTERVAL, GAME_TITLE } from './config.js';
import { makeCritterModel, tickMaterials } from './models.js';
import { fmt, fmtTime, clamp } from './util.js';
import { sfx, applyVolumes } from './audio.js';
import { CINE, skip as skipCine } from './cine.js';

const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const UI = { menu: null, tab: null, popup: false, selPal: null };
// extra menus and tabs other modules add (live.js: Daily menu, pal fusion)
export const menuHooks = { menus: {}, palTabs: {} };
let camera;

// ---------- pal portraits (rendered once, cached as images) ----------
let pr = null;
const portraitCache = new Map();
let prFailed = false;
const FALLBACK_PIC = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><rect x='2' y='2' width='6' height='6' rx='1' fill='#fff' opacity='.5'/></svg>");
export function portrait(spId, mut = 'normal') {
  const key = spId + ':' + mut;
  if (portraitCache.has(key)) return portraitCache.get(key);
  if (prFailed) return FALLBACK_PIC;
  try { return renderPortrait(spId, mut, key); } catch (e) { prFailed = true; return FALLBACK_PIC; }
}
function renderPortrait(spId, mut, key) {
  if (!pr) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(160, 160, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7ab0, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 1.8); d.position.set(3, 5, 6); scene.add(d);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    pr = { renderer, scene, cam };
  }
  const sp = SPECIES_BY_ID[spId];
  const m = makeCritterModel(sp, mut, false);
  m.root.scale.setScalar(1);
  const h = m.height / sp.size, r = m.radius / sp.size;
  const size = Math.max(h, r * 2) * 1.05;
  m.root.rotation.y = 0.6;
  pr.scene.add(m.root);
  tickMaterials(1.3);
  const dist = size / (2 * Math.tan(15 * Math.PI / 180)) + 0.5;
  pr.cam.position.set(0, h * 0.55 + size * 0.15, dist);
  pr.cam.lookAt(0, h * 0.45, 0);
  pr.renderer.render(pr.scene, pr.cam);
  const url = pr.renderer.domElement.toDataURL('image/png');
  pr.scene.remove(m.root);
  portraitCache.set(key, url);
  return url;
}

// ---------- toasts / banners / floats ----------
export function toast(text, cls = '', time = 2.6) {
  const el = document.createElement('div');
  el.className = 'toast ' + cls; el.innerHTML = text;
  const box = $('toasts');
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, time * 1000);
}
let bannerT = null;
export function banner(text, sub = '', color = '#fff') {
  const el = $('banner');
  el.classList.remove('on'); void el.offsetWidth;
  el.innerHTML = `<span style="color:${color}">${text}</span>${sub ? `<small>${sub}</small>` : ''}`;
  el.classList.add('on');
  clearTimeout(bannerT); bannerT = setTimeout(() => el.classList.remove('on'), 2700);
}
let zoneT = null;
export function zoneBanner(name, sub) {
  const el = $('zonebanner');
  el.innerHTML = esc(name) + (sub ? `<small>${esc(sub)}</small>` : '');
  el.classList.add('on');
  clearTimeout(zoneT); zoneT = setTimeout(() => el.classList.remove('on'), 2600);
}
const floats = [];
const _v = new THREE.Vector3();
function addFloat(pos, text, cls) {
  const el = document.createElement('div');
  el.className = 'float ' + cls; el.textContent = text;
  $('floats').appendChild(el);
  floats.push({ pos: pos.clone(), el, life: 1.1, vx: (Math.random() - 0.5) * 30 });
  if (floats.length > 30) { const f = floats.shift(); f.el.remove(); }
}
function updateFloats(dt) {
  const w = innerWidth, h = innerHeight;
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.life -= dt;
    if (f.life <= 0) { f.el.remove(); floats.splice(i, 1); continue; }
    f.pos.y += dt * 2.2;
    _v.copy(f.pos).project(camera);
    if (_v.z > 1) { f.el.style.display = 'none'; continue; }
    f.el.style.display = '';
    const k = 1.1 - f.life;
    f.el.style.left = ((_v.x + 1) / 2 * w + f.vx * k) + 'px';
    f.el.style.top = ((1 - _v.y) / 2 * h) + 'px';
    f.el.style.opacity = Math.min(1, f.life * 2.5);
    f.el.style.transform = `translate(-50%,-50%) scale(${k < 0.12 ? 1 + (0.12 - k) * 6 : 1})`;
  }
}

// ---------- HUD ----------
let carryKey = '', ammoKey = '', lastCoins = -1, shownCoins = -1, bumpT = 0;
// coins burst from the middle of the screen and fly into the counter
function coinFly(n) {
  const layer = $('coinfly'), ico = document.querySelector('.pill.coins .ico');
  if (!layer || !ico || !ico.getBoundingClientRect) return;
  const r = ico.getBoundingClientRect(), tx = r.left + r.width / 2, ty = r.top + r.height / 2;
  const cx = innerWidth / 2, cy = innerHeight / 2;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70;
    const sx = cx + Math.cos(a) * d, sy = cy + Math.sin(a) * d * 0.7;
    el.style.left = cx + 'px'; el.style.top = cy + 'px'; el.style.transform = 'scale(.3)';
    layer.appendChild(el);
    const delay = i * 55;
    if (el.animate) {
      const anim = el.animate([
        { left: cx + 'px', top: cy + 'px', transform: 'scale(.3) rotate(0deg)', opacity: 0 },
        { left: sx + 'px', top: sy + 'px', transform: 'scale(1.15) rotate(90deg)', opacity: 1, offset: 0.3 },
        { left: tx + 'px', top: ty + 'px', transform: 'scale(.7) rotate(300deg)', opacity: 1 }
      ], { duration: 720, delay, easing: 'cubic-bezier(.5,0,.75,.2)', fill: 'forwards' });
      anim.onfinish = () => { el.remove(); bumpCoins(); sfx.coin(); };
    } else setTimeout(() => el.remove(), 800 + delay);
  }
}
function bumpCoins() {
  const el = document.querySelector('.pill.coins'); if (!el) return;
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}
export function initUI(cam) {
  camera = cam;
  bus.on('floatText', (p, t, c) => addFloat(p, t, c));
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { sfx.click(); openMenu(b.dataset.open); }));
  $('mclose').addEventListener('click', () => { sfx.click(); closeMenu(); });
  $('modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeMenu(); });
  $('pausebtn').addEventListener('click', () => { sfx.click(); openMenu('pause'); });
  $('giftbtn').addEventListener('click', () => bus.emit('ui:gift'));
  $('boostbtn').addEventListener('click', () => bus.emit('ui:boost'));
  $('prompt').addEventListener('click', () => bus.emit('ui:interact'));
  $('b-act').addEventListener('click', () => bus.emit('ui:interact'));
  bus.on('scopeBtn', on => $('b-scope').classList.toggle('on', on));
  const sk = $('cineSkip'); if (sk) sk.addEventListener('click', e => { e.stopPropagation(); skipCine(); });
  bus.on('coinFly', n => coinFly(n));
  initSkillBar(); initChat();
  if (document.body.classList.contains('touch')) { const ch = $('chat'); if (ch) ch.classList.add('min'); }
  const ro = $('rotok'); if (ro) ro.addEventListener('click', e => { e.stopPropagation(); sfx.click(); rotOk = true; $('rotate').classList.add('hidden'); });
  const ls = $('lstats'); if (ls) { if (document.body.classList.contains('touch')) ls.classList.add('min'); ls.addEventListener('click', () => ls.classList.toggle('min')); }
  const wb = $('warpbtn'); if (wb) wb.addEventListener('click', () => { sfx.click(); openMenu('warp'); });
  document.addEventListener('mouseover', e => { if (e.target.closest && e.target.closest('.btn,.side,.tab,.big')) { const t = e.target.closest('.btn,.side,.tab,.big'); if (t !== lastHover) { lastHover = t; sfx.hover(); } } });
}
let lastHover = null;
let rotOk = false;

export function updateHUD(dt, g) {
  // coins
  const c = Math.floor(S.coins);
  // the counter rolls up toward the real value instead of jumping
  if (shownCoins < 0 || c < shownCoins) shownCoins = c;
  else if (shownCoins < c) shownCoins = Math.min(c, shownCoins + Math.max(1, (c - shownCoins) * Math.min(1, dt * 7)));
  const sc = Math.floor(shownCoins);
  if (sc !== lastCoins) {
    $('coins').textContent = fmt(sc);
    if (lastCoins >= 0 && sc > lastCoins && (bumpT -= dt) <= 0) { bumpT = 0.12; bumpCoins(); }
    lastCoins = sc;
  }
  bumpT -= dt;
  document.body.classList.toggle('cine', !!(CINE.track && CINE.letter > 0.05));
  if (document.body.classList.contains('touch')) {
    // phones: Roblox-style layout is built for landscape, so nudge portrait players once
    const tall = window.innerHeight > window.innerWidth;
    document.body.classList.toggle('playing', !g.menuOpen);
    const rt = $('rotate'); if (rt) rt.classList.toggle('hidden', !tall || rotOk || !!g.menuOpen);
  }
  $('income').textContent = '+' + fmt(incomePerSec()) + '/s';
  $('bank').textContent = fmt(Math.floor(S.bank));
  $('bankpill').style.display = S.bank >= 1 ? '' : 'none';
  const m = incomeMult();
  $('multpill').textContent = m > 1.001 ? `Income x${m.toFixed(2)}${S.rebirths ? '  ·  Rebirth ' + S.rebirths : ''}` : '';
  // storm
  const st = $('storm');
  if (g.storm.phase === 'sweep') { st.className = 'pill storm active'; $('stormtxt').textContent = g.inShelter ? 'Storm passing... you are safe!' : g.inBase ? 'Glitch Storm sweeping the wilds!' : 'GLITCH STORM! Get to a shelter or base!'; }
  else if (g.storm.t <= 10) { st.className = 'pill storm warn'; $('stormtxt').textContent = `Glitch Storm in ${Math.ceil(g.storm.t)}s! Find shelter!`; }
  else { st.className = 'pill storm'; $('stormtxt').textContent = 'Glitch Storm in ' + fmtTime(g.storm.t); }
  $('vignette').className = g.storm.phase === 'sweep' && !g.inBase && !g.inShelter ? 'storm' : '';
  // carry slots
  const cap = carryCap();
  const ck = cap + ':' + g.carry.map(x => x.sp.id + x.mut).join(',');
  if (ck !== carryKey) {
    const grew = g.carry.length > (carryKey.split(':')[1] || '').split(',').filter(Boolean).length;
    carryKey = ck;
    let html = '';
    for (let i = 0; i < cap; i++) {
      const it = g.carry[i];
      if (it) html += `<div class="slot${grew && i === g.carry.length - 1 ? ' full' : ''}" style="border-color:${it.rar.color};background:${it.rar.color}44"><img src="${portrait(it.sp.id, it.mut)}"><small>${esc(it.sp.name)}</small></div>`;
      else html += `<div class="slot"></div>`;
    }
    $('carry').innerHTML = html;
  }
  // ammo
  const rs = rifleStats();
  const ak = rs.id + ':' + g.ammo + ':' + rs.mag;
  if (ak !== ammoKey) {
    ammoKey = ak;
    $('riflename').textContent = rs.name;
    let h = '';
    for (let i = 0; i < rs.mag; i++) h += `<i class="${i < g.ammo ? '' : 'used'}" style="${i < g.ammo ? 'background:#' + rs.dart.toString(16).padStart(6, '0') : ''}"></i>`;
    $('darts').innerHTML = h;
  }
  const rb = $('reloadbar').parentElement;
  rb.classList.toggle('on', g.reloading > 0);
  if (g.reloading > 0) $('reloadbar').style.width = (100 * (1 - g.reloading / g.reloadTotal)) + '%';
  // scope & crosshair
  $('scope').classList.toggle('on', g.scopeK > 0.85);
  $('zoomtxt').textContent = 'x' + RIFLES[S.rifle].zoom;
  $('crosshair').style.display = g.scopeK > 0.85 || g.menuOpen ? 'none' : '';
  const ch = $('crosshair');
  ch.classList.toggle('target', !!g.aim.critter);
  ch.classList.toggle('head', g.aim.part === 'head');
  ch.classList.toggle('kick', performance.now() / 1000 - g.lastFire < 0.08);
  // target panel
  const tp = $('target');
  const c2 = g.aim.critter;
  if (c2 && !c2.hidden && c2.alive) {
    tp.classList.add('on');
    const mut = mutOf(c2.mut);
    const pct = c2.tame / c2.tameMax;
    const key = c2.sp.id + c2.mut;
    if (tp._k !== key) {
      tp._k = key;
      tp.innerHTML = `<div class="tn" style="color:${mut.id !== 'normal' ? mut.color : '#fff'}">${mut.name ? esc(mut.name) + ' ' : ''}${esc(c2.sp.name)}</div>
        <div class="tr" style="color:${c2.rar.color}">${c2.rar.name}${c2.traits.has('armored') ? ' · Armored: aim for the head' : ''}</div>
        <div class="bar"><i></i></div><div class="tinfo"></div>`;
    }
    tp.querySelector('.bar i').style.width = (pct * 100).toFixed(1) + '%';
    const shots = Math.ceil((c2.tameMax - c2.tame) / rs.dmg);
    tp.querySelector('.tinfo').textContent = `Tame ${Math.floor(pct * 100)}% · ~${shots} body hit${shots === 1 ? '' : 's'} left · ${Math.round(g.aim.dist)}m${g.full ? ' · BACKPACK FULL' : ''}`;
  } else { tp.classList.remove('on'); tp._k = null; }
  // prompt
  const pe = $('prompt'), act = $('b-act');
  if (g.prompt && !g.menuOpen) {
    pe.className = 'on' + (g.prompt.ok === false ? ' no' : '');
    const html = `<kbd>E</kbd>${esc(g.prompt.text)}`;
    if (pe._h !== html) { pe._h = html; pe.innerHTML = html; }
    act.classList.remove('hidden');
  } else { pe.className = ''; act.classList.add('hidden'); }
  // gift & boost
  const gl = GIFT_INTERVAL - S.giftTimer;
  $('giftbtn').classList.toggle('ready', gl <= 0);
  $('gifttxt').textContent = gl <= 0 ? 'Claim!' : fmtTime(gl);
  $('boostbtn').classList.toggle('on', S.boostLeft > 0);
  $('boosttxt').textContent = S.boostLeft > 0 ? fmtTime(S.boostLeft) : 'x2 Cash';
  // quest
  updateQuestPanel(g.questVal);
  // badges
  document.querySelector('[data-open=rebirth]').classList.toggle('badge', canRebirth());
  if (g.skills) updateSkillBar(g.skills);
  if (g.board) updateBoard(g.board);
  updateChat(dt);
  updateFloats(dt);
}

// ---------- skill bar (keys 1-5, tap on phones) ----------
const SKILL_ICON = {
  dash: '<path d="M4 6l7 6-7 6M12 6l7 6-7 6" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>',
  focus: '<circle cx="12" cy="13" r="8" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M12 8v5l3 2M9 2h6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
  net: '<path d="M4 4l16 16M20 4L4 20M12 2v20M2 12h20" stroke="#fff" stroke-width="2" /><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="#fff" stroke-width="2.6"/>',
  pulse: '<circle cx="12" cy="12" r="2.5" fill="#fff"/><circle cx="12" cy="12" r="6" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="12" cy="12" r="10" fill="none" stroke="#fff" stroke-width="2.2" stroke-dasharray="4 3"/>',
  volley: '<path d="M3 21L14 10M7 21L18 10M11 21L21 11" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M14 10l-1 4 4-1zM18 10l-1 4 4-1z" fill="#fff"/>',
};
function initSkillBar() {
  const bar = $('skillbar'); if (!bar) return;
  bar.innerHTML = SKILLS.map(k => `<button class="skb locked" data-sk="${k.id}" style="--c:${k.color}" aria-label="${k.name}">
    <svg viewBox="0 0 24 24">${SKILL_ICON[k.id]}</svg><kbd>${k.key}</kbd><i class="cd"></i><b class="cdt"></b><span class="lk"></span></button>`).join('');
  bar.querySelectorAll('.skb').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); bus.emit('ui:skill', b.dataset.sk); }));
}
const skState = {};
function updateSkillBar(SK) {
  const bar = $('skillbar'); if (!bar) return;
  for (const b of bar.children) {
    const id = b.dataset.sk, k = SKILLS.find(x => x.id === id), l = S.skills[id] || 0;
    const cd = SK.cd[id] || 0, max = Math.max(0.01, k.cd(Math.max(1, l)));
    const st = (l > 0 ? 1 : 0) + ':' + Math.ceil(cd * 10);
    if (skState[id] === st) continue;
    skState[id] = st;
    b.classList.toggle('locked', l <= 0);
    b.classList.toggle('ready', l > 0 && cd <= 0);
    b.style.setProperty('--p', l > 0 && cd > 0 ? (cd / max * 100).toFixed(1) + '%' : '0%');
    b.querySelector('.cdt').textContent = l > 0 && cd > 0 ? Math.ceil(cd) : '';
    b.title = l > 0 ? `${k.name} Lv${l}: ${k.desc}` : `${k.name}: locked, buy in Shop > Skills`;
  }
}

// ---------- leaderboard (you + AI rivals) ----------
let boardKey = '';
function updateBoard(rows) {
  const el = $('lsrows'); if (!el) return;
  const key = rows.map(r => r.name + Math.round(r.score) + r.tamed + (r.badge || '')).join('|');
  if (key === boardKey) return;
  boardKey = key;
  el.innerHTML = rows.map((r, i) => `<div class="lr${r.you ? ' you' : ''}"><span class="me"><em>${i + 1}</em><i style="background:${r.color}"></i>${esc(r.name)}${r.badge ? `<s class="lbadge ${r.badge}" title="League ${r.badge}">★</s>` : ''}${r.sharp ? '<u>PRO</u>' : r.you ? '' : '<u class="ai">AI</u>'}</span><b>${fmt(r.score)}/s</b><b>${fmt(r.tamed)}</b></div>`).join('');
}

// ---------- chat (rivals talk, system news) ----------
const chatLines = [];
function initChat() {
  bus.on('chat', m => {
    const el = $('chatlog'); if (!el) return;
    const d = document.createElement('div');
    d.className = 'cl' + (m.kind ? ' ' + m.kind : '');
    d.innerHTML = m.name ? `<b style="color:${m.color}">[${esc(m.name)}]:</b> ${m.html}` : `<b style="color:${m.color}">[Server]:</b> ${m.html}`;
    el.appendChild(d); chatLines.push({ d, t: 0 });
    while (chatLines.length > 6) chatLines.shift().d.remove();
    $('chat').classList.add('fresh');
  });
  const tg = $('chattoggle'); if (tg) tg.addEventListener('click', e => { e.stopPropagation(); $('chat').classList.toggle('min'); });
}
let chatT = 0;
function updateChat(dt) {
  chatT += dt;
  for (const l of chatLines) { l.t += dt; l.d.classList.toggle('old', l.t > 16); }
  const c = $('chat'); if (c && chatLines.length && chatLines[chatLines.length - 1].t > 16) c.classList.remove('fresh');
}

let qKey = '';
function updateQuestPanel(val) {
  const q = QUESTS[S.quest];
  if (!q) { if (qKey !== 'done') { qKey = 'done'; $('qnum').textContent = ''; $('qtext').textContent = 'All quests done! Rebirth to grow even faster.'; $('qbar').style.width = '100%'; $('qreward').textContent = ''; } return; }
  const k = S.quest + ':' + val;
  if (k === qKey) return;
  qKey = k;
  $('qnum').textContent = `${S.quest + 1}/${QUESTS.length}`;
  const touchy = document.body.classList.contains('touch');
  $('qtext').textContent = touchy && q.mobile ? q.mobile : q.text;
  $('qbar').style.width = clamp(val / q.goal, 0, 1) * 100 + '%';
  $('qreward').textContent = (q.goal > 1 ? `${Math.min(val, q.goal)}/${q.goal}` : '') + (q.reward ? `${q.goal > 1 ? ' · ' : ''}Reward: ${fmt(q.reward)} coins` : '');
}
export function questDone() { const q = $('quest'); q.classList.remove('done'); void q.offsetWidth; q.classList.add('done'); }

export function hitmarker(head) {
  const h = $('hitmark');
  h.className = head ? 'head' : ''; void h.offsetWidth; h.className = 'on' + (head ? ' head' : '');
}

// ---------- menus ----------
export function isMenuOpen() { return !!UI.menu || UI.popup; }
export function openMenu(name, tab) {
  if (!UI.menu) sfx.open();
  UI.menu = name; UI.tab = tab || UI.tab;
  $('modal').classList.remove('hidden');
  render();
  bus.emit('menu', true);
}
export function closeMenu() {
  if (!UI.menu) return;
  sfx.close();
  UI.menu = null; UI.selPal = null;
  $('modal').classList.add('hidden');
  bus.emit('menu', false);
}
export function refreshMenu() { if (UI.menu) render(); }

export function setTabs(tabs, cur) {
  $('mtabs').innerHTML = tabs.map(([id, label]) => `<button class="tab${id === cur ? ' on' : ''}" data-tab="${id}">${label}</button>`).join('');
  $('mtabs').querySelectorAll('.tab').forEach(b => b.onclick = () => { sfx.click(); UI.tab = b.dataset.tab; render(); });
}
export function body(html) { $('mbody').innerHTML = html; return $('mbody'); }
const coinIco = '<span class="ico coin"></span>';
export function act(root, sel, fn) { root.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => { e.stopPropagation(); fn(el, e); })); }

function render() {
  const m = UI.menu;
  const titles = { shop: 'Shop', pals: 'My Pals', index: 'Pal Index', rebirth: 'Rebirth', settings: 'Settings', pause: 'Paused', help: 'How to Play', credits: 'Credits', warp: 'Warp Stones' };
  const hook = menuHooks.menus[m];
  $('mtitle').textContent = hook ? hook.title : titles[m] || '';
  const win = $('modal').querySelector('.win'); if (win) win.dataset.menu = m;
  $('mtabs').innerHTML = '';
  if (hook) { hook.render(); return; }
  ({ shop: renderShop, pals: renderPals, index: renderIndex, rebirth: renderRebirth, settings: renderSettings, pause: renderPause, help: renderHelp, credits: renderCredits, warp: renderWarp })[m]();
}

function renderShop() {
  if (!['rifles', 'gear', 'skills', 'farm'].includes(UI.tab)) UI.tab = 'rifles';
  setTabs([['rifles', 'Rifles'], ['skills', 'Skills'], ['farm', 'Ranch'], ['gear', 'Gear']], UI.tab);
  if (UI.tab === 'skills') return renderSkills();
  if (UI.tab === 'farm') return renderFarm();
  if (UI.tab === 'rifles') {
    const root = body(`<div class="grid">${RIFLES.map((r, i) => {
      const owned = S.rifles[i], eq = S.rifle === i, prevOwned = i === 0 || S.rifles[i - 1];
      const btn = eq ? `<button class="btn grey" disabled>Equipped</button>` : owned ? `<button class="btn blue" data-r="${i}">Equip</button>`
        : !prevOwned ? `<button class="btn grey" disabled>Buy previous first</button>`
        : `<button class="btn${S.coins >= r.cost ? '' : ' grey'}" data-r="${i}">${coinIco} ${fmt(r.cost)}</button>`;
      return `<div class="card${eq ? ' equipped' : owned ? ' owned' : ''}${!owned && !prevOwned ? ' locked' : ''}">
        <h3 style="color:#${r.dart.toString(16).padStart(6, '0')}">${r.name}</h3>
        <div class="stat">Tame power: ${r.dmg}</div><div class="stat">Darts: ${r.mag} · Zoom: x${r.zoom}</div>
        <div class="desc">Fire rate ${(1 / r.fire).toFixed(1)}/s · Dart speed ${r.speed}</div>${btn}</div>`;
    }).join('')}</div>`);
    act(root, '[data-r]', el => {
      const i = +el.dataset.r;
      if (buyRifle(i)) { sfx.buy(); toast(`Equipped <b>${RIFLES[i].name}</b>`, 'good'); }
      else { sfx.deny(); toast('Not enough coins', 'bad'); }
      render();
    });
  } else {
    const root = body(`<div class="grid">${Object.entries(UPGRADES).map(([k, u]) => {
      const lvl = S.up[k], maxed = lvl >= u.max, cost = upgradeCost(k, lvl);
      let bar = ''; for (let i = 0; i < u.max; i++) bar += `<i class="${i < lvl ? 'on' : ''}"></i>`;
      return `<div class="card"><h3>${u.name}</h3><div class="desc">${u.desc}</div>
        <div class="stat">Now: ${u.fmt(u.value(lvl))}${maxed ? '' : ` → <span style="color:#7dff9a">${u.fmt(u.value(lvl + 1))}</span>`}</div>
        <div class="lvlbar">${bar}</div>
        ${maxed ? `<button class="btn grey" disabled>MAX</button>` : `<button class="btn${S.coins >= cost ? '' : ' grey'}" data-u="${k}">${coinIco} ${fmt(cost)}</button>`}</div>`;
    }).join('')}</div>`);
    act(root, '[data-u]', el => {
      if (buyUpgrade(el.dataset.u)) { sfx.buy(); toast(`${UPGRADES[el.dataset.u].name} upgraded!`, 'good'); }
      else { sfx.deny(); toast('Not enough coins', 'bad'); }
      render();
    });
  }
}

const hex = n => '#' + n.toString(16).padStart(6, '0');
function renderSkills() {
  const root = body(`<p class="note">Skills are on keys <kbd>1</kbd>-<kbd>5</kbd> (or the round buttons on screen). Each level makes them stronger and recharge faster.</p><div class="grid">${SKILLS.map(k => {
    const l = S.skills[k.id] || 0, maxed = l >= SKILL_MAX, cost = skillCost(k.id, l);
    let bar = ''; for (let i = 0; i < SKILL_MAX; i++) bar += `<i class="${i < l ? 'on' : ''}"></i>`;
    const now = l > 0 ? `${k.unit(k.power(l))} · ${k.cd(l)}s recharge` : 'Not learned yet';
    const next = maxed ? '' : ` → <span style="color:#7dff9a">${k.unit(k.power(l + 1))} · ${k.cd(l + 1)}s</span>`;
    return `<div class="card skc" style="--c:${k.color}"><div class="skico"><svg viewBox="0 0 24 24">${SKILL_ICON[k.id]}</svg><kbd>${k.key}</kbd></div>
      <h3 style="color:${k.color}">${k.name}</h3><div class="desc">${k.desc}</div>
      <div class="stat">${now}${next}</div><div class="lvlbar">${bar}</div>
      ${maxed ? `<button class="btn grey" disabled>MAX</button>` : `<button class="btn${S.coins >= cost ? '' : ' grey'}" data-s="${k.id}">${coinIco} ${fmt(cost)}${l ? '' : ' · Learn'}</button>`}</div>`;
  }).join('')}</div>`);
  act(root, '[data-s]', el => {
    const k = SKILLS.find(x => x.id === el.dataset.s);
    if (buySkill(k.id)) toast(`<b style="color:${k.color}">${k.name}</b> is now level ${S.skills[k.id]}! Press ${k.key} to use it.`, 'good');
    else { sfx.deny(); toast('Not enough coins', 'bad'); }
    render();
  });
}
function renderFarm() {
  const cur = S.farmTier;
  const root = body(`<p class="note">Your ranch has <b>10 big pens</b>, one pal each, and it is yours alone. Upgrading the ranch rebuilds it in a fancier style and multiplies the coins every pen earns.</p><div class="grid">${FARM_TIERS.map((T, i) => {
    const owned = i <= cur, isCur = i === cur, next = i === cur + 1;
    const btn = isCur ? `<button class="btn grey" disabled>Your ranch</button>` : owned ? `<button class="btn grey" disabled>Owned</button>`
      : next ? `<button class="btn${S.coins >= T.cost ? '' : ' grey'}" data-f="${i}">${coinIco} ${fmt(T.cost)}</button>` : `<button class="btn grey" disabled>Buy ${FARM_TIERS[i - 1].name} first</button>`;
    return `<div class="card farmc${isCur ? ' equipped' : owned ? ' owned' : !next ? ' locked' : ''}">
      <div class="swatch" style="background:linear-gradient(135deg, ${hex(T.floor)} 0 45%, ${hex(T.fence)} 45% 70%, ${hex(T.trim)} 70%)${T.glow ? `;box-shadow:0 0 14px ${hex(T.glow)}` : ''}"></div>
      <h3 style="color:${hex(T.trim)}">${T.name}</h3>
      <div class="stat">Pen income x${T.mult}</div><div class="desc">${['Simple wooden fences', 'Stone walls and a tidy yard', 'Gold trim and lanterns', 'Glowing crystal posts', 'Celestial lights and halos', 'Orbiting cosmic sparks'][i] || ''}</div>${btn}</div>`;
  }).join('')}</div>`);
  act(root, '[data-f]', () => {
    if (!buyFarmTier()) { sfx.deny(); toast('Not enough coins', 'bad'); }
    render();
  });
}
function renderWarp() {
  const opts = [{ zone: -1, name: 'Home Ranch', tip: 'Safe from the storm', color: '#7cc95a' }]
    .concat(ZONES.map((z, k) => ({ zone: k, name: z.name, tip: z.tip, color: hex(z.skyTop || 0x88ccff), locked: k >= S.zones })));
  const root = body(`<p class="note">Warp Stones stand at your ranch and at the entrance of every zone. Travel to any zone you have unlocked.</p><div class="grid warps">${opts.map(o => `<div class="card warpc${o.locked ? ' locked' : ''}">
    <div class="swatch" style="background:linear-gradient(${o.color}, ${o.color}66)"></div>
    <h3>${o.zone >= 0 ? `<small>${o.zone + 1}</small> ` : ''}${esc(o.name)}</h3><div class="desc">${o.locked ? 'Locked: unlock it at its gate' : esc(o.tip)}</div>
    ${o.locked ? `<button class="btn grey" disabled>Locked</button>` : `<button class="btn blue" data-w="${o.zone}">Travel</button>`}</div>`).join('')}</div>`);
  act(root, '[data-w]', el => bus.emit('ui:warp', +el.dataset.w));
}

export function palCard(p, extraCls = '') {
  const sp = SPECIES_BY_ID[p.sp], r = speciesRarity(sp), mut = mutOf(p.mut);
  const inPen = penOf(p.uid) >= 0, bud = S.buddy === p.uid;
  return `<div class="pal ${extraCls}${UI.selPal === p.uid ? ' sel' : ''}" data-uid="${p.uid}" style="background:${r.color}33;border-color:${r.color}">
    ${inPen ? '<span class="tagl pen">PEN</span>' : ''}${bud ? '<span class="tagl bud">BUDDY</span>' : ''}<span class="lv">Lv${p.lvl}</span>
    <img src="${portrait(p.sp, p.mut)}" alt="">
    <div class="pn" style="color:${mut.id !== 'normal' ? mut.color : '#fff'}">${mut.name ? mut.name + ' ' : ''}${esc(sp.name)}</div>
    <div class="pi">+${fmt(palIncome(p) * incomeMult())}/s</div></div>`;
}

function renderPals() {
  const extra = Object.entries(menuHooks.palTabs);
  if (extra.length) {
    const tabs = [['list', 'My Pals'], ...extra.map(([id, t]) => [id, t.label])];
    if (!tabs.some(t => t[0] === UI.tab)) UI.tab = 'list';
    setTabs(tabs, UI.tab);
    if (UI.tab !== 'list') { menuHooks.palTabs[UI.tab].render(); return; }
  }
  const sorted = [...S.pals].sort((a, b) => palIncome(b) - palIncome(a));
  const n = penCount();
  const used = S.pens.slice(0, n).filter(Boolean).length;
  let det = '';
  const p = UI.selPal && palById(UI.selPal);
  if (p) {
    const sp = SPECIES_BY_ID[p.sp], r = speciesRarity(sp), mut = mutOf(p.mut), perk = PERKS[sp.perk];
    const inPen = penOf(p.uid) >= 0, bud = S.buddy === p.uid;
    det = `<div class="detail"><img src="${portrait(p.sp, p.mut)}" alt="">
      <div class="info"><h3 style="color:${r.color}">${mut.name ? mut.name + ' ' : ''}${esc(sp.name)}</h3>
      <div class="stat">${r.name} · Level ${p.lvl}/25 ${mut.id !== 'normal' ? `· ${mut.name} x${mut.mult} income` : ''}</div>
      <div class="stat" style="color:#7dff9a">Earns ${fmt(palIncome(p) * incomeMult())} coins/s in a pen</div>
      <div class="stat" style="color:#ffb35a">Buddy perk: ${perk.name} +${Math.round(palPerkValue(p) * 100)}% ${perk.desc}</div>
      <div class="desc">${esc(sp.blurb || '')} Tame duplicates to level it up.</div></div>
      <div class="acts">
        <button class="btn${inPen ? ' grey' : ''}" data-a="pen">${inPen ? 'Take out of pen' : 'Put in pen'}</button>
        <button class="btn gold" data-a="bud">${bud ? 'Unset buddy' : 'Make buddy'}</button>
        <button class="btn red" data-a="sell">Release (+${fmt(Math.round(r.sell * mut.mult * p.lvl))})</button>
      </div></div>`;
  }
  const root = body(`<div class="rowsp"><div class="stat">Pens used: <b>${used}/${n}</b> · Total income: <b style="color:#7dff9a">${fmt(incomePerSec())}/s</b></div>
    <div class="row"><button class="btn blue" data-a="best">Place best pals</button></div></div>${det}
    ${sorted.length ? `<div class="pals">${sorted.map(x => palCard(x)).join('')}</div>` : '<p class="help">No pals yet! Head north through the arch, scope in and tame one with your dart rifle.</p>'}`);
  act(root, '.pal', el => { sfx.click(); UI.selPal = +el.dataset.uid === UI.selPal ? null : +el.dataset.uid; render(); });
  act(root, '[data-a]', el => {
    const a = el.dataset.a;
    if (a === 'best') { placeBest(); sfx.buy(); toast('Your best pals are in the pens', 'good'); bus.emit('pensChanged'); }
    if (!p) { render(); return; }
    if (a === 'pen') {
      const i = penOf(p.uid);
      if (i >= 0) { S.pens[i] = null; sfx.click(); }
      else {
        let free = -1; for (let k = 0; k < n; k++) if (!S.pens[k]) { free = k; break; }
        if (free < 0) { sfx.deny(); toast('All 10 pens are full. Take a pal out first.', 'bad', 3.4); }
        else { S.pens[free] = p.uid; sfx.deposit(); }
      }
      bus.emit('pensChanged');
    } else if (a === 'bud') {
      S.buddy = S.buddy === p.uid ? null : p.uid;
      if (S.buddy) { S.stats.buddySet = 1; toast(`${SPECIES_BY_ID[p.sp].name} is now your buddy!`, 'good'); sfx.level(); }
      bus.emit('buddy');
    } else if (a === 'sell') {
      if (el.dataset.sure) { const v = sellPal(p.uid); UI.selPal = null; sfx.collect(); toast(`Released for ${fmt(v)} coins`, 'gold'); bus.emit('pensChanged'); bus.emit('buddy'); }
      else { el.dataset.sure = 1; el.textContent = 'Tap again to release'; sfx.click(); return; }
    }
    render();
  });
}

function renderIndex() {
  const found = SPECIES.filter(s => S.index[s.id]).length;
  let html = `<div class="rowsp"><div class="stat">Discovered <b>${found}/${SPECIES.length}</b> pals · Index bonus: <b style="color:#7dff9a">+${Math.round((indexBonus() - 1) * 100)}% income</b></div></div>
    <p class="help" style="margin:4px 0 8px;font-size:14px;color:#d8d0ff">Find every pal of a rarity to earn +5% income forever. Dots show which mutations you've tamed.</p>`;
  for (const r of RARITIES) {
    const list = SPECIES.filter(s => s.rarity === r.id);
    const got = list.filter(s => S.index[s.id]).length;
    html += `<div class="tier"><b style="color:${r.color}">${r.name}</b> ${got}/${list.length}${got === list.length ? ' <span style="color:#7dff9a">✓ +5%</span>' : ''}</div><div class="pals">`;
    for (const s of list) {
      const e = S.index[s.id];
      html += `<div class="pal${e ? '' : ' unknown'}" style="border-color:${e ? r.color : '#120d24'};background:${e ? r.color + '33' : '#2a2350'}">
        <img src="${portrait(s.id, 'normal')}" alt=""><div class="pn">${e ? esc(s.name) : '???'}</div>
        <div class="mutdots">${MUTATIONS.map(m => `<i class="${m.id}${e && e.muts[m.id] ? ' on' : ''}"></i>`).join('')}</div>
        <div class="pi" style="color:#d8d0ff">${e ? `Tamed ${e.n}` : s.zone >= 0 ? ZONES[s.zone].name : 'After a storm...'}</div></div>`;
    }
    html += '</div>';
  }
  body(html);
}

function renderRebirth() {
  const cost = rebirthCost(S.rebirths);
  const ok = canRebirth();
  const root = body(`<div class="pop" style="margin:0 auto">
    <p>Rebirth resets your coins, rifles, gear and unlocked zones, but you <b>keep all your pals</b>, your ranch, your skills and your pens.</p>
    <div class="card" style="text-align:left">
      <div class="stat">Rebirths so far: <b>${S.rebirths}</b></div>
      <div class="stat">Income: <b>x${rebirthMult(S.rebirths).toFixed(1)}</b> → <b style="color:#7dff9a">x${rebirthMult(S.rebirths + 1).toFixed(1)}</b></div>
      <div class="stat">Run speed: <b>+${S.rebirths * 5}%</b> → <b style="color:#7dff9a">+${(S.rebirths + 1) * 5}%</b></div>
      <div class="bar" style="margin-top:6px"><i style="width:${clamp(S.coins / cost, 0, 1) * 100}%"></i></div>
      <div class="stat">${fmt(S.coins)} / ${fmt(cost)} coins</div>
    </div>
    <div class="btns" style="margin-top:12px"><button class="btn purple" ${ok ? '' : 'disabled'} data-a="rb">${ok ? 'REBIRTH NOW' : 'Need ' + fmt(cost - S.coins) + ' more'}</button></div></div>`);
  act(root, '[data-a=rb]', el => {
    if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Tap again to confirm'; sfx.click(); return; }
    if (doRebirth()) { closeMenu(); bus.emit('rebirthed'); }
  });
}

function renderSettings() {
  const s = S.settings;
  const root = body(`
    <div class="setting">Master volume<input type="range" min="0" max="1" step="0.05" value="${s.master}" data-k="master"></div>
    <div class="setting">Music<input type="range" min="0" max="1" step="0.05" value="${s.music}" data-k="music"></div>
    <div class="setting">Sound effects<input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-k="sfx"></div>
    <div class="setting">Look sensitivity<input type="range" min="0.2" max="3" step="0.05" value="${s.sens}" data-k="sens"></div>
    <div class="setting">Invert look up/down<button class="toggle${s.invertY ? ' on' : ''}" data-t="invertY"></button></div>
    <div class="setting">Auto-place new pals in pens<button class="toggle${s.autoPlace ? ' on' : ''}" data-t="autoPlace"></button></div>
    <div class="setting">Graphics quality<select data-k="quality">${['auto', 'low', 'medium', 'high'].map(q => `<option${q === s.quality ? ' selected' : ''}>${q}</option>`).join('')}</select></div>
    <div class="setting">Show FPS<button class="toggle${s.showFps ? ' on' : ''}" data-t="showFps"></button></div>
    <div class="setting">Kill cams<button class="toggle${s.killCam !== false ? ' on' : ''}" data-t="killCam"></button></div>
    <div class="setting">Save kill cam clips<button class="toggle${s.clips !== false ? ' on' : ''}" data-t="clips"></button></div>
    <div class="setting">Reset all progress<button class="btn red" data-a="wipe">Reset</button></div>
    <p class="help" style="font-size:13px;color:#b8b0e0">Graphics quality changes apply after a reload. Progress saves automatically on this device.</p>`);
  root.querySelectorAll('input[type=range]').forEach(el => el.addEventListener('input', () => { s[el.dataset.k] = +el.value; applyVolumes(); }));
  root.querySelectorAll('select').forEach(el => el.addEventListener('change', () => { s[el.dataset.k] = el.value; save(); toast('Reload the page to apply graphics changes'); }));
  act(root, '[data-t]', el => { s[el.dataset.t] = !s[el.dataset.t]; el.classList.toggle('on', s[el.dataset.t]); sfx.click(); });
  act(root, '[data-a=wipe]', el => {
    if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Sure? Tap again'; return; }
    wipe(); location.reload();
  });
}

function renderPause() {
  const root = body(`<div class="pop" style="margin:0 auto"><div class="btns" style="flex-direction:column;align-items:center">
    <button class="btn" style="min-width:240px;font-size:26px" data-a="resume">Resume</button>
    <button class="btn blue" style="min-width:240px" data-a="help">How to play</button>
    <button class="btn grey" style="min-width:240px" data-a="settings">Settings</button>
    <button class="btn grey" style="min-width:240px" data-a="credits">Credits</button></div>
    <p style="font-size:13px;color:#b8b0e0;margin-top:14px">Playtime ${fmtTime(S.playTime)} · ${S.pals.length} pals · ${S.stats.tamed} tamed</p></div>`);
  act(root, '[data-a]', el => { sfx.click(); const a = el.dataset.a; if (a === 'resume') closeMenu(); else { UI.menu = a; render(); } });
}

export const HELP_HTML = `<div class="help">
  <p><b>The loop:</b> head north through the big arch, scope in on a wild pal and fire tame darts until its tame bar fills. It pops into a Pal Cube on your back. Run it home to your base and it starts earning coins in a pen.</p>
  <p><b>Rarities:</b> Common, Uncommon, Rare, Epic, Legendary, Mythic, Gigantic and Secret. Gigantic pals are huge titans found from Frostpeak on. Finish an Epic or rarer pal and a kill cam follows your dart in slow motion (turn it off in Settings).</p>
  <p><b>Aim well:</b> head hits tame twice as fast. Armored pals barely notice body hits. Shy pals run when you get close, so snipe from far away. Their tame bar slowly drains if you stop hitting them.</p>
  <p><b>Glitch Storm:</b> every so often a storm sweeps the wilds from north to south. Hide in a shelter (the striped huts) or get back to base, or you lose the pals you are carrying. Something strange sometimes appears after a storm...</p>
  <p><b>Your ranch:</b> you own one big ranch with 10 pens behind the base. Upgrade it at the board by the gate (or Shop > Ranch) to multiply what every pen earns.</p>
  <p><b>Rivals:</b> four AI tamers hunt the same zones, build their own ranches and climb the leaderboard. Nova is the sharpest: she aims for heads and will snipe a pal you are taming. Finish your tames fast!</p>
  <p><b>Daily:</b> open the Daily button (<kbd>J</kbd>) to claim your login streak (day 7 is an Epic egg), see today's 3 bounties and the weekly league. Every pal you tame scores league points; the top 3 each week win a badge and a dart trail.</p>
  <p><b>Titan Hunt:</b> every 15 minutes a Gigantic pal stomps into your deepest biome for 4 minutes. Tap the green Titan Hunt sign to warp there. The rivals race you for it.</p>
  <p><b>Fusion:</b> in Pals > Fuse, put two pals of the same rarity together for a chance at one of the next rarity. A miss keeps the higher-level pal and makes the next try likelier.</p>
  <p><b>Skills:</b> buy them in Shop > Skills. Rocket Dash, Focus Time (slow pals), Snare Net, Tracker Pulse (see pals through walls) and Dart Volley.</p>
  <p><b>Warp Stones:</b> the glowing stones at your ranch and at each zone entrance let you travel to any unlocked zone.</p>
  <p><b>Grow:</b> step on the green Collect pad to bank your earnings. Buy better rifles and gear at the Shop, unlock new zones at their gates, pick a Buddy for a perk, and Rebirth for a permanent income boost.</p>
  <p class="desk"><b>Controls:</b> <kbd>WASD</kbd> move · <kbd>Mouse</kbd> look · <kbd>Left click</kbd> fire · <kbd>Right click</kbd> hold to scope (<kbd>Q</kbd> toggles) · <kbd>R</kbd> reload · <kbd>Space</kbd> jump · <kbd>E</kbd> interact · <kbd>1</kbd>-<kbd>5</kbd> skills · <kbd>T</kbd> warp · <kbd>B</kbd> shop · <kbd>P</kbd> pals · <kbd>I</kbd> index · <kbd>J</kbd> daily · <kbd>Esc</kbd> pause</p>
  <p class="mob"><b>Touch:</b> put your thumb anywhere on the left side to move with the thumbstick, and drag the right side to look. Bottom right: the arrow jumps, the big red button fires (drag on it to adjust aim), the ring above the jump button scopes and the small button reloads. Your skills sit in a row above them. When a prompt shows, tap it to use it.</p></div>`;
function renderHelp() { body(HELP_HTML); }
export const CREDITS_HTML = `<div class="help"><p><b>${GAME_TITLE}</b>: game design, code, 3D models, textures and music are original, made for this game. All creatures and AI rivals are original designs.</p>
  <p>HUD icons and title art: made by the game's owner with ForgeGUI.</p>
  <p>Sound effects: layered from CC0 packs by Wyzowl (SFX Kit) and Kenney. Storm music: "Battle Theme A" by cynicmusic (CC0).</p>
  <p>3D engine: <b>three.js</b> r170, MIT License, © 2010-2024 three.js authors.</p>
  <p>Fonts: <b>Lilita One</b> by Juan Montoreano and <b>Fredoka</b> by Milena Brandão, both SIL Open Font License 1.1.</p>
  <p>See CREDITS.md in the game folder for the full licence texts.</p></div>`;
function renderCredits() { body(CREDITS_HTML); }

// ---------- popups ----------
export function popup(title, html, buttons) {
  const el = $('popup');
  el.innerHTML = `<div class="win pop"><h2>${title}</h2>${html}<div class="btns">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
  el.classList.remove('hidden');
  if (!UI.popup) sfx.open();
  UI.popup = true; bus.emit('menu', true);
  el.querySelectorAll('[data-i]').forEach(btn => btn.addEventListener('click', async () => {
    sfx.click();
    const b = buttons[+btn.dataset.i];
    btn.disabled = true;
    const keep = b.fn && await b.fn();
    if (keep !== 'keep') closePopup();
    else btn.disabled = false;
  }));
}
export function closePopup() { $('popup').classList.add('hidden'); UI.popup = false; bus.emit('menu', !!UI.menu); }
