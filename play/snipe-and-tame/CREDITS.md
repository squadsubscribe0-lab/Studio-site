# Snipe & Tame — Credits and licences

## Original work (made for this game)
- Game design, all code in `src/`, `index.html`, `style.css`, `tools/`.
- All 3D models: built in code from coloured blocks (`src/models.js`, `src/world.js`, `src/base.js`). No downloaded model files.
- All textures: drawn in code (`src/textures.js`). The inline SVG icons in `style.css` are kept as fallbacks.
- Music for the base and the wild (`assets/audio/music/base.mp3`, `wild.mp3`): original compositions written for this game, rendered with the GeneralUser GS soundfont (see below).
- Storm siren and storm wind bed (`storm_siren.mp3`, `storm_wind_loop.mp3`): synthesised for this game, layered with CC0 samples listed below.
- Fallback sound: every sound and the music are also synthesised live with the Web Audio API (`src/audio.js`), used if a file has not loaded.
- All 71 creatures, their names and their looks are original designs, and so are the four AI rivals (Nova, PixelPaws, Blocky_Bea, TurboTamer), their avatars and their ranches.
- The 15 biomes, the 6 ranch tiers, the skill icons (inline SVG in `src/ui.js`) and the warp and chat icons (inline SVG in `style.css`) are made in code for this game.
- Visual effects (dart trail, sparks, beams, rings, emote bubbles, weather particles, butterflies), the avatar face sheet and the camera cinematics are all generated in code (`src/cine.js`, `src/ambient.js`, `src/textures.js`, `src/weapon.js`).
- No AI-generated model or audio files are included in this build.

## Art supplied by the game's owner
- HUD icons (`assets/icons/*.webp`) cut from the owner's icon sheet, and the title background (`assets/ui/title-bg.jpg`) and store thumbnails (`../store/thumbnails/`) made from the owner's two key-art images. All three source images were made by the owner with ForgeGUI (an AI image tool), so tell a portal that asks about AI-generated content. The ForgeGUI watermark is cropped off every derived image.

## Third-party
| Asset | Author | Licence | File |
|---|---|---|---|
| three.js r170 (3D engine) | three.js authors | MIT | `vendor/three.module.min.js`, licence in `vendor/THREE-LICENSE.txt` |
| Lilita One (title font) | Juan Montoreano | SIL Open Font License 1.1 | `assets/fonts/lilita-one-*.woff2`, licence in `assets/fonts/LilitaOne-OFL.txt` |
| Fredoka (UI font) | Milena Brandão / Hafontia | SIL Open Font License 1.1 | `assets/fonts/fredoka-*.woff2`, licence in `assets/fonts/Fredoka-OFL.txt` |

| Sound effects (most layers) | Wyzowl, "SFX Kit" (https://github.com/wyzowl/sfx-kit), taken from the npm package @fastmotion/sfx 0.6.0 | CC0 1.0 | layered into `assets/audio/sfx/*.mp3`; CC0 text in `assets/audio/CC0-1.0.txt` |
| Coin and landing sounds | Kenney (https://www.kenney.nl) sound packs (Impact, Interface, RPG Audio, Sci-fi, Digital Audio), taken from the npm package @netforge/asset-library-files 0.2.0, whose NOTICE quotes each pack's "Creative Commons Zero, CC0" licence | CC0 1.0 | `coin.mp3`, `land.mp3` |
| Storm music: "Battle Theme A" | cynicmusic (https://opengameart.org/content/battle-theme-a), via the same npm package | CC0 1.0 | `assets/audio/music/storm.mp3` (re-encoded, loudness matched) |
| GeneralUser GS 1.471 soundfont (used to render the base and wild music; not shipped) | S. Christian Collins | "You may use GeneralUser GS without restriction for your own music creation, private or commercial." | none |
| spessasynth_core (renderer used offline; not shipped) | spessasus | Apache 2.0 | none |

The sound mixes (which sample goes into which sound) and the build scripts are original. CC0 asks for no credit; it is given here anyway.

Both fonts may be bundled and redistributed with the game; the OFL only forbids selling the font files on their own and requires the licence text to travel with them (it does, above).

## Branding note
The game uses a chunky "blocky avatar" art style but contains no Roblox assets, logos, names or trademarks, and no creatures from any other game. Keep it that way in store listings: describe it as "blocky" or "brick-style", not as a Roblox game.
