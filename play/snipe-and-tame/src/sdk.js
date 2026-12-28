// One adapter for every web portal Snipe & Tame ships to.
// The portal build sets window.PORTAL (and any IDs) in index.html and loads that
// portal's own SDK script from the portal's official address; see tools/build.mjs.
// With no portal (self-hosted / standalone) rewarded features are simply granted
// and ad breaks are skipped, so the game always works with no SDK at all.
import { setMuted, suspend } from './audio.js';

export const SDK = { name: 'none', hasAds: false, adPlaying: false, paused: false };
const W = typeof window !== 'undefined' ? window : {};
let A = null, playing = false, lastMidgame = 0, firstPlay = 0;

const timeout = (p, ms, v) => Promise.race([p, new Promise(r => setTimeout(() => r(v), ms))]);
const waitFor = (test, ms) => new Promise(res => {
  const t0 = Date.now();
  (function poll() { const v = test(); if (v) return res(v); if (Date.now() - t0 > ms) return res(null); setTimeout(poll, 50); })();
});

// mute + pause while an ad or the portal asks
function adStart() { SDK.adPlaying = true; setMuted(true); suspend(true); }
function adEnd() { SDK.adPlaying = false; if (!SDK.paused) { setMuted(false); suspend(false); } }
function platformPause(on) { SDK.paused = on; if (on) { setMuted(true); suspend(true); } else if (!SDK.adPlaying) { setMuted(false); suspend(false); } }

// Portal events that come through the inline GD_OPTIONS / SDK_OPTIONS onEvent hook
const evWaiters = [];
if (W.addEventListener) W.addEventListener('portalsdk', e => {
  const name = e.detail && e.detail.name;
  if (name === 'SDK_GAME_PAUSE') adStart();
  if (name === 'SDK_GAME_START') adEnd();
  for (const w of evWaiters.slice()) w(name);
});
const onceEvent = (names, ms) => new Promise(res => {
  const f = n => { if (names.includes(n)) { evWaiters.splice(evWaiters.indexOf(f), 1); res(n); } };
  evWaiters.push(f);
  setTimeout(() => { const i = evWaiters.indexOf(f); if (i >= 0) { evWaiters.splice(i, 1); res(null); } }, ms);
});

