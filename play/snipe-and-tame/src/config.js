// All game data in one place: rarities, species, zones, gear, quests.
// Every creature here is an original design for this game.

export const GAME_TITLE = 'Snipe & Tame';
export const SAVE_KEY = 'snipe_tame_save_v1';

export const RARITIES = [
  { id: 'common',    name: 'Common',    color: '#b7c3cf', hex: 0xb7c3cf, tameHp: 3,   income: 1,    detect: 0,  flee: 1.0, perk: 0.05, sell: 15 },
  { id: 'uncommon',  name: 'Uncommon',  color: '#6ee36a', hex: 0x6ee36a, tameHp: 7,   income: 4,    detect: 9,  flee: 1.1, perk: 0.08, sell: 60 },
  { id: 'rare',      name: 'Rare',      color: '#3fa7ff', hex: 0x3fa7ff, tameHp: 16,  income: 15,   detect: 16, flee: 1.2, perk: 0.12, sell: 260 },
  { id: 'epic',      name: 'Epic',      color: '#b65cff', hex: 0xb65cff, tameHp: 40,  income: 60,   detect: 24, flee: 1.3, perk: 0.18, sell: 1100 },
  { id: 'legendary', name: 'Legendary', color: '#ffb72b', hex: 0xffb72b, tameHp: 100, income: 250,  detect: 32, flee: 1.4, perk: 0.25, sell: 5000 },
  { id: 'mythic',    name: 'Mythic',    color: '#ff4f6d', hex: 0xff4f6d, tameHp: 260, income: 1200, detect: 38, flee: 1.5, perk: 0.35, sell: 26000 },
  { id: 'gigantic',  name: 'Gigantic',  color: '#22e39a', hex: 0x22e39a, tameHp: 420, income: 2800, detect: 40, flee: 1.25, perk: 0.42, sell: 60000 },
  { id: 'secret',    name: 'Secret',    color: '#ffffff', hex: 0xffffff, tameHp: 600, income: 6000, detect: 44, flee: 1.6, perk: 0.5,  sell: 140000 },
];
export const RARITY_INDEX = Object.fromEntries(RARITIES.map((r, i) => [r.id, i]));

export const MUTATIONS = [
  { id: 'normal',  name: '',        mult: 1,  chance: 0 },
  { id: 'gold',    name: 'Gold',    mult: 3,  chance: 0.04,   color: '#ffd23f' },
  { id: 'diamond', name: 'Diamond', mult: 6,  chance: 0.008,  color: '#7ff3ff' },
  { id: 'rainbow', name: 'Rainbow', mult: 12, chance: 0.0015, color: '#ff7ad9' },
];

export const PERKS = {
  speed:  { name: 'Swift',    desc: 'move speed' },
  damage: { name: 'Sharp',    desc: 'dart power' },
  luck:   { name: 'Lucky',    desc: 'mutation luck' },
  income: { name: 'Thrifty',  desc: 'pen income' },
  reload: { name: 'Nimble',   desc: 'fire & reload speed' },
};

