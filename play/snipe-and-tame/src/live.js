// ---------------------------------------------------------------------------
// Live features that bring players back day after day:
//   - 7-day login streak with rising rewards (Epic egg on day 7)
//   - 3 daily bounties: pals to tame today, the same for everyone on that day
//   - Titan Hunt: a Gigantic pal stomps in every 15 minutes; rivals race you
//   - Kill cam clips: the last few kill cams are kept as short videos to share
//   - Pal fusion: two pals of one rarity can fuse into one of the next rarity
//   - Weekly rival league: points for every tame, the top 3 win a dart trail
// Everything here is local (saved in S); the date and the clock drive it.
// ---------------------------------------------------------------------------
import { S, bus, save, addCoins, addPal, incomePerSec, startBoost, palById, mutOf, spend } from './state.js';
import { RARITIES, RARITY_INDEX, SPECIES, SPECIES_BY_ID, ZONES } from './config.js';
import { critters, spawn, removeCritter, isZoneActive } from './critters.js';
import { rivals, chat, joinTitan } from './rivals.js';
import { P } from './player.js';
import { UI, menuHooks, toast, banner, popup, openMenu, refreshMenu, isMenuOpen, portrait, setTabs, body, act, esc, palCard } from './ui.js';
import { sfx } from './audio.js';
import * as CI from './cine.js';
import { CINE } from './cine.js';
import * as FX from './fx.js';
import { fmt, fmtTime, pick } from './util.js';

const $ = id => (typeof document !== 'undefined' ? document.getElementById(id) : null);
const coinIco = '<span class="ico coin"></span>';

// ---------- dates ----------
const pad = n => String(n).padStart(2, '0');
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
export function weekKey(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // back to Monday
  return dayKey(x);
}
function msToMidnight(d = new Date()) { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); return m - d; }
function msToWeekEnd(d = new Date()) {
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7) + 7);
  return mon - d;
}
function fmtLong(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}
// seeded randomness so a day's bounties stay put
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const rarOf = sp => RARITIES[RARITY_INDEX[sp.rarity]];
const zoneMul = sp => (sp.zone >= 5 ? ZONES[sp.zone].incMul : 1);
const minutesOfIncome = (min, floor) => Math.max(floor, Math.round(incomePerSec() * 60 * min));

// A random pal of one rarity from the biomes you have opened (or the nearest one that has it).
function hatchSpecies(rarity, rnd = Math.random) {
  const all = SPECIES.filter(s => s.rarity === rarity && s.zone >= 0 && s.id !== 'glitchling');
  if (!all.length) return null;
  let pool = all.filter(s => s.zone < S.zones);
  if (!pool.length) { const lo = Math.min(...all.map(s => s.zone)); pool = all.filter(s => s.zone === lo); }
  return pool[Math.floor(rnd() * pool.length)];
}
function givePal(sp, mut = 'normal') {
  const res = addPal(sp.id, mut);
  bus.emit('pensChanged');
  return res;
}
function eggPopup(title, sp, res, extra = '') {
  const r = rarOf(sp);
  popup(title, `<div class="egg"><img src="${portrait(sp.id)}" alt=""><div class="eggn" style="color:${r.color}">${esc(sp.name)}</div>
    <div class="eggr">${r.name}${res.leveled ? ` · leveled up to Lv${res.pal.lvl}` : res.firstOfSpecies ? ' · new for your Index!' : ''}</div>${extra}</div>`, [{ label: 'Awesome!' }]);
}

