import { SAVE_KEY, RARITIES, RARITY_INDEX, MUTATIONS, SPECIES, SPECIES_BY_ID, UPGRADES, upgradeCost, RIFLES, rebirthMult, rebirthCost, ZONES, BOOST_TIME, FARM_SLOTS, FARM_TIERS, SKILLS, SKILL_MAX, skillCost } from './config.js';

// ---------- tiny event bus ----------
const handlers = {};
export const bus = {
  on(ev, fn) { (handlers[ev] ||= []).push(fn); },
  emit(ev, ...a) { for (const fn of handlers[ev] || []) { try { fn(...a); } catch (e) { console.error(ev, e); } } },
};

export function freshState() {
  return {
    v: 1,
    coins: 0, bank: 0, totalEarned: 0,
    rifles: RIFLES.map((_, i) => i === 0), rifle: 0,
    up: { boots: 0, backpack: 0, lure: 0 },
    zones: 1, rebirths: 0, farmTier: 0,
    skills: Object.fromEntries(SKILLS.map(k => [k.id, 0])),
    pals: [], pens: Array(FARM_SLOTS).fill(null), buddy: null, nextUid: 1,
    rivals: null,
    index: {},
    quest: 0,
    stats: { moved: 0, enteredWild: 0, scoped: 0, tamed: 0, deposited: 0, collected: 0, buddySet: 0, stormsSurvived: 0,
      tamedRare: 0, tamedMutant: 0, tamedEpic: 0, tamedLegendary: 0, tamedMythic: 0, tamedGigantic: 0, tamedSecret: 0, headshots: 0, shots: 0,
      skillsUsed: 0, warps: 0, beatRival: 0, beatNova: 0, steals: 0, streakBest: 0, bountiesDone: 0, titansTamed: 0, fusions: 0 },
    settings: { master: 0.8, music: 0.5, sfx: 0.9, sens: 1, invertY: false, quality: 'auto', showFps: false, autoPlace: true, killCam: true, clips: true },
    playTime: 0, giftTimer: 0, boostLeft: 0, luckLeft: 0, lastSeen: Date.now(),
    daily: { streak: 0, last: '', best: 0 },
    bounty: { day: '', list: [], bonus: false },
    league: { week: '', you: 0, riv: {}, badge: null, badgeWeek: '', trails: [], trail: null, lastSim: 0, last: null },
    fusePity: {},
  };
}

export let S = freshState();

export function load(rawIn) {
  try {
    const raw = rawIn != null ? rawIn : localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    const base = freshState();
    S = { ...base, ...d, up: { ...base.up, ...d.up }, daily: { ...base.daily, ...d.daily }, bounty: { ...base.bounty, ...d.bounty },
      league: { ...base.league, ...d.league }, fusePity: { ...d.fusePity }, stats: { ...base.stats, ...d.stats }, settings: { ...base.settings, ...d.settings },
      skills: { ...base.skills, ...d.skills } };
    // older saves: pen-slot upgrades become a farm tier, 12 pens become the 10-pen farm, rifle list grows
    if (d.up && d.up.pens != null && d.farmTier == null) S.farmTier = Math.min(2, Math.floor(d.up.pens / 4));
    delete S.up.pens;
    S.farmTier = Math.max(0, Math.min(FARM_TIERS.length - 1, S.farmTier | 0));
    S.pens = [...(Array.isArray(S.pens) ? S.pens : []), ...Array(FARM_SLOTS).fill(null)].slice(0, FARM_SLOTS);
    S.rifles = RIFLES.map((_, i) => !!(S.rifles && S.rifles[i]) || i === 0);
    S.rifle = Math.min(S.rifle | 0, RIFLES.length - 1);
    S.zones = Math.max(1, Math.min(ZONES.length, S.zones | 0));
    S.pals = (S.pals || []).filter(p => SPECIES_BY_ID[p.sp]);
    return true;
  } catch (e) { return false; }
}
let saveHook = null;
export function setSaveHook(fn) { saveHook = fn; }
export function save() {
  S.lastSeen = Date.now();
  const json = JSON.stringify(S);
  try { localStorage.setItem(SAVE_KEY, json); } catch (e) { /* storage may be blocked */ }
  if (saveHook) try { saveHook(json); } catch (e) {}
}
export function wipe() {
  S = freshState();
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  save();
}
export function replaceState(next) { S = next; }