// arche: quad | blob | biped | flyer | bug | serpent
// traits: sleepy, armored (body hits weak), fast, hop, burrow, blink (teleports), fly
export const SPECIES = [
  // ---------- Common ----------
  { id: 'pebbit', name: 'Pebbit', rarity: 'common', zone: 0, arche: 'quad', size: 1.5, perk: 'speed',
    pal: { a: 0xc9b8a6, b: 0xf3e7d8, c: 0xff9aa8, eye: 0x2a2230 }, ears: 'long', tail: 'puff', snout: true },
  { id: 'mossling', name: 'Mossling', rarity: 'common', zone: 0, arche: 'blob', size: 1.4, perk: 'income', traits: ['hop'],
    pal: { a: 0x7cc95a, b: 0xb6ec7c, c: 0x3f8a3a, eye: 0x1e2a18 }, top: 'sprout' },
  { id: 'clucklet', name: 'Clucklet', rarity: 'common', zone: 0, arche: 'biped', size: 1.3, perk: 'reload',
    pal: { a: 0xffd84d, b: 0xfff1a8, c: 0xff8a2a, eye: 0x2a2020 }, beak: true, wingsSmall: true, top: 'tuft' },
  { id: 'buzzle', name: 'Buzzle', rarity: 'common', zone: 0, arche: 'flyer', size: 1.2, perk: 'reload', traits: ['fly'], flyH: 4,
    pal: { a: 0xffc531, b: 0x2b2420, c: 0xe8f7ff, eye: 0x1b1b1b }, stripes: true, wingType: 'bug', antenna: true },
  { id: 'snoozle', name: 'Snoozle', rarity: 'common', zone: 0, arche: 'quad', size: 1.6, perk: 'income', traits: ['sleepy'],
    pal: { a: 0xffb3c6, b: 0xffd6e0, c: 0xe07a96, eye: 0x3a2030 }, ears: 'flop', snout: 'pig', tail: 'curl' },
  { id: 'dandypup', name: 'Dandypup', rarity: 'common', zone: 0, arche: 'quad', size: 1.5, perk: 'luck',
    pal: { a: 0xf8f4ea, b: 0xffe27a, c: 0x9a7b5a, eye: 0x241c18 }, ears: 'flop', tail: 'fluff', snout: true },

  // ---------- Uncommon ----------
  { id: 'thornhog', name: 'Thornhog', rarity: 'uncommon', zone: 0, arche: 'quad', size: 1.6, perk: 'damage', traits: ['armored'],
    pal: { a: 0x8a6a4e, b: 0xe8cfa8, c: 0x4e3a2a, eye: 0x1a1410 }, back: 'spikes', snout: true, ears: 'round' },
  { id: 'fernfox', name: 'Fernfox', rarity: 'uncommon', zone: 0, arche: 'quad', size: 1.8, perk: 'speed', traits: ['fast'],
    pal: { a: 0xff8a3d, b: 0xfff0dc, c: 0x5fbf4a, eye: 0x241a14 }, ears: 'pointy', tail: 'leaf', snout: true },
  { id: 'bramblebat', name: 'Bramblebat', rarity: 'uncommon', zone: 1, arche: 'flyer', size: 1.4, perk: 'reload', traits: ['fly'], flyH: 7,
    pal: { a: 0x7a4fb0, b: 0xc7a6f0, c: 0x3a2660, eye: 0xffe14a }, wingType: 'bat', ears: 'pointy' },
  { id: 'tadhopper', name: 'Tadhopper', rarity: 'uncommon', zone: 1, arche: 'blob', size: 1.5, perk: 'speed', traits: ['hop', 'fast'],
    pal: { a: 0x4fb3e8, b: 0xbff0ff, c: 0x2266aa, eye: 0x101820 }, top: 'eyesUp', feet: true },
  { id: 'acornaut', name: 'Acornaut', rarity: 'uncommon', zone: 1, arche: 'biped', size: 1.6, perk: 'luck',
    pal: { a: 0xc4783a, b: 0xffe2bd, c: 0x6b4426, eye: 0x241810 }, top: 'acorn', tail: 'bushy', ears: 'round' },

  // ---------- Rare ----------
  { id: 'owlumen', name: 'Owlumen', rarity: 'rare', zone: 1, arche: 'flyer', size: 1.9, perk: 'damage', traits: ['fly'], flyH: 10,
    pal: { a: 0x5a6a8a, b: 0xd8e2f2, c: 0x2c3650, eye: 0x6bffe9 }, wingType: 'feather', ears: 'tuft', glowEyes: true },
  { id: 'stagbloom', name: 'Stagbloom', rarity: 'rare', zone: 1, arche: 'quad', size: 2.6, perk: 'luck', traits: ['fast'],
    pal: { a: 0xb98552, b: 0xf6e3c8, c: 0xff7eb6, eye: 0x20160e }, horns: 'antlerBloom', snout: true, ears: 'pointy', tall: true },
  { id: 'dunebeak', name: 'Dunebeak', rarity: 'rare', zone: 2, arche: 'biped', size: 2.0, perk: 'speed', traits: ['fast'],
    pal: { a: 0x4f86c6, b: 0xf2e1b8, c: 0xff6a3d, eye: 0x18120c }, beak: 'long', top: 'crest', tail: 'feather', longLegs: true },
  { id: 'shellscorp', name: 'Shellscorp', rarity: 'rare', zone: 2, arche: 'bug', size: 1.8, perk: 'damage', traits: ['armored'],
    pal: { a: 0xd8643a, b: 0xffc28a, c: 0x7a2a18, eye: 0x140c08 }, tail: 'stinger', claws: true },
  { id: 'cactopus', name: 'Cactopus', rarity: 'rare', zone: 2, arche: 'blob', size: 2.0, perk: 'income', traits: ['sleepy'],
    pal: { a: 0x57a84a, b: 0xffe08a, c: 0xff5f8a, eye: 0x142010 }, top: 'flower', arms: true, spines: true },

  // ---------- Epic ----------
  { id: 'sunmane', name: 'Sunmane', rarity: 'epic', zone: 2, arche: 'quad', size: 2.8, perk: 'damage',
    pal: { a: 0xf2b04a, b: 0xfff0c8, c: 0xff6a1f, eye: 0x241408 }, mane: true, tail: 'tuft', ears: 'round', snout: true },
  { id: 'rocktusk', name: 'Rocktusk', rarity: 'epic', zone: 3, arche: 'quad', size: 3.2, perk: 'income', traits: ['armored'],
    pal: { a: 0x8d8f99, b: 0xd9d9df, c: 0x5aa8c8, eye: 0x18181c }, tusks: true, back: 'rocks', snout: true, ears: 'round', chunky: true },
  { id: 'frostkit', name: 'Frostkit', rarity: 'epic', zone: 3, arche: 'quad', size: 2.0, perk: 'speed', traits: ['fast'],
    pal: { a: 0xf2fbff, b: 0x9ee6ff, c: 0x4fc3ff, eye: 0x102030 }, ears: 'pointy', tail: 'fluff', snout: true, back: 'crystals' },
  { id: 'glacieel', name: 'Glacieel', rarity: 'epic', zone: 3, arche: 'serpent', size: 2.2, perk: 'reload', traits: ['fly'], flyH: 3,
    pal: { a: 0x7fd6ff, b: 0xe8fbff, c: 0x2a7fd0, eye: 0x0a1a2a }, fins: true },

  // ---------- Legendary ----------
  { id: 'aurorowl', name: 'Aurorowl', rarity: 'legendary', zone: 3, arche: 'flyer', size: 2.6, perk: 'luck', traits: ['fly'], flyH: 13,
    pal: { a: 0x3a4ab0, b: 0x7dffcf, c: 0xd17dff, eye: 0xfff6a8 }, wingType: 'feather', ears: 'tuft', glowEyes: true, aurora: true },
  { id: 'yetibloc', name: 'Yetibloc', rarity: 'legendary', zone: 3, arche: 'biped', size: 3.6, perk: 'damage', traits: ['armored'],
    pal: { a: 0xf4f7fb, b: 0x7aa8c8, c: 0xbfe6ff, eye: 0x101820 }, horns: 'small', arms: 'big', chunky: true },
  { id: 'cindercat', name: 'Cindercat', rarity: 'legendary', zone: 4, arche: 'quad', size: 2.4, perk: 'speed', traits: ['blink', 'fast'],
    pal: { a: 0x2c2228, b: 0xff7a2a, c: 0xffd24a, eye: 0xffe24a }, ears: 'pointy', tail: 'flame', snout: true, glowEyes: true },
  { id: 'magmole', name: 'Magmole', rarity: 'legendary', zone: 4, arche: 'quad', size: 2.2, perk: 'income', traits: ['burrow'],
    pal: { a: 0x5a3a30, b: 0xff9a5a, c: 0xff4a1a, eye: 0x140808 }, snout: 'mole', claws: true, back: 'magma' },

  // ---------- Mythic ----------
  { id: 'volcadrake', name: 'Volcadrake', rarity: 'mythic', zone: 4, arche: 'flyer', size: 3.4, perk: 'damage', traits: ['fly'], flyH: 15,
    pal: { a: 0xb8322a, b: 0xffb24a, c: 0x2a1414, eye: 0xffe24a }, wingType: 'bat', horns: 'dragon', tail: 'spade', snout: true, glowEyes: true },
  { id: 'pyrephin', name: 'Pyrephin', rarity: 'mythic', zone: 4, arche: 'flyer', size: 3.0, perk: 'luck', traits: ['fly', 'fast'], flyH: 18,
    pal: { a: 0xff5a2a, b: 0xffd84a, c: 0xff2a6a, eye: 0x2a0a0a }, wingType: 'feather', top: 'flameCrest', tail: 'plume', beak: true },
  { id: 'basaltitan', name: 'Basaltitan', rarity: 'mythic', zone: 4, arche: 'biped', size: 4.6, perk: 'income', traits: ['armored'],
    pal: { a: 0x34303a, b: 0xff6a2a, c: 0x1c1a20, eye: 0xffa82a }, arms: 'big', chunky: true, cracks: true, glowEyes: true },

  // ---------- More Mythics ----------
  { id: 'sandsphinx', name: 'Sandsphinx', rarity: 'mythic', zone: 2, arche: 'quad', size: 3.0, perk: 'luck', traits: ['blink'],
    pal: { a: 0xe8b864, b: 0xfff0c8, c: 0x3a6ad8, eye: 0x2affe0 }, mane: true, ears: 'pointy', tail: 'tuft', snout: true, top: 'halo', glowEyes: true },
  { id: 'rimewyrm', name: 'Rimewyrm', rarity: 'mythic', zone: 3, arche: 'serpent', size: 3.2, perk: 'reload', traits: ['fly', 'fast'], flyH: 9,
    pal: { a: 0x9ee6ff, b: 0xffffff, c: 0x4f7fff, eye: 0x1a2a6a }, horns: 'dragon', top: 'fin', glowEyes: true },
  { id: 'aurorastag', name: 'Aurorastag', rarity: 'mythic', zone: 13, arche: 'quad', size: 3.2, perk: 'speed', traits: ['fast', 'blink'],
    pal: { a: 0xf4f8ff, b: 0xffffff, c: 0x8af0ff, eye: 0x2a4a8a }, horns: 'unicorn', back: 'wings', tail: 'plume', tall: true, snout: true, glowEyes: true },

  // ---------- Gigantic: dinosaur-sized titans, one per biome from Frostpeak on ----------
  { id: 'glaciosaur', name: 'Glaciosaur', rarity: 'gigantic', zone: 3, arche: 'dino', size: 2.8, perk: 'damage', traits: ['armored'],
    pal: { a: 0x8ec8ee, b: 0xf0faff, c: 0x4f8fd8, eye: 0x1a2a4a }, back: 'crystals', stripes: true },
  { id: 'infernodon', name: 'Infernodon', rarity: 'gigantic', zone: 4, arche: 'dino', size: 3.0, perk: 'damage', traits: ['armored'],
    pal: { a: 0x2a2228, b: 0xff8a3a, c: 0xff4a1a, eye: 0xffd24a }, sail: true, sailGlow: true, glowEyes: true, chunky: true },
  { id: 'tidalith', name: 'Tidalith', rarity: 'gigantic', zone: 5, arche: 'quad', size: 2.3, perk: 'income', traits: ['sleepy'],
    pal: { a: 0x3ab8b0, b: 0xe8fff8, c: 0xff6f91, eye: 0x0a2a2a }, longNeck: true, tall: true, chunky: true, back: 'coral', tail: 'fishtail', ears: 'round' },
  { id: 'lumirex', name: 'Lumirex', rarity: 'gigantic', zone: 6, arche: 'dino', size: 2.9, perk: 'luck', traits: ['blink'],
    pal: { a: 0x3a2a6a, b: 0xb89aff, c: 0x6bffe9, eye: 0x6bffe9 }, stars: true, plates: true, plateGlow: true, glowEyes: true },
  { id: 'jadeceratops', name: 'Jadeceratops', rarity: 'gigantic', zone: 7, arche: 'quad', size: 2.6, perk: 'damage', traits: ['armored'],
    pal: { a: 0x3a9a5a, b: 0xe8ffd8, c: 0x2a6a3a, eye: 0x1a2a1a }, frill: true, horns: 'unicorn', chunky: true, snout: true, top: 'leafHat', tail: 'leaf' },
  { id: 'gummorex', name: 'Gummorex', rarity: 'gigantic', zone: 8, arche: 'dino', size: 2.8, perk: 'income', traits: ['hop'],
    pal: { a: 0xff8ad0, b: 0xfff0fa, c: 0x7ae8c8, eye: 0x3a1a3a }, back: 'sprinkles', stripes: true },
  { id: 'voltaraptor', name: 'Voltaraptor', rarity: 'gigantic', zone: 9, arche: 'dino', size: 2.6, perk: 'speed', traits: ['fast'],
    pal: { a: 0x2a3a6a, b: 0xfff27a, c: 0xffd23a, eye: 0xfff27a }, longLegs: true, back: 'bolts', top: 'bolt', glowEyes: true },
  { id: 'prismodon', name: 'Prismodon', rarity: 'gigantic', zone: 10, arche: 'quad', size: 2.3, perk: 'luck', traits: ['blink'],
    pal: { a: 0xe8e0ff, b: 0xffffff, c: 0xb68aff, eye: 0x4a2a8a }, longNeck: true, tall: true, back: 'prism', tail: 'star', ears: 'pointy', glowEyes: true },
  { id: 'murkasaur', name: 'Murkasaur', rarity: 'gigantic', zone: 11, arche: 'dino', size: 3.0, perk: 'income', traits: ['armored', 'sleepy'],
    pal: { a: 0x4a6a3a, b: 0xc8d8a0, c: 0x7a9a4a, eye: 0xd8ff6a }, back: 'moss', chunky: true, plates: true },
  { id: 'gearjaw', name: 'Gearjaw', rarity: 'gigantic', zone: 12, arche: 'dino', size: 2.9, perk: 'reload', traits: ['armored'],
    pal: { a: 0xc8943a, b: 0xf0d8a0, c: 0x6a5a4a, eye: 0x3ad8c8 }, back: 'gears', top: 'gear', glowEyes: true },
  { id: 'nimbusaur', name: 'Nimbusaur', rarity: 'gigantic', zone: 13, arche: 'quad', size: 2.4, perk: 'speed', traits: ['fly'], flyH: 3,
    pal: { a: 0xf4f8ff, b: 0xffffff, c: 0x7ac0ff, eye: 0x2a4a7a }, longNeck: true, tall: true, back: 'clouds', top: 'cloud', tail: 'cloud', ears: 'round' },
  { id: 'cosmorex', name: 'Cosmorex', rarity: 'gigantic', zone: 14, arche: 'dino', size: 3.1, perk: 'luck', traits: ['blink', 'armored'],
    pal: { a: 0x1a1040, b: 0xff9af0, c: 0x7d8cff, eye: 0xfff6a8 }, stars: true, sail: true, sailGlow: true, glowEyes: true, chunky: true },

  // ---------- Secret ----------
  { id: 'starwhisk', name: 'Starwhisk', rarity: 'secret', zone: 4, arche: 'quad', size: 2.4, perk: 'luck', traits: ['blink', 'fast'],
    pal: { a: 0x1c1f4a, b: 0xffffff, c: 0x7d8cff, eye: 0xfff6a8 }, ears: 'pointy', tail: 'star', snout: true, stars: true, glowEyes: true },
  { id: 'glitchling', name: 'Glitchling', rarity: 'secret', zone: -1, arche: 'blob', size: 2.0, perk: 'reload', traits: ['blink', 'hop'],
    pal: { a: 0x2a1a4a, b: 0xff3cf0, c: 0x3cfff0, eye: 0xffffff }, glitch: true, top: 'antenna' },

  // ================= Expansion biomes (zone 5+). One pal of each tier per biome, plus two secrets. =================
  // ---------- Coral Lagoon ----------
  { id: 'clamby', name: 'Clamby', rarity: 'rare', zone: 5, arche: 'quad', size: 1.7, perk: 'income', traits: ['armored'],
    pal: { a: 0xffb3a7, b: 0xfff1e2, c: 0xff6f91, eye: 0x2a1a20 }, back: 'shell', ears: 'round', snout: true, tail: 'puff' },
  { id: 'puffapuff', name: 'Puffapuff', rarity: 'epic', zone: 5, arche: 'blob', size: 1.8, perk: 'luck', traits: ['hop'],
    pal: { a: 0xffd84d, b: 0xfff6c8, c: 0xff8a3d, eye: 0x1a2a40 }, spines: true, feet: true, top: 'fin' },
  { id: 'tidewing', name: 'Tidewing', rarity: 'legendary', zone: 5, arche: 'flyer', size: 2.4, perk: 'speed', traits: ['fly', 'fast'], flyH: 8,
    pal: { a: 0x2fb5c8, b: 0xe8fbff, c: 0x1a6a9a, eye: 0x0a1a2a }, wingType: 'butterfly', tail: 'fishtail', glowEyes: false },
  { id: 'coralgon', name: 'Coralgon', rarity: 'mythic', zone: 5, arche: 'quad', size: 3.0, perk: 'damage', traits: ['armored'],
    pal: { a: 0x3fc8b0, b: 0xe8fff6, c: 0xff6f91, eye: 0x102020 }, horns: 'coral', back: 'coral', tail: 'fishtail', snout: true, ears: 'pointy', tall: true, glowEyes: true },
  // ---------- Glowcap Grotto ----------
  { id: 'shroomlet', name: 'Shroomlet', rarity: 'rare', zone: 6, arche: 'biped', size: 1.6, perk: 'income', traits: ['sleepy'],
    pal: { a: 0xd8c8f8, b: 0xf6f0ff, c: 0x9a4dff, eye: 0x9affef }, top: 'shroomCap', glowEyes: true },
  { id: 'lanternmoth', name: 'Lanternmoth', rarity: 'epic', zone: 6, arche: 'flyer', size: 1.9, perk: 'luck', traits: ['fly'], flyH: 6,
    pal: { a: 0x5a3a8a, b: 0xffe680, c: 0xb68aff, eye: 0x1a1030 }, wingType: 'butterfly', antenna: true, tail: 'lantern' },
  { id: 'gloomfang', name: 'Gloomfang', rarity: 'legendary', zone: 6, arche: 'quad', size: 2.5, perk: 'damage', traits: ['blink', 'fast'],
    pal: { a: 0x2a2440, b: 0x7a6aa8, c: 0x6bffe9, eye: 0x6bffe9 }, ears: 'pointy', back: 'crystals', tail: 'fluff', snout: true, glowEyes: true },
  { id: 'sporeking', name: 'Sporeking', rarity: 'mythic', zone: 6, arche: 'blob', size: 3.0, perk: 'income', traits: ['armored'],
    pal: { a: 0x6a4ab0, b: 0xd8c0ff, c: 0x8aff6a, eye: 0xfff6a8 }, top: 'crown', spines: true, arms: true, glowEyes: true },
  // ---------- Bamboo Highlands ----------
  { id: 'pandabud', name: 'Pandabud', rarity: 'rare', zone: 7, arche: 'quad', size: 2.0, perk: 'income', traits: ['sleepy'],
    pal: { a: 0xf6f6f2, b: 0xffffff, c: 0x2a2a30, eye: 0x1a1a1a }, ears: 'round', chunky: true, top: 'leafHat', snout: true, patches: true },
  { id: 'koiwisp', name: 'Koiwisp', rarity: 'epic', zone: 7, arche: 'serpent', size: 2.2, perk: 'reload', traits: ['fly', 'fast'], flyH: 4,
    pal: { a: 0xff8a3d, b: 0xfff6ee, c: 0xff4a4a, eye: 0x101010 }, fins: true, stripes: true },
  { id: 'cranelord', name: 'Cranelord', rarity: 'legendary', zone: 7, arche: 'biped', size: 2.6, perk: 'speed', traits: ['fast'],
    pal: { a: 0xf8f8f4, b: 0xffffff, c: 0xe83a3a, eye: 0x101010 }, beak: 'long', top: 'crest', tail: 'feather', longLegs: true },
  { id: 'lanternfox', name: 'Lanternfox', rarity: 'mythic', zone: 7, arche: 'quad', size: 2.6, perk: 'luck', traits: ['blink', 'fast'],
    pal: { a: 0xfff6ee, b: 0xff9a3d, c: 0xff5a2a, eye: 0xffd24a }, ears: 'pointy', tail: 'fan', snout: true, glowEyes: true },
  // ---------- Candy Hills ----------
  { id: 'gummbit', name: 'Gummbit', rarity: 'rare', zone: 8, arche: 'biped', size: 1.7, perk: 'speed', traits: ['hop'],
    pal: { a: 0xff5a7a, b: 0xffb3c4, c: 0xff2a5a, eye: 0x2a0a10 }, ears: 'round', chunky: true },
  { id: 'lollipup', name: 'Lollipup', rarity: 'epic', zone: 8, arche: 'quad', size: 2.0, perk: 'luck', traits: ['fast'],
    pal: { a: 0xffc8e8, b: 0xffffff, c: 0x8a5aff, eye: 0x2a1030 }, ears: 'flop', tail: 'lolly', back: 'sprinkles', snout: true },
  { id: 'meringoat', name: 'Meringoat', rarity: 'legendary', zone: 8, arche: 'quad', size: 2.6, perk: 'income', traits: ['hop'],
    pal: { a: 0xfff4f8, b: 0xffffff, c: 0x8a5a3a, eye: 0x1a1010 }, horns: 'ram', back: 'clouds', snout: true, ears: 'flop' },
  { id: 'sugarwyrm', name: 'Sugarwyrm', rarity: 'mythic', zone: 8, arche: 'serpent', size: 3.2, perk: 'damage', traits: ['fly'], flyH: 6,
    pal: { a: 0xffffff, b: 0xff3a5a, c: 0x6affc0, eye: 0x2a0a10 }, fins: true, stripes: true },
  // ---------- Thunder Steppe ----------
  { id: 'zappip', name: 'Zappip', rarity: 'rare', zone: 9, arche: 'blob', size: 1.6, perk: 'reload', traits: ['hop', 'fast'],
    pal: { a: 0xffe14a, b: 0xfff8c0, c: 0x3a3a50, eye: 0x1a1a24 }, top: 'bolt', feet: true },
  { id: 'voltram', name: 'Voltram', rarity: 'epic', zone: 9, arche: 'quad', size: 2.6, perk: 'damage', traits: ['armored'],
    pal: { a: 0x4a5a7a, b: 0xdfe6f2, c: 0xffe14a, eye: 0xffe14a }, horns: 'ram', back: 'bolts', chunky: true, snout: true, glowEyes: true },
  { id: 'stormhawk', name: 'Stormhawk', rarity: 'legendary', zone: 9, arche: 'flyer', size: 2.6, perk: 'speed', traits: ['fly', 'fast'], flyH: 14,
    pal: { a: 0x3a4a6a, b: 0xdfe8ff, c: 0xffe14a, eye: 0xfff6a8 }, wingType: 'feather', tail: 'bolt', beak: true, glowEyes: true },
  { id: 'thundrake', name: 'Thundrake', rarity: 'mythic', zone: 9, arche: 'flyer', size: 3.4, perk: 'damage', traits: ['fly'], flyH: 15,
    pal: { a: 0x2a3a8a, b: 0xffe14a, c: 0x6ad8ff, eye: 0xfff6a8 }, wingType: 'bat', horns: 'dragon', tail: 'bolt', snout: true, glowEyes: true },
  { id: 'ohmbit', name: 'Ohmbit', rarity: 'secret', zone: 9, arche: 'blob', size: 2.0, perk: 'reload', traits: ['blink', 'hop', 'fast'],
    pal: { a: 0x1a1a3a, b: 0xffe14a, c: 0x6ad8ff, eye: 0xffffff }, top: 'bolt', glitch: true, glowEyes: true },
  // ---------- Prism Plateau ----------
  { id: 'prismite', name: 'Prismite', rarity: 'rare', zone: 10, arche: 'bug', size: 1.8, perk: 'luck', traits: ['armored'],
    pal: { a: 0xc8e8ff, b: 0xffffff, c: 0xff7ad9, eye: 0x1a2040 }, back: 'prism', claws: true },
  { id: 'gemhorn', name: 'Gemhorn', rarity: 'epic', zone: 10, arche: 'quad', size: 2.4, perk: 'luck', traits: ['fast'],
    pal: { a: 0xf4f0ff, b: 0xffffff, c: 0x7ad8ff, eye: 0x2a2050 }, horns: 'unicorn', tail: 'fluff', snout: true, ears: 'pointy', tall: true },
  { id: 'shardowl', name: 'Shardowl', rarity: 'legendary', zone: 10, arche: 'flyer', size: 2.5, perk: 'damage', traits: ['fly'], flyH: 12,
    pal: { a: 0x8ab0ff, b: 0xe8f4ff, c: 0xbff8ff, eye: 0xff7ad9 }, wingType: 'crystal', ears: 'tuft', glowEyes: true },
  { id: 'prismane', name: 'Prismane', rarity: 'mythic', zone: 10, arche: 'quad', size: 3.0, perk: 'luck', traits: ['blink'],
    pal: { a: 0xfaf8ff, b: 0xffffff, c: 0xff7ad9, eye: 0x2a1040 }, mane: true, back: 'prism', tail: 'star', snout: true, ears: 'round', glowEyes: true, rainbowMane: true },
  // ---------- Murkmire Bog ----------
  { id: 'bogglet', name: 'Bogglet', rarity: 'rare', zone: 11, arche: 'blob', size: 1.7, perk: 'speed', traits: ['hop'],
    pal: { a: 0x6a9a3a, b: 0xc8e88a, c: 0x3a6a2a, eye: 0x101808 }, top: 'eyesUp', feet: true, lily: true },
  { id: 'croakbog', name: 'Croakbog', rarity: 'epic', zone: 11, arche: 'blob', size: 2.4, perk: 'income', traits: ['sleepy', 'armored'],
    pal: { a: 0x4a6a3a, b: 0xb8c88a, c: 0x8a5aff, eye: 0x101808 }, top: 'eyesUp', arms: true, spines: true },
  { id: 'willowisp', name: 'Willowisp', rarity: 'legendary', zone: 11, arche: 'flyer', size: 2.0, perk: 'reload', traits: ['fly', 'blink'], flyH: 7,
    pal: { a: 0x2a4a3a, b: 0x9affc0, c: 0x6affa8, eye: 0x9affc0 }, wingType: 'bug', top: 'lantern', glowEyes: true },
  { id: 'swampjaw', name: 'Swampjaw', rarity: 'mythic', zone: 11, arche: 'quad', size: 3.4, perk: 'damage', traits: ['armored', 'burrow'],
    pal: { a: 0x3a5a3a, b: 0xc8d8a0, c: 0x6a8a3a, eye: 0xffe14a }, snout: 'long', back: 'moss', tail: 'spade', chunky: true, glowEyes: true },
  // ---------- Cogwork Ruins ----------
  { id: 'boltbug', name: 'Boltbug', rarity: 'rare', zone: 12, arche: 'bug', size: 1.8, perk: 'reload', traits: ['armored'],
    pal: { a: 0xc8943a, b: 0xffe0a0, c: 0x3ad8c8, eye: 0x101010 }, back: 'gears', claws: true },
  { id: 'tickowl', name: 'Tickowl', rarity: 'epic', zone: 12, arche: 'flyer', size: 2.1, perk: 'luck', traits: ['fly'], flyH: 9,
    pal: { a: 0x8a6a3a, b: 0xf6e6c8, c: 0x3ad8c8, eye: 0x3ad8c8 }, wingType: 'feather', top: 'gear', ears: 'tuft', glowEyes: true },
  { id: 'steamhog', name: 'Steamhog', rarity: 'legendary', zone: 12, arche: 'quad', size: 2.8, perk: 'income', traits: ['armored'],
    pal: { a: 0x8a7a6a, b: 0xe8dcc8, c: 0xd8943a, eye: 0x3ad8c8 }, back: 'gears', tusks: true, snout: 'pig', chunky: true, glowEyes: true },
  { id: 'cogtitan', name: 'Cogtitan', rarity: 'mythic', zone: 12, arche: 'biped', size: 4.2, perk: 'damage', traits: ['armored'],
    pal: { a: 0xb8843a, b: 0x3ad8c8, c: 0x5a4a3a, eye: 0x3ad8c8 }, arms: 'big', chunky: true, cracks: true, top: 'gear', glowEyes: true },
  // ---------- Cloudtop Isles ----------
  { id: 'nimbup', name: 'Nimbup', rarity: 'rare', zone: 13, arche: 'blob', size: 1.7, perk: 'speed', traits: ['fly'], flyH: 3,
    pal: { a: 0xf4f8ff, b: 0xffffff, c: 0x8ac8ff, eye: 0x2a3a5a }, top: 'cloud' },
  { id: 'skylamb', name: 'Skylamb', rarity: 'epic', zone: 13, arche: 'quad', size: 2.2, perk: 'income', traits: ['hop'],
    pal: { a: 0xfaf8ff, b: 0xffffff, c: 0xffd24a, eye: 0x2a2a3a }, horns: 'ram', back: 'clouds', snout: true, ears: 'flop' },
  { id: 'zephyrin', name: 'Zephyrin', rarity: 'legendary', zone: 13, arche: 'flyer', size: 2.6, perk: 'speed', traits: ['fly', 'fast'], flyH: 16,
    pal: { a: 0xe8f0ff, b: 0xffffff, c: 0xffd24a, eye: 0x3a5aff }, wingType: 'feather', top: 'halo', tail: 'plume', beak: true },
  { id: 'seraphox', name: 'Seraphox', rarity: 'mythic', zone: 13, arche: 'quad', size: 2.8, perk: 'luck', traits: ['fly', 'blink'], flyH: 5,
    pal: { a: 0xfffaf0, b: 0xffffff, c: 0xffd24a, eye: 0x3a5aff }, top: 'halo', back: 'wings', tail: 'cloud', ears: 'pointy', snout: true, glowEyes: true },
  // ---------- Starfall Nebula ----------
  { id: 'orbling', name: 'Orbling', rarity: 'rare', zone: 14, arche: 'blob', size: 1.7, perk: 'luck', traits: ['hop', 'blink'],
    pal: { a: 0x2a1a5a, b: 0xff9af0, c: 0x7ad8ff, eye: 0xffffff }, top: 'antenna', stars: true, glowEyes: true },
  { id: 'cometail', name: 'Cometail', rarity: 'epic', zone: 14, arche: 'quad', size: 2.2, perk: 'speed', traits: ['fast'],
    pal: { a: 0x1c2050, b: 0xbff8ff, c: 0x7ad8ff, eye: 0xfff6a8 }, ears: 'pointy', tail: 'star', snout: true, stars: true, glowEyes: true },
  { id: 'nebulynx', name: 'Nebulynx', rarity: 'legendary', zone: 14, arche: 'quad', size: 2.6, perk: 'damage', traits: ['blink', 'fast'],
    pal: { a: 0x3a1a6a, b: 0xff7ad9, c: 0x7a8aff, eye: 0xfff6a8 }, ears: 'tuft', tail: 'ring', snout: true, stars: true, glowEyes: true },
  { id: 'galaxeon', name: 'Galaxeon', rarity: 'mythic', zone: 14, arche: 'flyer', size: 3.6, perk: 'damage', traits: ['fly'], flyH: 16,
    pal: { a: 0x1a1040, b: 0xff9af0, c: 0x7a5aff, eye: 0xfff6a8 }, wingType: 'bat', horns: 'dragon', tail: 'ring', snout: true, glowEyes: true, stars: true },
  { id: 'voidwhale', name: 'Voidwhale', rarity: 'secret', zone: 14, arche: 'serpent', size: 4.0, perk: 'income', traits: ['fly'], flyH: 10,
    pal: { a: 0x141a40, b: 0x7ad8ff, c: 0xff9af0, eye: 0xfff6a8 }, fins: true, stars: true },
];
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map(s => [s.id, s]));