// =====================================================================
// 1. Daily streak
// =====================================================================
export const STREAK = [
  { label: 'Coins', ico: 'coin', give: () => { const v = minutesOfIncome(3, 300); addCoins(v); return `+${fmt(v)} coins`; } },
  { label: 'x2 Cash', ico: 'x2', give: () => { startBoost(); return 'x2 Cash for 5 minutes'; } },
  { label: 'Coins', ico: 'coin', give: () => { const v = minutesOfIncome(6, 800); addCoins(v); return `+${fmt(v)} coins`; } },
  { label: 'Rare egg', ico: 'egg rare', egg: 'rare' },
  { label: 'Coins', ico: 'coin', give: () => { const v = minutesOfIncome(10, 2000); addCoins(v); return `+${fmt(v)} coins`; } },
  { label: 'x2 Luck', ico: 'luck', give: () => { S.luckLeft = Math.max(S.luckLeft || 0, 600); return 'x2 Luck for 10 minutes'; } },
  { label: 'Epic egg', ico: 'egg epic', egg: 'epic', bonus: () => { const v = minutesOfIncome(15, 5000); addCoins(v); return v; } },
];
export function streakState(now = new Date()) {
  const d = S.daily, today = dayKey(now), yest = dayKey(addDays(now, -1));
  const claimed = d.last === today;
  const alive = claimed || d.last === yest;
  const streak = alive ? d.streak : 0;          // days already claimed in this run
  const day = claimed ? ((streak - 1) % 7) : (streak % 7); // index into STREAK for today
  return { claimed, streak, day, broke: !alive && d.streak > 0 };
}
export function claimStreak(now = new Date()) {
  const st = streakState(now);
  if (st.claimed) return null;
  const rw = STREAK[st.day];
  S.daily.streak = st.streak + 1;
  S.daily.last = dayKey(now);
  S.daily.best = Math.max(S.daily.best || 0, S.daily.streak);
  S.stats.streakBest = Math.max(S.stats.streakBest || 0, S.daily.streak);
  sfx.gift();
  if (rw.egg) {
    const sp = hatchSpecies(rw.egg);
    const res = sp && givePal(sp);
    const coins = rw.bonus ? rw.bonus() : 0;
    if (sp) eggPopup(`Day ${st.day + 1}: ${rw.label}!`, sp, res, coins ? `<p>+${fmt(coins)} coins too</p>` : '');
    save();
    return { day: st.day, sp: sp && sp.id, coins };
  }
  const txt = rw.give();
  toast(`Day ${st.day + 1} reward: <b>${txt}</b>`, 'gold', 3.4);
  save();
  return { day: st.day, txt };
}
let dailyPending = false;
export function liveOnStart() {
  // after the intro: show the streak calendar once if today's reward is waiting
  // returning players get the calendar; a first session isn't interrupted (the Daily button shows a badge)
  if (!streakState().claimed && S.playTime > 120) dailyPending = true;
}

// =====================================================================
// 2. Daily bounties
// =====================================================================
const BOUNTY_TIERS = [
  { rar: ['common', 'uncommon'], need: 3, k: 1 },
  { rar: ['rare'], need: 2, k: 2 },
  { rar: ['epic', 'legendary'], need: 1, k: 3 },
];
export function ensureBounties(now = new Date()) {
  const today = dayKey(now);
  if (S.bounty.day === today && S.bounty.list.length) return S.bounty;
  const rnd = mulberry(hashStr('bounty' + today));
  const used = new Set();
  const list = [];
  for (const t of BOUNTY_TIERS) {
    // the highest-tier pick falls back to lower rarities if none is open yet
    let pool = [];
    for (const rid of [...t.rar].reverse()) {
      pool = SPECIES.filter(s => s.rarity === rid && s.zone >= 0 && s.zone < S.zones && s.id !== 'glitchling' && !used.has(s.id));
      if (pool.length) break;
    }
    if (!pool.length) pool = SPECIES.filter(s => RARITY_INDEX[s.rarity] <= 2 && s.zone >= 0 && s.zone < S.zones && !used.has(s.id));
    if (!pool.length) continue;
    const sp = pool[Math.floor(rnd() * pool.length)];
    used.add(sp.id);
    const r = rarOf(sp);
    const reward = Math.max(60, Math.round(r.sell * zoneMul(sp) * t.need * 2 + incomePerSec() * 60 * t.k));
    list.push({ sp: sp.id, need: t.need, got: 0, reward, done: false });
  }
  S.bounty = { day: today, list, bonus: false };
  return S.bounty;
}
function onBountyTame(spId) {
  const B = ensureBounties();
  for (const b of B.list) {
    if (b.done || b.sp !== spId) continue;
    b.got++;
    const sp = SPECIES_BY_ID[b.sp];
    if (b.got >= b.need) {
      b.done = true;
      addCoins(b.reward); S.stats.bountiesDone = (S.stats.bountiesDone || 0) + 1;
      sfx.quest(); banner('BOUNTY DONE!', `${sp.name} x${b.need} · +${fmt(b.reward)} coins`, '#ffd84a');
      if (B.list.every(x => x.done) && !B.bonus) {
        B.bonus = true;
        const egg = hatchSpecies('rare');
        if (egg) setTimeout(() => eggPopup('All 3 bounties done!', egg, givePal(egg), '<p>Bonus Rare egg. New bounties at midnight.</p>'), 1800);
      }
    } else toast(`Bounty: ${esc(sp.name)} ${b.got}/${b.need}`, 'good');
    refreshMenu();
    return;
  }
}
// make sure today's targets keep turning up while you hunt their biome
let bountyT = 20;
function bountyHelp(dt) {
  bountyT -= dt;
  if (bountyT > 0) return;
  bountyT = 40;
  for (const b of S.bounty.list) {
    if (b.done) continue;
    const sp = SPECIES_BY_ID[b.sp];
    if (!sp || !isZoneActive(sp.zone)) continue;
    if (critters.some(c => c.alive && c.sp.id === sp.id)) continue;
    spawn(sp.zone, P.pos, false, sp, { quiet: true });
    toast(`Bounty target spotted: <b>${esc(sp.name)}</b> in ${esc(ZONES[sp.zone].name)}`, 'gold', 3.2);
    return;
  }
}

