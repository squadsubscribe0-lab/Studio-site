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