// Zones run north from the base (z = 0). Each is 80 units long. hpMul scales how many darts a pal takes,
// incMul scales what the biome's pals earn on the farm.
export const ZONE_LEN = 80;
const DEEP = { rare: 47, epic: 32, legendary: 15, mythic: 4.5, gigantic: 1.6, secret: 0.5 };
export const ZONES = [
  { id: 'meadow', name: 'Clover Meadow',   z0: 0,   cost: 0,      sky: 0x8fd3ff, fog: 0xbfe6ff, skyTop: 0x3d8fe8,
    weights: { common: 80, uncommon: 18, rare: 2 }, max: 11, hpMul: 1, incMul: 1, tip: 'Easy pals live here' },
  { id: 'woods',  name: 'Whisper Woods',   z0: 80,  cost: 250,    sky: 0x8cc8f0, fog: 0xb4dcc8, skyTop: 0x4a90d0,
    weights: { common: 30, uncommon: 50, rare: 17, epic: 3 }, max: 11, hpMul: 1, incMul: 1, tip: 'Watch for shy pals' },
  { id: 'canyon', name: 'Sunbaked Canyon', z0: 160, cost: 3000,   sky: 0xffc68a, fog: 0xffd9b0, skyTop: 0x5a8ad8,
    weights: { uncommon: 25, rare: 50, epic: 21, legendary: 4, mythic: 0.6 }, max: 10, hpMul: 1, incMul: 1, tip: 'Armored pals: aim for heads' },
  { id: 'frost',  name: 'Frostpeak',       z0: 240, cost: 30000,  sky: 0xa8d8ff, fog: 0xdff2ff, skyTop: 0x6aa8e8,
    weights: { rare: 22, epic: 50, legendary: 24, mythic: 4, gigantic: 0.8 }, max: 10, hpMul: 1, incMul: 1, tip: 'Big money, big pals' },
  { id: 'ember',  name: 'Ember Fields',    z0: 320, cost: 250000, sky: 0xff9a7a, fog: 0xe0a090, skyTop: 0x8a4a6a,
    weights: { epic: 26, legendary: 47, mythic: 22, gigantic: 2, secret: 3 }, max: 10, hpMul: 1, incMul: 1, tip: 'Mind the lava!' },
  { id: 'lagoon',  name: 'Coral Lagoon',      cost: 1.2e6, fog: 0xbff4ee, skyTop: 0x2ab0e0, weights: DEEP, max: 10, hpMul: 6,    incMul: 8,      tip: 'Pals hide behind the reef' },
  { id: 'grotto',  name: 'Glowcap Grotto',    cost: 4e6,   fog: 0x3a2a5a, skyTop: 0x1a1030, weights: DEEP, max: 10, hpMul: 12.6, incMul: 24,     tip: 'Glowing pals blink away' },
  { id: 'bamboo',  name: 'Bamboo Highlands',  cost: 1.4e7, fog: 0xd8f0c8, skyTop: 0x6ab0e0, weights: DEEP, max: 10, hpMul: 26.5, incMul: 72,     tip: 'Climb the terraces' },
  { id: 'candy',   name: 'Candy Hills',       cost: 5e7,   fog: 0xffd6ee, skyTop: 0xff9ad6, weights: DEEP, max: 10, hpMul: 55.6, incMul: 216,    tip: 'Sweet pals, sour tempers' },
  { id: 'thunder', name: 'Thunder Steppe',    cost: 1.75e8, fog: 0x8a90a8, skyTop: 0x2a3050, weights: DEEP, max: 10, hpMul: 117, incMul: 648,    tip: 'Lightning wakes everyone up' },
  { id: 'prism',   name: 'Prism Plateau',     cost: 6e8,   fog: 0xe8e0ff, skyTop: 0x9ab0ff, weights: DEEP, max: 10, hpMul: 245,  incMul: 1944,   tip: 'Every pal here sparkles' },
  { id: 'bog',     name: 'Murkmire Bog',      cost: 2e9,   fog: 0x6a7a5a, skyTop: 0x3a4a3a, weights: DEEP, max: 10, hpMul: 515,  incMul: 5832,   tip: 'Watch the murky water' },
  { id: 'cogwork', name: 'Cogwork Ruins',     cost: 7e9,   fog: 0xc8a878, skyTop: 0x6a5a4a, weights: DEEP, max: 10, hpMul: 1081, incMul: 17496,  tip: 'Old machines still tick' },
  { id: 'cloud',   name: 'Cloudtop Isles',    cost: 2.5e10, fog: 0xf0f6ff, skyTop: 0x7ac0ff, weights: DEEP, max: 10, hpMul: 2270, incMul: 52488, tip: 'Mind the edge!' },
  { id: 'nebula',  name: 'Starfall Nebula',   cost: 9e10,  fog: 0x241a4a, skyTop: 0x0a0618, weights: DEEP, max: 10, hpMul: 4768, incMul: 157464, tip: 'The rarest pals in the world' },
];
ZONES.forEach((z, k) => { z.z0 = k * ZONE_LEN; z.sky ??= z.fog; });