// =====================================================================
// 3. Titan Hunt
// =====================================================================
export const TITAN_EVERY = 15 * 60 * 1000, TITAN_LIFE = 240, TITAN_WARN = 45;
export const T = { c: null, life: 0, zone: -1, slot: 0, warned: false, beamT: 0, next: 0 };
const slotOf = ms => Math.floor(ms / TITAN_EVERY);
function titanPick() {
  // the Gigantic from the deepest biome you have opened; before any is open, a giant of the best local pal
  const gig = SPECIES.filter(s => s.rarity === 'gigantic' && s.zone >= 0 && s.zone < S.zones);
  if (gig.length) { const sp = gig.reduce((a, b) => (b.zone > a.zone ? b : a)); return { sp, zone: sp.zone, giant: false }; }
  const zone = S.zones - 1;
  const local = SPECIES.filter(s => s.zone >= 0 && s.id !== 'glitchling' && s.rarity !== 'secret' && (zone >= 5 ? s.zone === zone : s.zone <= 4 && Math.abs(s.zone - zone) <= 1));
  const best = Math.max(...local.map(s => RARITY_INDEX[s.rarity]));
  return { sp: pick(local.filter(s => RARITY_INDEX[s.rarity] === best)), zone, giant: true };
}
export function startTitan() {
  if (T.c && T.c.alive) return T.c;
  const pk = titanPick();
  if (!pk.sp) return null;
  const c = spawn(pk.zone, null, false, pk.sp, { giant: pk.giant, quiet: true });
  c.titan = true;
  c.tameMax *= 1.25;
  T.c = c; T.life = TITAN_LIFE; T.zone = pk.zone; T.beamT = 0;
  const where = ZONES[pk.zone].name;
  sfx.spawnRare(); sfx.stomp(c.model.height); CI.shake(0.5);
  CI.beam(c.root.position.clone(), c.rar.hex, 200, 6, 3 + c.model.radius * 0.5);
  banner('TITAN HUNT!', `${pk.giant ? 'Giant ' : ''}${pk.sp.name} stomps into ${where}. Tame it first!`, c.rar.color);
  chat(null, `<b style="color:${c.rar.color}">Titan Hunt:</b> a ${pk.giant ? 'Giant ' : ''}${esc(pk.sp.name)} appeared in ${esc(where)}. First tamer to fill its bar wins!`, 'rare');
  const joined = joinTitan(c);
  joined.forEach((r, i) => setTimeout(() => chat(r, pick(['on my way to the titan!', 'that titan is MINE', 'race you to it', 'titan time 🔥']), ''), 1200 + i * 1500));
  return c;
}
function endTitan(msg) {
  const c = T.c;
  T.c = null; T.life = 0; joinTitan(null);
  if (c && c.alive && c.capture <= 0) {
    FX.burst(c.root.position.clone().setY(c.root.position.y + c.model.height * 0.5), [c.rar.hex, 0xffffff], 40, { speed: 12 });
    CI.beam(c.root.position.clone(), c.rar.hex, 120, 2, 4);
    removeCritter(c);
  }
  if (msg) toast(msg, '', 3.4);
}
function onTitanCaptured(e) {
  const c = T.c;
  T.c = null; T.life = 0; joinTitan(null);
  void c;
  if (e.owner && e.owner !== 'you') {
    const r = rivals.find(x => x.id === e.owner);
    toast(`${r ? r.name : 'A rival'} won the Titan Hunt. Next one in ${fmtTime(nextTitanIn() / 1000)}.`, 'bad', 4);
    if (r) chat(r, 'got the titan!! 🦖', 'rare');
    return;
  }
  const v = Math.max(500, Math.round(e.rar.sell * zoneMul(e.sp) * 3), Math.round(incomePerSec() * 300));
  addCoins(v);
  S.stats.titansTamed = (S.stats.titansTamed || 0) + 1;
  setTimeout(() => { banner('TITAN TAMED!', `+${fmt(v)} coins · Titan Hunt won`, '#ffd84a'); sfx.rebirth && sfx.rebirth(); }, 1400);
  chat(null, `<b>You</b> won the Titan Hunt!`, 'good');
}
export function nextTitanIn(now = Date.now()) { return (slotOf(now) + 1) * TITAN_EVERY - now; }
function updateTitan(dt) {
  const now = Date.now();
  const slot = slotOf(now);
  if (slot !== T.slot) { T.slot = slot; T.warned = false; if (!T.c) startTitan(); }
  const left = nextTitanIn(now) / 1000;
  if (!T.c && !T.warned && left <= TITAN_WARN) { T.warned = true; sfx.alert && sfx.alert(); toast(`Titan Hunt in ${Math.ceil(left)}s! A Gigantic pal is coming.`, 'gold', 4); }
  if (T.c) {
    if (!T.c.alive) { T.c = null; joinTitan(null); }
    else {
      T.life -= dt;
      T.beamT -= dt;
      if (T.beamT <= 0 && T.c.capture <= 0) { T.beamT = 5; CI.beam(T.c.root.position.clone(), T.c.rar.hex, 160, 5.2, 2.5 + T.c.model.radius * 0.4); }
      if (T.life <= 0 && T.c.capture <= 0 && T.c.tame <= 0) endTitan('The titan stomped away. Next Titan Hunt in ' + fmtTime(nextTitanIn() / 1000));
      else if (T.life <= -60 && T.c.capture <= 0) endTitan('The titan broke free and stomped away.');
    }
  }
  // HUD pill
  const el = $('titan');
  if (!el) return;
  let html = '', cls = '';
  if (T.c) { html = `<b>TITAN HUNT</b><span>${esc(ZONES[T.zone].name)} · ${fmtTime(Math.max(0, T.life))}</span>`; cls = 'on'; }
  else if (left <= 300) { html = `<b>Titan Hunt</b><span>in ${fmtTime(left)}</span>`; cls = 'soon'; }
  if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
  el.className = cls;
}

