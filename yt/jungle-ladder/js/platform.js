/* Shared platform adapter. Each portal file (crazygames.js, poki.js, ...) is appended after this
   by build.js and overrides only what that portal needs. The game only talks to window.PLATFORM. */
window.PLATFORM = (function(){
  const P = {
    id:'base',
    sdk:null, user:null,
    features:{ ads:false, rewarded:false, friends:true },
    canInvite:false,
    adsOff:false, adblock:false, adPlaying:false, muted:false, platformPaused:false,
    playing:false, lastRewarded:-1e9, rewardAvailable:true,
    rewardedCooldownMs:120000,
    hooks:{ audio(){}, adWait(){}, mute(){} },

    async init(){},
    loadingStart(){}, loadingStop(){},
    start(){ if(this.playing) return; this.playing = true; this.safe(() => this.onStart()); },
    stop(){ if(!this.playing) return; this.playing = false; this.safe(() => this.onStop()); },
    onStart(){}, onStop(){},
    happy(){}, context(){}, progress(){}, levelUp(){},
    room(){}, leftRoom(){}, onJoinRoom(){},
    inviteLink(){ return null; }, inviteRoom(){ return null; }, instantMultiplayer(){ return false; },
    username(){ return (this.user && (this.user.username || this.user.name)) || ''; },

    storageGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
    storageSet(k, v){ try{ localStorage.setItem(k, v); }catch(e){} },

    /* rewarded availability: some portals (Lagged) must be asked first */
    prepareRewarded(cb){ if(cb) cb(); },
    rewardedReady(){
      return this.features.ads && this.features.rewarded && this.rewardAvailable && !this.adsOff && !this.adblock &&
             performance.now() - this.lastRewarded > this.rewardedCooldownMs;
    },

    /* type: 'midgame' | 'rewarded'. done(true) only when the ad played through (always called exactly once). */
    ad(type, done){
      if(!this.features.ads || this.adsOff || (type === 'rewarded' && !this.features.rewarded)){ done(false); return; }
      this.hooks.adWait(true);
      let settled = false;
      const end = ok => {
        if(settled) return; settled = true; clearTimeout(guard);
        this.adPlaying = false; this.hooks.audio(); this.hooks.adWait(false);
        if(ok && type === 'rewarded') this.lastRewarded = performance.now();
        done(!!ok);
      };
      const opened = () => { this.adPlaying = true; this.hooks.audio(); };
      const guard = setTimeout(() => end(false), type === 'rewarded' ? 90000 : 45000);
      try{ this.showAd(type, opened, end); }catch(e){ end(false); }
    },
    showAd(type, opened, end){ end(false); },

    /* helpers for adapters */
    safe(fn){ try{ return fn(); }catch(e){ return undefined; } },
    loadScript(src, attrs){
      return new Promise(res => {
        const s = document.createElement('script'); s.src = src; s.async = true;
        if(attrs) Object.keys(attrs).forEach(k => s.setAttribute(k, attrs[k]));
        s.onload = () => res(true); s.onerror = () => res(false);
        document.head.appendChild(s);
      });
    },
    timeout(ms){ return new Promise(r => setTimeout(r, ms)); }
  };
  return P;
})();

/* YouTube Playables SDK — https://developers.google.com/youtube/gaming/playables
   The SDK tag (https://www.youtube.com/game_api/v1) is the first script in <head>.
   Playables allows no outside connections, so friend matches are off in this build.
   Progress goes through ytgame.game.saveData / loadData only (no localStorage inside Playables). */
Object.assign(window.PLATFORM, {
  id:'youtube',
  features:{ ads:true, rewarded:true, friends:false },
  _data:{}, _loaded:false, _saveT:0,
  get yt(){ return (window.ytgame && window.ytgame.IN_PLAYABLES_ENV) ? window.ytgame : null; },
  async init(){
    const g = this.yt;
    if(!g){ this.features.ads = false; return; }
    this.sdk = g;
    // firstFrameReady must come before anything else is awaited
    this.safe(() => g.game.firstFrameReady());
    this.safe(() => { this.muted = !g.system.isAudioEnabled(); this.hooks.audio(); });
    this.safe(() => g.system.onAudioEnabledChange(on => { this.muted = !on; this.hooks.audio(); }));
    this.safe(() => g.system.onPause(() => { this.platformPaused = true; this.hooks.audio(); }));
    this.safe(() => g.system.onResume(() => { this.platformPaused = false; this.hooks.audio(); }));
    try{ const raw = await g.game.loadData(); this._data = raw ? (JSON.parse(raw) || {}) : {}; }catch(e){ this._data = {}; }
    this._loaded = true;
  },
  loadingStop(){ this.safe(() => this.sdk && this.sdk.game.gameReady()); },
  storageGet(k){
    if(this.sdk) return this._data[k] != null ? String(this._data[k]) : null;
    try{ return localStorage.getItem(k); }catch(e){ return null; }
  },
  storageSet(k, v){
    if(!this.sdk){ try{ localStorage.setItem(k, v); }catch(e){} return; }
    this._data[k] = String(v);
    if(!this._loaded) return;
    clearTimeout(this._saveT);
    this._saveT = setTimeout(() => this.safe(() => this.sdk.game.saveData(JSON.stringify(this._data)).catch(() => {})), 500);
  },
  showAd(type, opened, end){
    if(!this.sdk) return end(false);
    opened();
    if(type === 'rewarded') this.sdk.ads.requestRewardedAd('reward').then(ok => end(!!ok)).catch(() => end(false));
    else this.sdk.ads.requestInterstitialAd().then(() => end(true)).catch(() => end(false));
  }
});