const RIFLE_BASE = [
  { id: 'twig',    name: 'Twig Popper',      cost: 0,       dmg: 1,   mag: 5,  fire: 0.50, reload: 1.5,  zoom: 2.5, speed: 120, color: 0xb98552, dart: 0xfff3a0 },
  { id: 'meadow',  name: 'Meadow Marksman',  cost: 150,     dmg: 2.5, mag: 6,  fire: 0.42, reload: 1.35, zoom: 3,   speed: 150, color: 0x5fbf4a, dart: 0xb6ff7a },
  { id: 'long',    name: 'Longshot Tamer',   cost: 2500,    dmg: 6,   mag: 7,  fire: 0.36, reload: 1.25, zoom: 3.5, speed: 180, color: 0x3f7fd8, dart: 0x7ad8ff },
  { id: 'frost',   name: 'Frostbite Lancer', cost: 25000,   dmg: 15,  mag: 8,  fire: 0.32, reload: 1.15, zoom: 4,   speed: 220, color: 0x9ee6ff, dart: 0xe8fbff },
  { id: 'thunder', name: 'Thunder Snapper',  cost: 250000,  dmg: 36,  mag: 10, fire: 0.26, reload: 1.0,  zoom: 5,   speed: 260, color: 0xffc531, dart: 0xfff27a },
  { id: 'star',    name: 'Starfall Rifle',   cost: 600000,  dmg: 90,  mag: 12, fire: 0.20, reload: 0.9,  zoom: 6,   speed: 320, color: 0xb65cff, dart: 0xff9af0 },
];
// Expansion snipers: each one is the key to the next biome.
const RIFLE_NEW = [
  ['coral',   'Coral Harpoon',    1.5e6,  0xff6f91, 0xffd0dc],
  ['spore',   'Sporeshot',        5e6,    0x8a4dff, 0xc8ff6a],
  ['bamboo',  'Bamboo Breeze',    1.8e7,  0x5fbf4a, 0xe8ffc8],
  ['gumdrop', 'Gumdrop Blaster',  6e7,    0xff5ad5, 0xffe0f4],
  ['storm',   'Storm Caller',     2.1e8,  0x3a6aff, 0xfff27a],
  ['prism',   'Prism Lancer',     7.2e8,  0xbff0ff, 0xffffff],
  ['mire',    'Mire Marksman',    2.4e9,  0x4a7a3a, 0x9affc0],
  ['cog',     'Cogwork Repeater', 8.5e9,  0xc8943a, 0x3ad8c8],
  ['zephyr',  'Zephyr Longbow',   3e10,   0xf2fbff, 0xffd24a],
  ['cosmic',  'Cosmic Tamer',     1e11,   0x2a1a6a, 0xff9af0],
];
export const RIFLES = [...RIFLE_BASE, ...RIFLE_NEW.map(([id, name, cost, color, dart], i) => ({
  id, name, cost, color, dart, dmg: Math.round(90 * Math.pow(2.1, i + 1)), mag: 12 + Math.floor((i + 1) / 2), fire: Math.max(0.11, 0.2 - (i + 1) * 0.009),
  reload: Math.max(0.55, 0.9 - (i + 1) * 0.035), zoom: Math.min(8, 6 + (i + 1) * 0.2), speed: 320 + (i + 1) * 18,
}))];