// =====================================================================
// 4. Kill cam clips
// =====================================================================
export const CLIPS = { list: [], rec: null, mime: '', name: '', supported: false, showT: 0 };
function pickMime() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  for (const m of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']) if (MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
function startClip() {
  if (S.settings.clips === false || CLIPS.rec) return;
  const cv = $('game');
  if (!cv || !cv.captureStream || !CLIPS.mime) return;
  try {
    const stream = cv.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: CLIPS.mime, videoBitsPerSecond: 4e6 });
    const parts = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      CLIPS.rec = null;
      if (!parts.length) return;
      const blob = new Blob(parts, { type: CLIPS.mime.split(';')[0] });
      const clip = { blob, url: URL.createObjectURL(blob), name: CLIPS.name || 'Kill cam', t: Date.now(), ext: CLIPS.mime.includes('mp4') ? 'mp4' : 'webm' };
      CLIPS.list.unshift(clip);
      while (CLIPS.list.length > 6) URL.revokeObjectURL(CLIPS.list.pop().url);
      CLIPS.showT = 12;
      refreshMenu();
    };
    rec.start(250);
    CLIPS.rec = rec; CLIPS.name = '';
    setTimeout(() => { try { if (rec.state !== 'inactive') rec.stop(); } catch (e) {} }, 6500);
  } catch (e) { CLIPS.rec = null; }
}
export async function shareClip(clip) {
  if (!clip) return;
  const fname = `snipe-and-tame-${clip.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${clip.ext}`;
  try {
    const file = new File([clip.blob], fname, { type: clip.blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Snipe & Tame', text: `My ${clip.name} kill cam in Snipe & Tame!` });
      return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = clip.url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
  toast('Clip saved to your downloads', 'good');
}

// =====================================================================
// 5. Pal fusion
// =====================================================================
export const FUSE_CHANCE = { common: 75, uncommon: 65, rare: 50, epic: 35, legendary: 25, mythic: 15 };
export const canFuse = p => { const sp = SPECIES_BY_ID[p.sp]; return !!(sp && FUSE_CHANCE[sp.rarity] != null && sp.id !== 'glitchling'); };
export function fuseChance(rarity) { return Math.min(95, FUSE_CHANCE[rarity] + 8 * ((S.fusePity || {})[rarity] || 0)); }
export function fuseCost(rarity) { return Math.round(RARITIES[RARITY_INDEX[rarity]].sell * 0.5); }
export function fusePals(uidA, uidB, rnd = Math.random) {
  const a = palById(uidA), b = palById(uidB);
  if (!a || !b || a === b || !canFuse(a) || !canFuse(b)) return null;
  const ra = SPECIES_BY_ID[a.sp].rarity;
  if (SPECIES_BY_ID[b.sp].rarity !== ra) return null;
  const cost = fuseCost(ra);
  if (!spend(cost)) return { err: 'coins', cost };
  const chance = fuseChance(ra);
  const ok = rnd() * 100 < chance;
  S.stats.fusions = (S.stats.fusions || 0) + 1;
  const drop = uid => {
    S.pals = S.pals.filter(p => p.uid !== uid);
    const pi = S.pens.indexOf(uid); if (pi >= 0) S.pens[pi] = null;
    if (S.buddy === uid) { S.buddy = null; bus.emit('buddy'); }
  };
  if (ok) {
    S.fusePity[ra] = 0;
    const next = RARITIES[RARITY_INDEX[ra] + 1].id;
    const sp = hatchSpecies(next, rnd);
    const rare = [a.mut, b.mut].sort((x, y) => mutOf(y).mult - mutOf(x).mult)[0];
    const mut = rare !== 'normal' && rnd() < 0.5 ? rare : 'normal';
    drop(a.uid); drop(b.uid);
    const res = addPal(sp.id, mut);
    bus.emit('pensChanged'); save();
    return { ok: true, sp: sp.id, mut, res, chance };
  }
  S.fusePity[ra] = (S.fusePity[ra] || 0) + 1;
  const [keep, lose] = a.lvl >= b.lvl ? [a, b] : [b, a];
  drop(lose.uid);
  keep.lvl = Math.min(25, keep.lvl + 2);
  bus.emit('pensChanged'); save();
  return { ok: false, keep: keep.uid, chance };
}
const fuseSel = [];
function renderFuse() {
  for (let i = fuseSel.length - 1; i >= 0; i--) if (!palById(fuseSel[i])) fuseSel.splice(i, 1);
  const first = fuseSel[0] && palById(fuseSel[0]);
  const rar = first && SPECIES_BY_ID[first.sp].rarity;
  const list = S.pals.filter(canFuse).sort((x, y) => RARITY_INDEX[SPECIES_BY_ID[x.sp].rarity] - RARITY_INDEX[SPECIES_BY_ID[y.sp].rarity] || y.lvl - x.lvl);
  const slot = i => {
    const p = fuseSel[i] && palById(fuseSel[i]);
    return p ? `<div class="fslot full" data-un="${i}"><img src="${portrait(p.sp, p.mut)}" alt=""><span>${esc(SPECIES_BY_ID[p.sp].name)} Lv${p.lvl}</span></div>` : '<div class="fslot">Pick a pal</div>';
  };
  let info = '<p class="fhint">Pick two pals of the same rarity. Gigantic and Secret pals can\'t fuse.</p>';
  if (rar) {
    const next = RARITIES[RARITY_INDEX[rar] + 1];
    const ch = fuseChance(rar), pity = (S.fusePity || {})[rar] || 0;
    info = `<p class="fhint">Two <b style="color:${RARITIES[RARITY_INDEX[rar]].color}">${RARITIES[RARITY_INDEX[rar]].name}</b> pals make one <b style="color:${next.color}">${next.name}</b> pal.
      Chance <b>${ch}%</b>${pity ? ` (+${pity * 8}% from ${pity} miss${pity > 1 ? 'es' : ''})` : ''}. If it misses, you keep the higher-level pal with +2 levels.</p>`;
  }
  const ready = fuseSel.length === 2;
  const cost = rar ? fuseCost(rar) : 0;
  const root = body(`<div class="fuse"><div class="frow">${slot(0)}<div class="fplus">+</div>${slot(1)}<div class="fplus">=</div>
      <div class="fslot out">${rar ? `<b style="color:${RARITIES[RARITY_INDEX[rar] + 1].color}">${RARITIES[RARITY_INDEX[rar] + 1].name}</b><span>?</span>` : '?'}</div></div>
    ${info}<div class="row"><button class="btn gold" data-fuse ${ready ? '' : 'disabled'}>Fuse${ready ? ` (${coinIco}${fmt(cost)})` : ''}</button></div></div>
    ${list.length ? `<div class="pals">${list.map(p => palCard(p, (fuseSel.includes(p.uid) ? 'fsel ' : '') + (rar && SPECIES_BY_ID[p.sp].rarity !== rar ? 'dim' : ''))).join('')}</div>` : '<p class="help">Tame a few pals first, then fuse duplicates into rarer ones.</p>'}`);
  act(root, '.pal', el => {
    const uid = +el.dataset.uid, i = fuseSel.indexOf(uid);
    if (i >= 0) fuseSel.splice(i, 1);
    else {
      const p = palById(uid);
      if (rar && SPECIES_BY_ID[p.sp].rarity !== rar) { sfx.deny(); toast('Pick a pal of the same rarity', 'bad'); return; }
      if (fuseSel.length >= 2) fuseSel.pop();
      fuseSel.push(uid);
    }
    sfx.click(); renderFuse();
  });
  act(root, '[data-un]', el => { fuseSel.splice(+el.dataset.un, 1); sfx.click(); renderFuse(); });
  act(root, '[data-fuse]', () => {
    if (fuseSel.length !== 2) return;
    const res = fusePals(fuseSel[0], fuseSel[1]);
    if (!res) { sfx.deny(); return; }
    if (res.err === 'coins') { sfx.deny(); toast(`You need ${fmt(res.cost)} coins to fuse`, 'bad'); return; }
    fuseSel.length = 0;
    if (res.ok) {
      const sp = SPECIES_BY_ID[res.sp], m = mutOf(res.mut);
      sfx.rare(RARITY_INDEX[sp.rarity]); CI.shake(0.2);
      eggPopup('Fusion worked!', sp, res.res, m.name ? `<p style="color:${m.color}">It came out ${m.name}!</p>` : '');
    } else {
      const k = palById(res.keep);
      sfx.deny();
      popup('Fusion missed', `<p>The fusion fizzled. Your <b>${esc(SPECIES_BY_ID[k.sp].name)}</b> soaked up the energy and is now <b>Lv${k.lvl}</b>.</p><p>Your next fusion of this rarity gets <b>+8%</b>.</p>`, [{ label: 'OK' }]);
    }
    renderFuse();
  });
}

// =====================================================================
// 6. Weekly rival league
// =====================================================================
export const LEAGUE_PTS = [1, 2, 4, 8, 15, 25, 40, 60];
const RIVAL_PTS_K = { sharp: 0.5, other: 0.4 };
export const LEAGUE_PRIZES = [
  { id: 'gold', name: 'Gold', trail: 0xffd84a, mins: 60, floor: 20000 },
  { id: 'silver', name: 'Silver', trail: 0xdfe8ff, mins: 30, floor: 8000 },
  { id: 'bronze', name: 'Bronze', trail: 0xd8894a, mins: 15, floor: 3000 },
];
export function leagueRows() {
  const L = S.league;
  const rows = [{ id: 'you', name: 'You', pts: Math.round(L.you), you: true, color: '#ffe35a' }];
  for (const r of rivals) rows.push({ id: r.id, name: r.name, pts: Math.round(L.riv[r.id] || 0), color: '#' + r.p.color.toString(16).padStart(6, '0'), sharp: r.sharp });
  return rows.sort((a, b) => b.pts - a.pts || (a.you ? -1 : b.you ? 1 : 0));
}
function rivalCatchUp(now) {
  // rivals keep hunting while you are away (capped so a long break doesn't bury you)
  const L = S.league;
  if (!L.lastSim) { L.lastSim = now; return; }
  const hrs = Math.min(8, Math.max(0, (now - L.lastSim) / 3600000));
  L.lastSim = now;
  if (hrs < 0.01) return;
  for (const r of rivals) L.riv[r.id] = (L.riv[r.id] || 0) + hrs * (r.sharp ? 40 : 25 * (1 + r.d.zones * 0.15)) * (0.8 + Math.random() * 0.4);
}
export function settleLeague(now = new Date()) {
  const L = S.league, wk = weekKey(now);
  if (L.week === wk) return null;
  let result = null;
  if (L.week && (L.you > 0 || Object.keys(L.riv).length)) {
    const rows = leagueRows();
    const place = rows.findIndex(r => r.you);
    const prize = LEAGUE_PRIZES[place];
    result = { place: place + 1, rows, prize: prize ? prize.id : null, coins: 0 };
    if (prize) {
      const v = minutesOfIncome(prize.mins, prize.floor);
      addCoins(v); result.coins = v;
      L.badge = prize.id; L.badgeWeek = wk;
      if (!L.trails.includes(prize.id)) L.trails.push(prize.id);
      if (!L.trail) L.trail = prize.trail;
    }
    L.last = { place: place + 1, prize: result.prize };
  }
  L.week = wk; L.you = 0; L.riv = {}; L.lastSim = now.getTime();
  return result;
}
function leagueResultPopup(res) {
  const medal = res.prize ? LEAGUE_PRIZES.find(p => p.id === res.prize) : null;
  popup('Weekly League results', `<p>Last week you placed <b>#${res.place}</b> of ${res.rows.length}.</p>
    <div class="lgtable">${res.rows.map((r, i) => `<div class="${r.you ? 'you' : ''}"><em>${i + 1}</em><span>${esc(r.name)}</span><b>${fmt(r.pts)}</b></div>`).join('')}</div>
    ${medal ? `<p>You won the <b class="lb-${medal.id}">${medal.name}</b> badge, the ${medal.name} dart trail and <b>${fmt(res.coins)}</b> coins!</p>` : '<p>Finish in the top 3 this week to win a dart trail.</p>'}`, [{ label: 'Let\'s go!' }]);
}
function onLeagueTame(owner, sp) {
  const pts = LEAGUE_PTS[RARITY_INDEX[sp.rarity]] || 1;
  if (owner === 'you') S.league.you += pts;
  else {
    const r = rivals.find(x => x.id === owner);
    S.league.riv[owner] = (S.league.riv[owner] || 0) + pts * (r && r.sharp ? RIVAL_PTS_K.sharp : RIVAL_PTS_K.other);
  }
}

// =====================================================================
// Daily menu
// =====================================================================
const DAILY_TABS = [['streak', 'Streak'], ['bounty', 'Bounties'], ['league', 'League'], ['clips', 'Clips']];
function renderDaily() {
  if (!DAILY_TABS.some(t => t[0] === UI.tab)) UI.tab = 'streak';
  setTabs(DAILY_TABS, UI.tab);
  ({ streak: renderStreak, bounty: renderBounties, league: renderLeague, clips: renderClips })[UI.tab]();
}
function renderStreak() {
  const st = streakState();
  const cells = STREAK.map((rw, i) => {
    const done = i < st.day || (st.claimed && i === st.day);
    const today = i === st.day && !st.claimed;
    return `<div class="sday${done ? ' done' : ''}${today ? ' today' : ''}${i === 6 ? ' big' : ''}"><small>Day ${i + 1}</small><i class="sico ${rw.ico}"></i><span>${rw.label}</span>${done ? '<u>✓</u>' : ''}</div>`;
  }).join('');
  const root = body(`<div class="streak">
    <p class="shead">${st.broke ? 'Your streak reset. Log in every day to climb back to the Epic egg!' : `Streak: <b>${st.streak} day${st.streak === 1 ? '' : 's'}</b> · best ${S.daily.best || 0}`}</p>
    <div class="sgrid">${cells}</div>
    <div class="row">${st.claimed ? `<button class="btn grey" disabled>Come back in ${fmtLong(msToMidnight())}</button>` : `<button class="btn gold" data-claim>Claim day ${st.day + 1}</button>`}</div>
    <p class="fhint">Miss a day and the streak starts over at day 1. After day 7 it loops.</p></div>`);
  act(root, '[data-claim]', () => { claimStreak(); refreshMenu(); });
}
function renderBounties() {
  const B = ensureBounties();
  const root = body(`<div class="bounties"><p class="shead">Today's bounties · new ones in <b>${fmtLong(msToMidnight())}</b></p>
    ${B.list.map(b => {
      const sp = SPECIES_BY_ID[b.sp], r = rarOf(sp);
      return `<div class="bty${b.done ? ' done' : ''}" style="border-color:${r.color}"><img src="${portrait(sp.id)}" alt="">
        <div class="bi"><b style="color:${r.color}">${esc(sp.name)}</b><small>${r.name} · ${esc(ZONES[sp.zone].name)}</small>
        <div class="bar"><i style="width:${Math.round(100 * Math.min(1, b.got / b.need))}%"></i></div></div>
        <div class="br">${b.done ? '<u>DONE</u>' : `${b.got}/${b.need}`}<em>${coinIco}${fmt(b.reward)}</em>${b.done || sp.zone >= S.zones ? '' : `<button class="btn blue sm" data-go="${sp.zone}">Go</button>`}</div></div>`;
    }).join('')}
    <p class="fhint">${B.bonus ? 'All done! Come back tomorrow for new bounties.' : 'Finish all 3 for a bonus Rare egg.'}</p></div>`);
  act(root, '[data-go]', el => bus.emit('ui:warp', +el.dataset.go));
}
function renderLeague() {
  const L = S.league;
  const rows = leagueRows();
  const owned = LEAGUE_PRIZES.filter(p => L.trails.includes(p.id));
  const root = body(`<div class="league"><p class="shead">Week ends in <b>${fmtLong(msToWeekEnd())}</b>. Every pal you tame scores points.</p>
    <div class="lgtable">${rows.map((r, i) => `<div class="${r.you ? 'you' : ''}"><em class="${['lb-gold', 'lb-silver', 'lb-bronze'][i] || ''}">${i + 1}</em><span><i style="background:${r.color}"></i>${esc(r.name)}${r.sharp ? ' <u>PRO</u>' : ''}</span><b>${fmt(r.pts)}</b></div>`).join('')}</div>
    <p class="fhint">Points: Common 1 · Uncommon 2 · Rare 4 · Epic 8 · Legendary 15 · Mythic 25 · Gigantic 40 · Secret 60. Top 3 win a badge, coins and a dart trail.</p>
    <h4>Dart trails</h4><div class="trails"><button class="trail${!L.trail ? ' on' : ''}" data-trail="">Rifle color</button>
    ${LEAGUE_PRIZES.map(p => `<button class="trail lb-${p.id}${L.trail === p.trail ? ' on' : ''}" ${owned.includes(p) ? `data-trail="${p.trail}"` : 'disabled'}>${p.name}${owned.includes(p) ? '' : ' 🔒'}</button>`).join('')}</div>
    ${L.last ? `<p class="fhint">Last week: #${L.last.place}</p>` : ''}</div>`);
  act(root, '[data-trail]', el => { L.trail = el.dataset.trail ? +el.dataset.trail : null; sfx.click(); save(); renderLeague(); });
}
function renderClips() {
  const root = body(`<div class="clips">${!CLIPS.supported ? '<p class="shead">This browser can\'t record clips. Kill cams still play as normal.</p>'
    : S.settings.clips === false ? '<p class="shead">Clip saving is off in Settings.</p>'
    : CLIPS.list.length ? `<p class="shead">Your last kill cams (kept until you close the game)</p><div class="clist">${CLIPS.list.map((c, i) => `<div class="clip"><video src="${c.url}" muted loop playsinline preload="metadata"></video><b>${esc(c.name)}</b><button class="btn blue sm" data-share="${i}">Share</button></div>`).join('')}</div>`
    : '<p class="shead">No clips yet. Snipe an Epic or rarer pal from 12 m or more to trigger a kill cam. It saves here as a video.</p>'}</div>`);
  root.querySelectorAll('video').forEach(v => { v.addEventListener('mouseenter', () => v.play().catch(() => {})); v.addEventListener('mouseleave', () => v.pause()); v.addEventListener('click', () => (v.paused ? v.play().catch(() => {}) : v.pause())); });
  act(root, '[data-share]', el => shareClip(CLIPS.list[+el.dataset.share]));
}

// =====================================================================
// wiring
// =====================================================================
export function dailyAttention() {
  return !streakState().claimed;
}
export function initLive() {
  // older saves may lack these
  S.daily ||= { streak: 0, last: '', best: 0 };
  S.bounty ||= { day: '', list: [], bonus: false };
  S.league ||= { week: '', you: 0, riv: {}, badge: null, badgeWeek: '', trails: [], trail: null, lastSim: 0, last: null };
  S.league.trails ||= []; S.league.riv ||= {};
  S.fusePity ||= {};
  ensureBounties();
  rivalCatchUp(Date.now());
  const res = settleLeague();
  if (res && res.rows) T.leagueResult = res;
  T.slot = slotOf(Date.now());
  CLIPS.mime = pickMime(); CLIPS.supported = !!CLIPS.mime && typeof HTMLCanvasElement !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;

  menuHooks.menus.daily = { title: 'Daily', render: renderDaily };
  menuHooks.palTabs.fuse = { label: 'Fuse', render: renderFuse };

  bus.on('captured', e => {
    const owner = e.owner || 'you';
    if (e.titan) onTitanCaptured(e);
    if (owner === 'you') { onBountyTame(e.sp.id); onLeagueTame('you', e.sp); }
  });
  bus.on('rivalTamed', (id, sp) => onLeagueTame(id, sp));
  bus.on('killcam', () => { if (CLIPS.supported) startClip(); });
  bus.on('hit', e => { if (e && e.killcam && e.c) CLIPS.name = (mutOf(e.c.mut).name ? mutOf(e.c.mut).name + ' ' : '') + e.c.sp.name; });
  const cb = $('clipbtn'); if (cb) cb.addEventListener('click', () => { sfx.click(); shareClip(CLIPS.list[0]); });
  const tb = $('titan'); if (tb) tb.addEventListener('click', () => { if (T.c && T.zone < S.zones) { sfx.click(); bus.emit('ui:warp', T.zone); } else toast(`Next Titan Hunt in ${fmtTime(nextTitanIn() / 1000)}`); });
}

let simT = 0, hudT = 0;
export function updateLive(dt, t) {
  void t;
  if (S.luckLeft > 0) { S.luckLeft = Math.max(0, S.luckLeft - dt); if (S.luckLeft === 0) toast('x2 Luck ended'); }
  bountyHelp(dt);
  updateTitan(dt);
  simT -= dt;
  if (simT <= 0) {
    simT = 1;
    // day and week roll over while playing
    if (S.bounty.day !== dayKey()) { ensureBounties(); toast('New daily bounties are up!', 'gold', 3.4); }
    const res = settleLeague();
    if (res && res.rows) T.leagueResult = res;
    S.league.lastSim = Date.now();
  }
  // queued popups wait for a quiet moment
  if (!isMenuOpen() && !CINE.track) {
    if (T.leagueResult) { const r = T.leagueResult; T.leagueResult = null; leagueResultPopup(r); }
    else if (dailyPending) { dailyPending = false; openMenu('daily', 'streak'); }
  }
  hudT -= dt;
  if (CLIPS.showT > 0) CLIPS.showT -= dt;
  if (hudT <= 0) {
    hudT = 0.25;
    const db = $('dailybtn'); if (db) db.classList.toggle('badge', dailyAttention());
    const cb = $('clipbtn'); if (cb) cb.classList.toggle('hidden', !(CLIPS.showT > 0 && CLIPS.list.length));
    const lb = $('luckpill'); if (lb) { lb.classList.toggle('hidden', !(S.luckLeft > 0)); if (S.luckLeft > 0) lb.lastChild.textContent = fmtTime(S.luckLeft); }
  }
}
