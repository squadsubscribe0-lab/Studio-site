# Playgama builds

`zips/<game>-playgama.zip` — upload-ready Playgama build of every game (index.html at the zip root).

Games without their own Playgama adapter are built with
`python3 _youtube/make_build.py --playgama "<game folder>" <out>`: it adds `playgama-bridge.js`
+ `pg-boot.js`, removes other portals' SDK tags, and `pg-boot.js` runs `bridge.initialize()` before the game,
routes the game's CrazyGames SDK calls to Playgama ads, sends `game_ready` / `gameplay_started` /
`gameplay_stopped`, and follows Playgama's pause and audio state.

Games with their own Playgama support use it: Arrow Out, Jungle Ladder, Wild Gambit, Astro War,
Beach Volley Clash (`build.py playgama`), Gizmo Galaxy (`build.mjs`), Dune Devourer (`DD_CONFIG.platform`),
Merge Six (`GAME_CFG.portal`), Tiny Dungeon Keeper (Playgama adapter appended to `sdk.js`).