// Farm tiers: every player owns one ranch with 10 pens. Upgrading changes the look and boosts what the pals earn.
export const FARM_SLOTS = 10;
export const FARM_TIERS = [
  { id: 'wood',      name: 'Wooden Ranch',    cost: 0,      mult: 1,    fence: 0xb07a46, post: 0x7a4e2c, floor: 0x7cc95a, trim: 0xd9b26c, glow: 0 },
  { id: 'stone',     name: 'Stone Ranch',     cost: 5000,   mult: 1.3,  fence: 0xa8a8b4, post: 0x7a7a88, floor: 0x86d65c, trim: 0xd8d8e0, glow: 0 },
  { id: 'gold',      name: 'Golden Ranch',    cost: 2.5e5,  mult: 1.75, fence: 0xffc93a, post: 0xd99a1a, floor: 0x8ae070, trim: 0xfff0a0, glow: 0xffe35a },
  { id: 'crystal',   name: 'Crystal Ranch',   cost: 8e6,    mult: 2.4,  fence: 0x8ff0ff, post: 0x4fb8ff, floor: 0xa8e8ff, trim: 0xeafeff, glow: 0x7af0ff },
  { id: 'celestial', name: 'Celestial Ranch', cost: 4e8,    mult: 3.3,  fence: 0xfff6e0, post: 0xffd24a, floor: 0xf4f0ff, trim: 0xffffff, glow: 0xffd24a },
  { id: 'cosmic',    name: 'Cosmic Ranch',    cost: 2.5e10, mult: 4.5,  fence: 0x3a2a7a, post: 0x1a1040, floor: 0x2a1a5a, trim: 0xff9af0, glow: 0xff9af0 },
];