// ---------- adapters ----------
// Each: init() -> bool, loadingStart/Stop, start/stop, happy, midgame() -> Promise, rewarded() -> Promise<bool>,
// pull() -> Promise<string|null> and push(str) for cloud saves where the portal offers them.
const ADAPTERS = {
  crazygames: {
    async init() { const s = await waitFor(() => W.CrazyGames && W.CrazyGames.SDK, 4000); if (!s) return false; await s.init(); this.s = s; return true; },
    loadingStart() { this.s.game.loadingStart(); }, loadingStop() { this.s.game.loadingStop(); },
    start() { this.s.game.gameplayStart(); }, stop() { this.s.game.gameplayStop(); }, happy() { this.s.game.happytime(); },
    ad(type) {
      return new Promise(res => this.s.ad.requestAd(type, {
        adStarted: adStart, adFinished: () => { adEnd(); res(true); }, adError: () => { adEnd(); res(false); },
      }));
    },
    midgame() { return this.ad('midgame'); }, rewarded() { return this.ad('rewarded'); },
    async pull(k) { return this.s.data.getItem(k); }, push(k, v) { this.s.data.setItem(k, v); },
  },
  poki: {
    async init() { const s = await waitFor(() => W.PokiSDK, 4000); if (!s) return false; await s.init().catch(() => {}); this.s = s; return true; },
    loadingStop() { this.s.gameLoadingFinished(); },
    start() { this.s.gameplayStart(); }, stop() { this.s.gameplayStop(); },
    midgame() { return this.s.commercialBreak(adStart).then(() => { adEnd(); return true; }, () => { adEnd(); return false; }); },
    rewarded() { return this.s.rewardedBreak({ size: 'medium', onStart: adStart }).then(ok => { adEnd(); return !!ok; }, () => { adEnd(); return false; }); },
  },
  gamedistribution: {
    async init() { const s = await waitFor(() => W.gdsdk && W.gdsdk.showAd, 6000); if (!s) return false; this.s = W.gdsdk; return true; },
    async show(type) {
      let rewarded = false;
      const watch = onceEvent(['SDK_REWARDED_WATCH_COMPLETE'], 120000).then(n => { if (n) rewarded = true; });
      try {
        const p = type ? this.s.showAd(type) : this.s.showAd();
        if (p && p.then) { await p; } else { await onceEvent(['SDK_GAME_START'], 60000); }
        await timeout(watch, 300);
      } catch (e) { adEnd(); return false; }
      adEnd();
      return type ? rewarded : true;
    },
    midgame() { return this.show(); }, rewarded() { return this.show('rewarded'); },
  },
  gamemonetize: {
    // GameMonetize documents interstitials only (sdk.showBanner); there is no rewarded call,
    // so "watch an ad" buttons show an interstitial and grant the reward once it closes.
    async init() { const s = await waitFor(() => W.sdk && W.sdk.showBanner, 6000); if (!s) return false; this.s = W.sdk; return true; },
    async show() { const done = onceEvent(['SDK_GAME_START'], 60000); this.s.showBanner(); await done; adEnd(); return true; },
    midgame() { return this.show(); }, rewarded() { return this.show(); },
  },
  gamepix: {
    // GamePix syncs the browser's localStorage itself, so saves need nothing extra here.
    async init() {
      const s = await waitFor(() => W.GamePix, 4000); if (!s) return false; this.s = s;
      if (s.events && s.events.on) { s.events.on('pause', () => platformPause(true)); s.events.on('resume', () => platformPause(false)); }
      else { s.pause = () => platformPause(true); s.resume = () => platformPause(false); }
      return true;
    },
    loadingStart() { this.s.loading(10); }, loadingStop() { this.s.loading(100); return this.s.loaded(); },
    happy() { this.s.happyMoment(); },
    async midgame() { adStart(); try { const r = await this.s.interstitialAd(); return !!(r && r.success); } catch (e) { return false; } finally { adEnd(); } },
    async rewarded() { adStart(); try { const r = await this.s.rewardAd(); return !!(r && r.success); } catch (e) { return false; } finally { adEnd(); } },
  },
  lagged: {
    async init() {
      const s = await waitFor(() => W.LaggedAPI, 6000); if (!s) return false; this.s = s;
      s.init(W.LAGGED_DEV_ID, W.LAGGED_PUBLISHER_ID); return true;
    },
    midgame() { return new Promise(res => { adStart(); this.s.APIAds.show(() => { adEnd(); res(true); }); }); },
    rewarded() {
      return new Promise(res => {
        let settled = false; const end = ok => { if (settled) return; settled = true; adEnd(); res(ok); };
        this.s.GEvents.reward((ok, showAd) => { if (ok && showAd) { adStart(); showAd(); } else end(false); }, ok => end(!!ok));
        setTimeout(() => end(false), 90000);
      });
    },
  },
  playgama: {
    async init() {
      const b = await waitFor(() => W.bridge, 6000); if (!b) return false; this.b = b;
      await b.initialize();
      const E = b.EVENT_NAME || {};
      if (E.PAUSE_STATE_CHANGED) b.platform.on(E.PAUSE_STATE_CHANGED, p => platformPause(!!p));
      if (E.AUDIO_STATE_CHANGED) b.platform.on(E.AUDIO_STATE_CHANGED, on => { if (!SDK.adPlaying) setMuted(!on); });
      return true;
    },
    loadingStop() { this.b.platform.sendMessage('game_ready'); },
    start() { this.b.platform.sendMessage('gameplay_started'); }, stop() { this.b.platform.sendMessage('gameplay_stopped'); },
    watch(evName, call, okState) {
      return new Promise(res => {
        let got = false, done = false;
        const E = this.b.EVENT_NAME;
        const h = state => {
          if (state === 'opened') adStart();
          if (state === 'rewarded') got = true;
          if ((state === 'closed' || state === 'failed') && !done) { done = true; this.b.advertisement.off && this.b.advertisement.off(E[evName], h); adEnd(); res(okState ? got : state === 'closed'); }
        };
        this.b.advertisement.on(E[evName], h);
        call();
        setTimeout(() => { if (!done) { done = true; adEnd(); res(okState ? got : false); } }, 90000);
      });
    },
    midgame() { return this.watch('INTERSTITIAL_STATE_CHANGED', () => this.b.advertisement.showInterstitial('break'), false); },
    rewarded() { return this.watch('REWARDED_STATE_CHANGED', () => this.b.advertisement.showRewarded('reward'), true); },
    async pull(k) { return this.b.storage.get(k); }, push(k, v) { this.b.storage.set(k, v); },
  },
  y8: {
    async init() {
      const y = await waitFor(() => W.y8 && W.y8.sdk, 6000); if (!y) return false;
      this.s = W.y8.sdk();
      this.s.init({ appId: W.Y8_APP_ID, autoLogin: false }, { gameId: W.Y8_GAME_ID, preloadAdBreaks: 'auto', sound: 'on' });
      return true;
    },
    show(type) {
      return new Promise(res => {
        let viewed = false, done = false; const end = ok => { if (done) return; done = true; adEnd(); res(ok); };
        const o = {
          type, name: type === 'reward' ? 'reward-ad' : 'break',
          beforeAd: adStart, afterAd: adEnd,
          adBreakDone: () => end(type === 'reward' ? viewed : true),
        };
        if (type === 'reward') { o.beforeReward = showAdFn => showAdFn(); o.adViewed = () => { viewed = true; }; o.adDismissed = () => { viewed = false; }; }
        const p = this.s.showAd(o); if (p && p.catch) p.catch(() => end(false));
        setTimeout(() => end(type === 'reward' ? viewed : true), 90000);
      });
    },
    midgame() { return this.show('start'); }, rewarded() { return this.show('reward'); },
  },
  yandex: {
    async init() {
      const Y = await waitFor(() => W.YaGames, 6000); if (!Y) return false;
      this.s = await Y.init();
      this.s.on && this.s.on('game_api_pause', () => platformPause(true));
      this.s.on && this.s.on('game_api_resume', () => platformPause(false));
      try { this.p = await timeout(this.s.getPlayer(), 3000, null); } catch (e) { this.p = null; }
      return true;
    },
    loadingStop() { const L = this.s.features && this.s.features.LoadingAPI; L && L.ready(); },
    start() { const G = this.s.features && this.s.features.GameplayAPI; G && G.start(); },
    stop() { const G = this.s.features && this.s.features.GameplayAPI; G && G.stop(); },
    midgame() {
      return new Promise(res => this.s.adv.showFullscreenAdv({ callbacks: {
        onOpen: adStart, onClose: shown => { adEnd(); res(!!shown); }, onError: () => { adEnd(); res(false); },
      } }));
    },
    rewarded() {
      return new Promise(res => {
        let got = false;
        this.s.adv.showRewardedVideo({ callbacks: {
          onOpen: adStart, onRewarded: () => { got = true; }, onClose: () => { adEnd(); res(got); }, onError: () => { adEnd(); res(false); },
        } });
      });
    },
    async pull(k) { if (!this.p) return null; const d = await this.p.getData([k]); return d && d[k] ? d[k] : null; },
    push(k, v) { this.p && this.p.setData({ [k]: v }); },
  },
};