// ---------- economy ----------
export const speciesRarity = sp => RARITIES[RARITY_INDEX[sp.rarity]];
const rankInRarity = {};
for (const r of RARITIES) SPECIES.filter(s => s.rarity === r.id).forEach((s, i) => { rankInRarity[s.id] = i; });
export const mutOf = id => MUTATIONS.find(m => m.id === id) || MUTATIONS[0];

// Original biomes rank pals inside a rarity; expansion biomes scale by how deep the biome is.
export function speciesIncK(sp) { return sp.zone >= 5 ? ZONES[sp.zone].incMul : 1 + (rankInRarity[sp.id] || 0) * 0.15; }
export function palIncome(p) {
  const sp = SPECIES_BY_ID[p.sp];
  const r = speciesRarity(sp);
  return r.income * speciesIncK(sp) * mutOf(p.mut).mult * (1 + 0.25 * (p.lvl - 1));
}
export function palPerkValue(p) {
  const sp = SPECIES_BY_ID[p.sp];
  const base = speciesRarity(sp).perk;
  return base * (p.mut === 'normal' ? 1 : 1.5) * (1 + 0.04 * (p.lvl - 1));
}
export const palById = uid => S.pals.find(p => p.uid === uid);
export function buddyPerk(kind) {
  const b = S.buddy && palById(S.buddy);
  if (!b) return 0;
  return SPECIES_BY_ID[b.sp].perk === kind ? palPerkValue(b) : 0;
}
export function indexBonus() {
  // +5% income for every rarity tier with all species discovered
  let tiers = 0;
  for (const r of RARITIES) {
    const list = SPECIES.filter(s => s.rarity === r.id);
    if (list.every(s => S.index[s.id])) tiers++;
  }
  return 1 + tiers * 0.05;
}
export function incomeMult() {
  return rebirthMult(S.rebirths) * indexBonus() * farmMult() * (1 + buddyPerk('income')) * (S.boostLeft > 0 ? 2 : 1);
}
export const farmMult = () => FARM_TIERS[S.farmTier].mult;
export const penCount = () => FARM_SLOTS;
export function incomePerSec() {
  let sum = 0;
  for (let i = 0; i < penCount(); i++) { const p = S.pens[i] && palById(S.pens[i]); if (p) sum += palIncome(p); }
  return sum * incomeMult();
}
export function addCoins(n) { S.coins += n; S.totalEarned += n; bus.emit('coins', n); }
export function spend(n) {
  if (S.coins < n) return false;
  S.coins -= n; bus.emit('coins', -n); return true;
}
export const carryCap = () => UPGRADES.backpack.value(S.up.backpack);
export const moveSpeed = () => UPGRADES.boots.value(S.up.boots) * (1 + buddyPerk('speed')) * (1 + S.rebirths * 0.05);
export const luck = () => UPGRADES.lure.value(S.up.lure) * (1 + buddyPerk('luck')) * (S.luckLeft > 0 ? 2 : 1);
export function rifleStats() {
  const r = RIFLES[S.rifle];
  const dmgK = 1 + buddyPerk('damage');
  const spdK = 1 + buddyPerk('reload');
  return { ...r, dmg: r.dmg * dmgK, fire: r.fire / spdK, reload: r.reload / spdK };
}

export function rollMutation() {
  const L = luck();
  const r = Math.random();
  let acc = 0;
  for (let i = MUTATIONS.length - 1; i >= 1; i--) {
    acc += MUTATIONS[i].chance * L;
    if (r < acc) return MUTATIONS[i].id;
  }
  return 'normal';
}