// Active skills: buy in the Shop, use with keys 1-5 or the skill buttons.
export const SKILLS = [
  { id: 'dash',   name: 'Rocket Dash',   key: '1', desc: 'Blast forward in a burst of speed',         cd: l => 9 - l,       power: l => 22 + l * 4,    unit: v => `${v} m dash`,       base: 400,   growth: 4.2, color: '#ff8a3d' },
  { id: 'focus',  name: 'Focus Time',    key: '2', desc: 'Slow the pals around you to a crawl',        cd: l => 30 - l * 2,  power: l => 3 + l * 0.6,   unit: v => `${v.toFixed(1)} s`, base: 1500,  growth: 4.6, color: '#7ad8ff' },
  { id: 'net',    name: 'Snare Net',     key: '3', desc: 'Throw a net that roots pals and calms them',  cd: l => 22 - l * 1.5, power: l => 0.2 + l * 0.06, unit: v => `${Math.round(v * 100)}% calm`, base: 6000, growth: 5, color: '#6ee36a' },
  { id: 'pulse',  name: 'Tracker Pulse', key: '4', desc: 'Reveal every pal nearby through walls',       cd: l => 26 - l * 2,  power: l => 90 + l * 20,   unit: v => `${v} m radius`,     base: 20000, growth: 5.2, color: '#ffd24a' },
  { id: 'volley', name: 'Dart Volley',   key: '5', desc: 'Fire a fan of darts at once',                 cd: l => 18 - l * 1.5, power: l => 3 + l,         unit: v => `${v} darts`,        base: 80000, growth: 5.5, color: '#ff7ad9' },
];
export const SKILL_MAX = 5;
export const skillCost = (id, lvl) => { const s = SKILLS.find(k => k.id === id); return Math.round(s.base * Math.pow(s.growth, lvl)); };