const call = (fn, ...a) => { try { return A && A[fn] ? A[fn](...a) : undefined; } catch (e) { return undefined; } };

export async function initSdk() {
  const name = W.PORTAL;
  const ad = ADAPTERS[name];
  if (!ad) return;
  try {
    const ok = await timeout(ad.init(), 8000, false);
    if (ok) { A = ad; SDK.name = name; SDK.hasAds = !!(ad.midgame || ad.rewarded); }
  } catch (e) { A = null; }
}
export function loadingStart() { call('loadingStart'); }
export function loadingStop() { call('loadingStop'); }
export function gameplayStart() { if (playing) return; playing = true; if (!firstPlay) firstPlay = Date.now(); call('start'); }
export function gameplayStop() { if (!playing) return; playing = false; call('stop'); }
export function happytime() { call('happy'); }

async function runAd(kind) {
  if (!A || !A[kind]) return kind === 'rewarded';
  const wasPlaying = playing;
  gameplayStop();
  let ok = false;
  try { ok = await timeout(Promise.resolve(A[kind]()), 120000, false); } catch (e) { ok = false; }
  if (SDK.adPlaying) adEnd();
  if (wasPlaying) gameplayStart();
  return kind === 'rewarded' ? !!ok : true;
}
// A short break at a natural pause (rebirth, back at base). Paced here too:
// never in the first two minutes of play and at most once every three minutes.
export function midgameAd(force = false) {
  const now = Date.now();
  if (!A || !A.midgame) return Promise.resolve(false);
  if (!force && (!firstPlay || now - firstPlay < 120000 || now - lastMidgame < 180000)) return Promise.resolve(false);
  lastMidgame = now;
  return runAd('midgame');
}
// Resolves true when the player earned the reward.
export const rewardedAd = () => runAd('rewarded');

// ---------- cloud saves ----------
// Where the portal keeps player data (CrazyGames, Playgama, Yandex) the save is mirrored there;
// on start the newer of the local and cloud copies wins.
export async function pullCloudSave(key) {
  if (!A || !A.pull) return null;
  try { return await timeout(A.pull(key), 3000, null); } catch (e) { return null; }
}
let pushT = 0, pending = null;
export function pushCloudSave(key, json, now = false) {
  if (!A || !A.push) return;
  pending = [key, json];
  const t = Date.now();
  if (!now && t - pushT < 20000) return;
  pushT = t;
  try { A.push(pending[0], pending[1]); } catch (e) {}
  pending = null;
}
