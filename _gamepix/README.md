# GamePix builds

`zips/<game>-gamepix.zip` — upload-ready GamePix build of every game (index.html at the zip root).

Built with `python3 _youtube/make_build.py --gamepix "<game folder>" <out>`: the GamePix SDK v3 tag is the
first script in `<head>`, then `gp-boot.js`, which routes the game's CrazyGames SDK calls to GamePix
(`loading()` / `loaded()`, `happyMoment()`, `interstitialAd()` / `rewardAd()`), saves through
`GamePix.localStorage`, and blocks outside resources (online play, remote scripts, Google Fonts) as GamePix requires.

Own GamePix support: Jungle Ladder (`node build.js gamepix`), Tiny Dungeon Keeper (adapter appended to `sdk.js`).
Merge Six and Dune Devourer are built from their CrazyGames mode; Astro War from its web build (no ads).
