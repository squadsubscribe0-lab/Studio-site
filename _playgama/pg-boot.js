/* =====================================================================
   Playgama Bridge boot layer (shared by every game in this repo)

   Load order in index.html:
     1. <script src="playgama-bridge.js"></script>   (+ playgama-bridge-config.json next to it)
     2. <script src="pg-boot.js"></script>
     3. the game's own scripts, rewritten to type="text/yt-defer"

   - bridge.initialize() runs before the game starts.
   - window.CrazyGames.SDK is replaced by a stub that routes ads to Playgama
     interstitial / rewarded ads, and loadingStop / gameplayStart send game_ready,
     so the game code did not need changing.
   - Playgama pause / audio state freeze the game loop and mute all audio.
   - Saves stay in localStorage (Playgama keeps it per game). Online play is left as is.
   ===================================================================== */
(function(){
  "use strict";
  var W = window, D = document;
  var yt = null, BR = W.bridge || null, bridgeOK = false;
  var safe = function(fn, fb){ try{ return fn(); }catch(e){ return fb; } };
  var PB = W.PlaygamaBoot = { bridge: BR, paused: false, muted: false, ready: false };

  /* ---------------- audio + pause control ---------------- */
  var contexts = [], media = new Set(), mutedByUs = new Set(), pausedByUs = new Set();
  function audioBlocked(){ return PB.paused || PB.muted; }

  ["AudioContext", "webkitAudioContext"].forEach(function(name){
    var Orig = W[name]; if(!Orig) return;
    var origResume = Orig.prototype.resume;
    function Tracked(){
      var ctx = new (Function.prototype.bind.apply(Orig, [null].concat([].slice.call(arguments))))();
      contexts.push(ctx);
      if(audioBlocked()) safe(function(){ ctx.suspend(); });
      return ctx;
    }
    Tracked.prototype = Orig.prototype;
    Orig.prototype.resume = function(){
      if(audioBlocked()) return Promise.resolve();
      return origResume.apply(this, arguments);
    };
    PB["_resume_" + name] = origResume;
    W[name] = Tracked;
  });

  var origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function(){
    media.add(this);
    if(PB.muted && !this.muted){ this.muted = true; mutedByUs.add(this); }
    if(PB.paused){ pausedByUs.add(this); return Promise.resolve(); }
    return origPlay.apply(this, arguments);
  };

  function allMedia(){
    safe(function(){ D.querySelectorAll("audio,video").forEach(function(m){ media.add(m); }); });
    return Array.from(media);
  }
  function applyAudio(){
    var block = audioBlocked();
    contexts.forEach(function(ctx){
      safe(function(){
        if(block){ if(ctx.state === "running") ctx.suspend(); }
        else if(ctx.state === "suspended") (PB._resume_AudioContext || PB._resume_webkitAudioContext).call(ctx);
      });
    });
    allMedia().forEach(function(m){
      if(PB.muted){ if(!m.muted){ m.muted = true; mutedByUs.add(m); } }
      else if(mutedByUs.has(m)){ m.muted = false; mutedByUs.delete(m); }
      if(PB.paused){ if(!m.paused){ pausedByUs.add(m); safe(function(){ m.pause(); }); } }
      else if(pausedByUs.has(m)){ pausedByUs.delete(m); safe(function(){ origPlay.call(m).catch(function(){}); }); }
    });
    settingsListeners.forEach(function(fn){ safe(function(){ fn({ muteAudio: PB.muted, disableChat: true }); }); });
  }

  /* freeze the game loop while YouTube has paused us; the clock the game sees skips the pause */
  var origRAF = W.requestAnimationFrame.bind(W), origNow = performance.now.bind(performance);
  var held = [], pausedAt = 0, pausedTotal = 0;
  performance.now = function(){ return (PB.paused ? pausedAt : origNow()) - pausedTotal; };
  W.requestAnimationFrame = function(cb){
    if(PB.paused){ held.push(cb); return -held.length; }
    return origRAF(function(){ cb(performance.now()); });
  };
  function setPaused(on){
    if(on === PB.paused) return;
    if(on){ pausedAt = origNow(); PB.paused = true; }
    else{
      pausedTotal += origNow() - pausedAt; PB.paused = false;
      var q = held; held = []; q.forEach(function(cb){ W.requestAnimationFrame(cb); });
    }
    applyAudio();
    safe(function(){ D.dispatchEvent(new Event(on ? "playables-pause" : "playables-resume")); });
  }
  PB.setPaused = setPaused;

  /* ---------------- storage ---------------- */
  var cloud = {}, saveTimer = 0, loaded = !yt;
  function scheduleSave(){
    if(!yt || !loaded) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function(){
      safe(function(){ yt.game.saveData(JSON.stringify(cloud)).catch(function(){}); });
    }, 500);
  }
  var memStore = {
    getItem: function(k){ k = String(k); return Object.prototype.hasOwnProperty.call(cloud, k) ? cloud[k] : null; },
    setItem: function(k, v){ cloud[String(k)] = String(v); scheduleSave(); },
    removeItem: function(k){ delete cloud[String(k)]; scheduleSave(); },
    clear: function(){ cloud = {}; scheduleSave(); },
    key: function(i){ return Object.keys(cloud)[i] || null; },
    get length(){ return Object.keys(cloud).length; }
  };
  if(yt){
    safe(function(){ Object.defineProperty(W, "localStorage", { configurable: true, get: function(){ return memStore; } }); });
  }
  PB.storage = yt ? memStore : safe(function(){ return W.localStorage; }, memStore);

  /* ---------------- CrazyGames SDK v3 stub -> Playgama ---------------- */
  var settingsListeners = [];
  var lastInterstitial = 0;
  function gameReady(){
    if(PB.ready) return; PB.ready = true;
    safe(function(){ bridgeOK && BR.platform.sendMessage('game_ready'); });
  }
  PB.gameReady = gameReady;
  var adWait = null;
  function requestAd(type, cb){
    cb = cb || {};
    var call = function(fn, a){ safe(function(){ fn && fn(a); }); };
    var rewarded = type === "rewarded";
    if(!bridgeOK || adWait || !(rewarded ? BR.advertisement.isRewardedSupported : BR.advertisement.isInterstitialSupported)){
      call(cb.adError, { code: "unfilled", message: "No ad" }); return Promise.resolve();
    }
    return new Promise(function(res){
      var seen = false, got = false, done = false;
      adWait = function(kind, st){
        if(kind !== (rewarded ? "r" : "i")) return;
        seen = true;
        if(st === "opened") call(cb.adStarted);
        if(st === "rewarded") got = true;
        if(st === "closed" || st === "failed"){
          finish(st === "failed" || (rewarded && !got) ? "err" : "ok");
        }
      };
      function finish(r){
        if(done) return; done = true; adWait = null;
        if(r === "ok") call(cb.adFinished); else call(cb.adError, { code: "unfilled", message: "Ad not shown" });
        res();
      }
      setTimeout(function(){ if(!seen) finish("err"); }, 3000);   // platform skipped it (minimum delay etc.)
      setTimeout(function(){ finish(rewarded && !got ? "err" : "ok"); }, 120000);
      try{ rewarded ? BR.advertisement.showRewarded() : BR.advertisement.showInterstitial(); }catch(e){ finish("err"); }
    });
  }
  var cgStub = {
    environment: "crazygames", isQaTool: false,
    init: function(){ return Promise.resolve(); },
    ad: {
      requestAd: requestAd,
      hasAdblock: function(){ return Promise.resolve(false); },
      prefetchAd: function(){}
    },
    banner: {
      requestBanner: function(){ return Promise.resolve(); },
      requestResponsiveBanner: function(){ return Promise.resolve(); },
      requestOverlayBanner: function(){}, clearBanner: function(){}, clearAllBanners: function(){}
    },
    game: {
      settings: { disableChat: true, muteAudio: false },
      isInstantMultiplayer: false, link: "",
      loadingStart: function(){}, loadingStop: function(){ gameReady(); },
      gameplayStart: function(){ gameReady(); safe(function(){ bridgeOK && BR.platform.sendMessage('gameplay_started'); }); },
      gameplayStop: function(){ safe(function(){ bridgeOK && BR.platform.sendMessage('gameplay_stopped'); }); },
      happytime: function(){}, sdkGameLoadingStart: function(){}, sdkGameLoadingStop: function(){ gameReady(); },
      inviteLink: function(){ return ""; }, showInviteButton: function(){ return ""; }, hideInviteButton: function(){},
      getInviteParam: function(){ return null; },
      addSettingsChangeListener: function(fn){ settingsListeners.push(fn); },
      removeSettingsChangeListener: function(fn){ settingsListeners = settingsListeners.filter(function(f){ return f !== fn; }); },
      addJoinRoomListener: function(){}, removeJoinRoomListener: function(){}
    },
    user: {
      isUserAccountAvailable: false,
      systemInfo: { countryCode: "US", locale: "en-US", device: { type: /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop" }, os: {}, browser: {} },
      getUser: function(){ return Promise.resolve(null); },
      showAuthPrompt: function(){ return Promise.reject({ code: "userNotAuthenticated" }); },
      showAccountLinkPrompt: function(){ return Promise.reject({ code: "userNotAuthenticated" }); },
      getUserToken: function(){ return Promise.reject({ code: "userNotAuthenticated" }); },
      getXsollaUserToken: function(){ return Promise.reject({ code: "userNotAuthenticated" }); },
      addAuthListener: function(){}, removeAuthListener: function(){},
      addScore: function(){}, submitScore: function(){}
    },
    data: {
      getItem: function(k){ return PB.storage.getItem(k); },
      setItem: function(k, v){ PB.storage.setItem(k, v); },
      removeItem: function(k){ PB.storage.removeItem(k); },
      clear: function(){ PB.storage.clear(); },
      syncUnityGameData: function(){}
    },
    analytics: { trackOrder: function(){} }
  };
  var cgObj = { SDK: cgStub };
  safe(function(){ Object.defineProperty(W, "CrazyGames", { configurable: true, get: function(){ return cgObj; }, set: function(){} }); });

  /* ---------------- no outside connections ---------------- */
  function NoPeer(){
    var self = this, handlers = {};
    this.id = null; this.open = false; this.destroyed = false; this.disconnected = true;
    this.on = function(ev, fn){ (handlers[ev] = handlers[ev] || []).push(fn); return self; };
    this.off = function(){ return self; };
    this.connect = function(){ var c = new NoPeer(); setTimeout(function(){ c._emit("error", { type: "network" }); }, 0); return c; };
    this.destroy = function(){ self.destroyed = true; }; this.disconnect = function(){}; this.reconnect = function(){};
    this.close = function(){}; this.send = function(){};
    this._emit = function(ev, a){ (handlers[ev] || []).forEach(function(fn){ safe(function(){ fn(a); }); }); };
    setTimeout(function(){
      var e = new Error("Online play is not available on YouTube Playables."); e.type = "network";
      self._emit("error", e);
    }, 0);
  }
  /* other portals' SDKs that a game tries to load at runtime are skipped; their onload still fires */
  function isForeignScript(n){
    if(!n || n.tagName !== "SCRIPT" || !n.src) return false;
    try{ var u = new URL(n.src, location.href); return u.origin !== location.origin && !/(^|\.)youtube\.com$/.test(u.hostname); }catch(e){ return false; }
  }
  ["appendChild", "insertBefore"].forEach(function(m){
    var orig = Node.prototype[m];
    Node.prototype[m] = function(n){
      if(isForeignScript(n)){
        setTimeout(function(){ safe(function(){ n.onload && n.onload(new Event("load")); n.dispatchEvent(new Event("load")); }); }, 0);
        return n;
      }
      return orig.apply(this, arguments);
    };
  });

  if(yt){
    safe(function(){ Object.defineProperty(W, "Peer", { configurable: true, get: function(){ return NoPeer; }, set: function(){} }); });
    W.open = function(){ return null; };
  }

  /* ---------------- deferred boot ---------------- */
  /* scripts that run after the page has loaded still get their DOMContentLoaded / load handlers */
  var booting = false;
  [W, D].forEach(function(target){
    var origAdd = target.addEventListener;
    target.addEventListener = function(type, fn, opts){
      if(booting && fn && ((type === "DOMContentLoaded" && D.readyState !== "loading") || (type === "load" && target === W && D.readyState === "complete"))){
        setTimeout(function(){ safe(function(){ typeof fn === "function" ? fn.call(target, new Event(type)) : fn.handleEvent(new Event(type)); }); }, 0);
        return;
      }
      return origAdd.apply(this, arguments);
    };
  });

  function runDeferred(){
    var list = Array.from(D.querySelectorAll('script[type="text/yt-defer"]'));
    booting = true;
    var onloadBefore = W.onload;
    var i = 0;
    (function next(){
      if(i >= list.length){
        setTimeout(function(){
          if(D.readyState === "complete" && typeof W.onload === "function" && W.onload !== onloadBefore) safe(function(){ W.onload(new Event("load")); });
          booting = false;
        }, 0);
        setTimeout(gameReady, 4000);
        return;
      }
      var old = list[i++], s = D.createElement("script");
      for(var a = 0; a < old.attributes.length; a++){
        var at = old.attributes[a];
        if(at.name !== "type" && at.name !== "data-type") s.setAttribute(at.name, at.value);
      }
      var t = old.getAttribute("data-type"); if(t) s.type = t;
      if(old.src){
        // modules run in order anyway; classic scripts must finish loading before the next one
        if(t === "module"){ s.src = old.src; old.parentNode.replaceChild(s, old); next(); }
        else{ s.async = false; s.onload = s.onerror = next; s.src = old.src; old.parentNode.replaceChild(s, old); }
      } else {
        s.textContent = old.textContent; old.parentNode.replaceChild(s, old); next();
      }
    })();
  }

  var domReady = new Promise(function(res){
    if(D.readyState !== "loading") res(); else D.addEventListener("DOMContentLoaded", res);
  });
  var dataReady = !BR ? Promise.resolve() : new Promise(function(res){
    var done = false, fin = function(){ if(!done){ done = true; res(); } };
    try{
      BR.initialize().then(function(){
        bridgeOK = true;
        safe(function(){
          var E = BR.EVENT_NAME;
          BR.advertisement.on(E.INTERSTITIAL_STATE_CHANGED, function(st){ adWait && adWait("i", st); });
          BR.advertisement.on(E.REWARDED_STATE_CHANGED, function(st){ adWait && adWait("r", st); });
          PB.muted = !BR.platform.isAudioEnabled; cgStub.game.settings.muteAudio = PB.muted;
          BR.platform.on(E.AUDIO_STATE_CHANGED, function(on){ PB.muted = !on; cgStub.game.settings.muteAudio = PB.muted; applyAudio(); });
          BR.platform.on(E.PAUSE_STATE_CHANGED, function(p){ setPaused(!!p); });
          BR.game.on(E.VISIBILITY_STATE_CHANGED, function(v){ setPaused(v === "hidden"); });
          applyAudio();
        });
        fin();
      }).catch(fin);
    }catch(e){ fin(); }
    setTimeout(fin, 8000);
  });

  Promise.all([domReady, dataReady]).then(runDeferred);
})();