// Adds a tamed pal: merges duplicates into a level-up. Returns { pal, isNew, leveled }.
export function addPal(spId, mut) {
  const existing = S.pals.find(p => p.sp === spId && p.mut === mut);
  const firstOfSpecies = !S.index[spId];
  const idx = (S.index[spId] ||= { n: 0, muts: {} });
  idx.n++; idx.muts[mut] = true;
  if (existing) {
    existing.lvl = Math.min(25, existing.lvl + 1);
    return { pal: existing, isNew: false, leveled: true, firstOfSpecies };
  }
  const pal = { uid: S.nextUid++, sp: spId, mut, lvl: 1 };
  S.pals.push(pal);
  if (S.settings.autoPlace) autoPlace(pal);
  return { pal, isNew: true, leveled: false, firstOfSpecies };
}

export function autoPlace(pal) {
  const n = penCount();
  for (let i = 0; i < n; i++) if (!S.pens[i]) { S.pens[i] = pal.uid; return i; }
  // replace weakest placed pal if this one earns more
  let worst = -1, worstInc = Infinity;
  for (let i = 0; i < n; i++) { const p = palById(S.pens[i]); const inc = p ? palIncome(p) : 0; if (inc < worstInc) { worstInc = inc; worst = i; } }
  if (worst >= 0 && palIncome(pal) > worstInc) { S.pens[worst] = pal.uid; return worst; }
  return -1;
}
export const penOf = uid => S.pens.indexOf(uid);
export function placeBest() {
  const n = penCount();
  const sorted = [...S.pals].sort((a, b) => palIncome(b) - palIncome(a));
  S.pens = Array(FARM_SLOTS).fill(null);
  sorted.slice(0, n).forEach((p, i) => { S.pens[i] = p.uid; });
}
export function sellPal(uid) {
  const p = palById(uid); if (!p) return 0;
  const sp = SPECIES_BY_ID[p.sp];
  const v = Math.round(speciesRarity(sp).sell * (sp.zone >= 5 ? ZONES[sp.zone].incMul : 1) * mutOf(p.mut).mult * p.lvl);
  S.pals = S.pals.filter(x => x.uid !== uid);
  const pi = S.pens.indexOf(uid); if (pi >= 0) S.pens[pi] = null;
  if (S.buddy === uid) S.buddy = null;
  addCoins(v);
  return v;
}

export function buyUpgrade(key) {
  const u = UPGRADES[key];
  const lvl = S.up[key];
  if (lvl >= u.max) return false;
  const c = upgradeCost(key, lvl);
  if (!spend(c)) return false;
  S.up[key]++;
  bus.emit('upgrade', key);
  return true;
}
export function buyRifle(i) {
  if (S.rifles[i]) { S.rifle = i; bus.emit('rifle', i); return true; }
  if (i > 0 && !S.rifles[i - 1]) return false;
  if (!spend(RIFLES[i].cost)) return false;
  S.rifles[i] = true; S.rifle = i;
  bus.emit('rifle', i);
  return true;
}
export function canRebirth() { return S.coins >= rebirthCost(S.rebirths); }
export function doRebirth() {
  if (!canRebirth()) return false;
  S.rebirths++;
  S.coins = 0; S.bank = 0;
  S.rifles = RIFLES.map((_, i) => i === 0); S.rifle = 0;
  S.up = { boots: 0, backpack: 0, lure: 0 };
  S.zones = 1;
  S.stats.rebirths = S.rebirths;
  bus.emit('rebirth');
  return true;
}
export function unlockZone(i) {
  if (i !== S.zones) return false;
  if (!spend(ZONES[i].cost)) return false;
  S.zones++;
  bus.emit('zone', i);
  return true;
}
export function startBoost() { S.boostLeft = BOOST_TIME; bus.emit('boost'); }

export function buyFarmTier() {
  const next = S.farmTier + 1;
  if (next >= FARM_TIERS.length) return false;
  if (!spend(FARM_TIERS[next].cost)) return false;
  S.farmTier = next;
  bus.emit('farmTier', next);
  return true;
}
export function buySkill(id) {
  const lvl = S.skills[id] || 0;
  if (lvl >= SKILL_MAX) return false;
  if (!spend(skillCost(id, lvl))) return false;
  S.skills[id] = lvl + 1;
  bus.emit('skill', id);
  return true;
}
