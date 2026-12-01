# YouTube Playables builds

Every game in this repo has a `youtube-playables/` folder (Jungle Ladder: `builds/youtube/`,
UnoChess: `builds/youtube-playables/`) plus a matching `.zip` with `index.html` at the zip root,
ready to upload once YouTube gives Playables access.

## How the builds are made

```
python3 _youtube/make_build.py "<game source folder>" "<game>/youtube-playables" [--hide "#onlineBtn"] [--exclude name ...]
```

`make_build.py` copies the game and edits only `index.html`:

1. `https://www.youtube.com/game_api/v1` and `playables-boot.js` become the first scripts in `<head>`.
2. Other portals' SDK tags (CrazyGames, Playgama, Poki, ...) and Google Fonts links are removed.
3. The game's own `<script>` tags become `type="text/yt-defer"`, so they run only after the save is loaded.
4. `--hide` hides online-only buttons (PeerJS needs outside servers, which Playables does not allow).

`playables-boot.js` does the rest, so the game code itself is unchanged:

| Requirement | How |
|---|---|
| `firstFrameReady()` | when the loading screen first paints |
| `gameReady()` | when the game calls CrazyGames `loadingStop()` / `gameplayStart()`, or 4 s after boot |
| Saves only through `saveData` / `loadData` | `localStorage` is swapped for an in-memory store, filled from `loadData()` before the game runs and written back with `saveData()` |
| `onPause` / `onResume` | game loop (`requestAnimationFrame`) and its clock are frozen, Web Audio suspended, `<audio>` paused |
| `isAudioEnabled` / `onAudioEnabledChange` | every AudioContext and media element is muted |
| Ads | the game's CrazyGames SDK calls go to a stub that shows YouTube interstitial / rewarded ads |
| No outside connections | remote scripts are skipped, `Peer` (PeerJS) always fails, `window.open` does nothing |

Outside YouTube the same folder still runs normally (no ads, normal localStorage), so it can be hosted for testing.

Rebuild a game's YouTube folder after changing the game.

Games with their own platform system use it instead:
- Jungle Ladder: `src/platforms/youtube.js`, `node build.js youtube`
- Astro War: Playgama Bridge picks YouTube by itself (`dist/astro-war-youtube.zip`)
- UnoChess: `builds/youtube-playables/` from its own build tool