export const UPGRADES = {
  boots:    { name: 'Sprint Boots', desc: 'Run faster', max: 8, base: 80,  growth: 3.1, value: l => 16 + l * 2.2, fmt: v => `${v.toFixed(0)} speed` },
  backpack: { name: 'Pal Backpack', desc: 'Carry more pals at once', max: 5, base: 200, growth: 7.5, value: l => 1 + l, fmt: v => `${v} pal${v > 1 ? 's' : ''}` },
  lure:     { name: 'Lucky Lure', desc: 'More rare spawns & mutations', max: 6, base: 1000, growth: 5, value: l => 1 + l * 0.25, fmt: v => `x${v.toFixed(2)} luck` },
};
export function upgradeCost(key, level) {
  const u = UPGRADES[key];
  return Math.round(u.base * Math.pow(u.growth, level));
}

export const REBIRTH = { base: 1_000_000, growth: 4 };
export const rebirthCost = n => REBIRTH.base * Math.pow(REBIRTH.growth, n);
export const rebirthMult = n => 1 + n * 0.5;

export const STORM = { firstDelay: 95, interval: 80, warn: 10, speed: 34, endZ: 0 };

// Quest chain. `check(s, stats)` returns progress [cur, goal].
export const QUESTS = [
  { id: 'move',    text: 'Move with WASD (or the joystick)', mobile: 'Move with the joystick', goal: 1, stat: 'moved', reward: 0 },
  { id: 'north',   text: 'Head out into Clover Meadow',       goal: 1, stat: 'enteredWild', reward: 0 },
  { id: 'scope',   text: 'Hold Right-click to scope in',      mobile: 'Tap the scope button', goal: 1, stat: 'scoped', reward: 0 },
  { id: 'tame1',   text: 'Tame your first pal with darts',     goal: 1, stat: 'tamed', reward: 10 },
  { id: 'home1',   text: 'Carry it home to your base',         goal: 1, stat: 'deposited', reward: 15 },
  { id: 'collect', text: 'Step on the green Collect pad',      goal: 1, stat: 'collected', reward: 0 },
  { id: 'rifle2',  text: 'Buy the Meadow Marksman in the Shop', goal: 1, stat: 'rifleTier', reward: 25 },
  { id: 'tame5',   text: 'Tame 5 pals',                        goal: 5, stat: 'tamed', reward: 60 },
  { id: 'buddy',   text: 'Pick a Buddy in the Pals menu',      goal: 1, stat: 'buddySet', reward: 40 },
  { id: 'woods',   text: 'Unlock the gate to Whisper Woods',   goal: 2, stat: 'zones', reward: 80 },
  { id: 'shelter', text: 'Ride out a Glitch Storm in a shelter', goal: 1, stat: 'stormsSurvived', reward: 120 },
  { id: 'rare',    text: 'Tame a Rare pal',                    goal: 1, stat: 'tamedRare', reward: 200 },
  { id: 'canyon',  text: 'Unlock Sunbaked Canyon',             goal: 3, stat: 'zones', reward: 600 },
  { id: 'gold',    text: 'Tame a Gold, Diamond or Rainbow pal', goal: 1, stat: 'tamedMutant', reward: 1500 },
  { id: 'epic',    text: 'Tame an Epic pal',                   goal: 1, stat: 'tamedEpic', reward: 2500 },
  { id: 'frost',   text: 'Unlock Frostpeak',                   goal: 4, stat: 'zones', reward: 8000 },
  { id: 'legend',  text: 'Tame a Legendary pal',               goal: 1, stat: 'tamedLegendary', reward: 20000 },
  { id: 'farm2',   text: 'Upgrade your farm to a Stone Ranch',  goal: 1, stat: 'farmTier', reward: 1500 },
  { id: 'skill1',  text: 'Buy a skill in the Shop and use it',   goal: 1, stat: 'skillsUsed', reward: 2000 },
  { id: 'warp',    text: 'Use a Warp Stone to fast travel',      goal: 1, stat: 'warps', reward: 3000 },
  { id: 'rival',   text: 'Beat a rival on the leaderboard',      goal: 1, stat: 'beatRival', reward: 5000 },
  { id: 'ember',   text: 'Unlock Ember Fields',                goal: 5, stat: 'zones', reward: 60000 },
  { id: 'mythic',  text: 'Tame a Mythic pal',                  goal: 1, stat: 'tamedMythic', reward: 150000 },
  { id: 'lagoon',  text: 'Unlock Coral Lagoon',                goal: 6, stat: 'zones', reward: 400000 },
  { id: 'farm3',   text: 'Build a Golden Ranch',               goal: 2, stat: 'farmTier', reward: 500000 },
  { id: 'grotto',  text: 'Unlock Glowcap Grotto',              goal: 7, stat: 'zones', reward: 1.5e6 },
  { id: 'beatnova', text: 'Out-earn Nova, the sharpest rival', goal: 1, stat: 'beatNova', reward: 3e6 },
  { id: 'bamboo',  text: 'Unlock Bamboo Highlands',            goal: 8, stat: 'zones', reward: 5e6 },
  { id: 'candy',   text: 'Unlock Candy Hills',                 goal: 9, stat: 'zones', reward: 2e7 },
  { id: 'gigantic', text: 'Tame a Gigantic pal',              goal: 1, stat: 'tamedGigantic', reward: 2.5e7 },
  { id: 'farm4',   text: 'Build a Crystal Ranch',              goal: 3, stat: 'farmTier', reward: 3e7 },
  { id: 'thunder', text: 'Unlock Thunder Steppe',              goal: 10, stat: 'zones', reward: 7e7 },
  { id: 'prism',   text: 'Unlock Prism Plateau',               goal: 11, stat: 'zones', reward: 2.5e8 },
  { id: 'bog',     text: 'Unlock Murkmire Bog',                goal: 12, stat: 'zones', reward: 8e8 },
  { id: 'cogwork', text: 'Unlock Cogwork Ruins',               goal: 13, stat: 'zones', reward: 3e9 },
  { id: 'cloud',   text: 'Unlock Cloudtop Isles',              goal: 14, stat: 'zones', reward: 1e10 },
  { id: 'nebula',  text: 'Unlock Starfall Nebula',             goal: 15, stat: 'zones', reward: 4e10 },
  { id: 'rebirth', text: 'Rebirth at the shrine',              goal: 1, stat: 'rebirths', reward: 0 },
];

export const GIFT_INTERVAL = 300; // seconds of play between free gifts
export const BOOST_TIME = 300;    // seconds of x2 income from a rewarded ad

// Short index blurbs.
const BLURBS = {
  pebbit: 'A pocket-sized rock pup that naps in sunny patches.',
  mossling: 'Bouncy moss blob. Leaves a little green footprint wherever it hops.',
  clucklet: 'Struts around the meadow like it owns the place.',
  buzzle: 'A fuzzy bumble that hums when it is happy.',
  snoozle: 'Sleeps eighteen hours a day. The other six it yawns.',
  dandypup: 'Its fluffy collar sheds seeds that grow into flowers.',
  thornhog: 'Rolls into a spiky ball. Aim for the head.',
  fernfox: 'A quick forest fox. Gone the moment it spots you.',
  bramblebat: 'Hangs from twisted branches deep in the woods.',
  tadhopper: 'A springy pond critter that never stops hopping.',
  acornaut: 'Wears its acorn cap like a helmet and guards its stash.',
  owlumen: 'Its eyes glow softly at dusk. Very wise, very nosy.',
  stagbloom: 'Flowers bloom along its antlers every spring.',
  dunebeak: 'A long-legged runner that kicks up canyon dust.',
  shellscorp: 'Armored shell, gentle heart. Darts bounce off its back.',
  cactopus: 'Eight prickly arms and a very slow nap schedule.',
  sunmane: 'Its blazing mane keeps the canyon warm at night.',
  rocktusk: 'A tusked giant of the frost fields. Shrugs off body shots.',
  frostkit: 'A snow kitten that skates across the ice.',
  glacieel: 'Glides through the cold air like it is swimming.',
  aurorowl: 'Trails ribbons of aurora light across the sky.',
  yetibloc: 'Huge, fluffy and much friendlier than it looks.',
  cindercat: 'Blinks between embers. Keep your scope ready.',
  magmole: 'Digs warm tunnels and pops up when you least expect it.',
  volcadrake: 'A little dragon that naps inside volcano vents.',
  pyrephin: 'Swims through the air above the lava, leaving sparks.',
  basaltitan: 'An ancient walking mountain. Takes many darts to calm.',
  starwhisk: 'Fell from the night sky. Nobody knows how many exist.',
  glitchling: 'Appears after a Glitch Storm. Slightly out of sync with reality.',
  clamby: 'Hides in a shell it found on the beach. Aim for the face.',
  puffapuff: 'Puffs up twice its size when startled. Mostly air.',
  tidewing: 'Glides over the lagoon like a kite made of sea water.',
  coralgon: 'A gentle reef dragon. Coral keeps growing on its back.',
  shroomlet: 'Naps under its own glowing cap all day long.',
  lanternmoth: 'Its tail lantern lights the way through the grotto.',
  gloomfang: 'Prowls the dark caves and blinks away from bright light.',
  sporeking: 'Rules the grotto from a throne of soft moss.',
  pandabud: 'Eats bamboo, naps, eats bamboo. Wears a leaf as a hat.',
  koiwisp: 'Swims through the air between the bamboo stalks.',
  cranelord: 'Stands on one leg for hours. Very proud of its crest.',
  lanternfox: 'Its fan of tails glows like paper lanterns at dusk.',
  gummbit: 'Wobbles like jelly when it walks. Smells like cherry.',
  lollipup: 'Covered in sprinkles. Its tail is a swirly lollipop.',
  meringoat: 'Its fleece is whipped cream. Bounces when it runs.',
  sugarwyrm: 'A candy-striped wyrm that loops over the hills.',
  zappip: 'Hops so fast it builds up static. Do not pet.',
  voltram: 'Charges headfirst into storms just for fun.',
  stormhawk: 'Rides the lightning across the steppe.',
  thundrake: 'Its roar is the thunder you hear before the rain.',
  ohmbit: 'A spark that came alive. Almost impossible to pin down.',
  prismite: 'Its crystal shell splits sunlight into rainbows.',
  gemhorn: 'A single crystal horn hums when danger is near.',
  shardowl: 'Wings of glass that chime softly when it flies.',
  prismane: 'Its mane shifts through every color of the rainbow.',
  bogglet: 'Wears a lily pad hat. Lives under it during rain.',
  croakbog: 'Sleeps in the mud. Wakes up very grumpy.',
  willowisp: 'A floating light that leads explorers in circles.',
  swampjaw: 'Lurks under the moss. Armored, sneaky and huge.',
  boltbug: 'Clicks and whirs. Nobody remembers who built it.',
  tickowl: 'Hoots exactly on the hour, every hour.',
  steamhog: 'Puffs steam from its gears when it gets excited.',
  cogtitan: 'The guardian of the ruins. Still running after centuries.',
  nimbup: 'A little cloud that drifts wherever the wind goes.',
  skylamb: 'Grazes on cloud tops and naps on rainbows.',
  zephyrin: 'Its golden halo leaves a trail of warm wind.',
  seraphox: 'A winged fox from above the clouds. Very rarely seen.',
  orbling: 'Floats between the stars, humming a tiny tune.',
  cometail: 'Streaks across the nebula leaving stardust behind.',
  nebulynx: 'Made of the night sky. Its ring tail spins slowly.',
  galaxeon: 'A dragon carrying a galaxy on its wings.',
  voidwhale: 'Swims through space. Older than the stars it eats.',
};
for (const s of SPECIES) if (!s.blurb && BLURBS[s.id]) s.blurb = BLURBS[s.id];
