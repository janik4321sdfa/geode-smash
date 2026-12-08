// Geode Smash Tycoon â€” Playgama Bridge SDK v2 Adapter (strict platform compliance)
const STORAGE_KEY = 'geode_smash_save_v1';

class PlatformSDK {
  constructor() {
    this.platform = 'playgama';
    this.bridge = null;
    this.ready = false;
    this.muted = false;
    this.adActive = false;
    this.adsDisabled = false;
    this._gameplayActive = false;
    this._gameReadySent = false;
    this._lastHappyTs = 0;
    this._muteListeners = [];
    this._pauseListeners = [];
    this._memSave = null;
  }

  async init() {
    const b = window.bridge;
    if (!b) {
      this.ready = true;
      return this.platform;
    }

    try {
      await Promise.race([
        b.initialize(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('pg-init-timeout')), 2500)),
      ]);
      this.bridge = b;
      this.platform = (b.platform && b.platform.id) || 'playgama';

      try {
        if (b.platform) {
          if (typeof b.platform.isAudioEnabled === 'boolean') {
            this.muted = !b.platform.isAudioEnabled;
          }
          const EV = b.EVENT_NAME || {};
          const audioEv = EV.AUDIO_STATE_CHANGED || 'audio_state_changed';
          const pauseEv = EV.PAUSE_STATE_CHANGED || 'pause_state_changed';

          b.platform.on(audioEv, (isEnabled) => {
            this.muted = !isEnabled;
            this._muteListeners.forEach((fn) => fn(this.muted));
          });
          b.platform.on(pauseEv, (isPaused) => {
            this._pauseListeners.forEach((fn) => fn(!!isPaused));
          });
        }
      } catch (_) {}
    } catch (_) {
      this.bridge = null;
    }

    this.ready = true;
    return this.platform;
  }

  sendGameReady() {
    if (this._gameReadySent) return;
    this._gameReadySent = true;
    try {
      if (this.bridge && this.bridge.platform) {
        this.bridge.platform.sendMessage('game_ready');
      }
    } catch (_) {}
  }

  onMuteChange(fn) {
    this._muteListeners.push(fn);
  }

  onPauseChange(fn) {
    this._pauseListeners.push(fn);
  }

  isMuted() {
    return this.muted;
  }

  isRewardedAvailable() {
    try {
      if (this.bridge && this.bridge.advertisement) {
        return !!this.bridge.advertisement.isRewardedSupported && !this.adsDisabled;
      }
    } catch (_) {}
    return false;
  }

  gameplayStart() {
    if (this._gameplayActive) return;
    this._gameplayActive = true;
    try {
      if (this.bridge && this.bridge.platform) {
        this.bridge.platform.sendMessage('level_started');
      }
    } catch (_) {}
  }

  gameplayStop() {
    if (!this._gameplayActive) return;
    this._gameplayActive = false;
    try {
      if (this.bridge && this.bridge.platform) {
        this.bridge.platform.sendMessage('level_paused');
      }
    } catch (_) {}
  }

  happytime() {
    const now = performance.now();
    if (now - this._lastHappyTs < 1500) return;
    this._lastHappyTs = now;
    try {
      if (this.bridge && this.bridge.platform) {
        this.bridge.platform.sendMessage('player_got_achievement');
      }
    } catch (_) {}
  }

  async loadData() {
    if (this.bridge && this.bridge.storage) {
      try {
        const res = await this.bridge.storage.get([STORAGE_KEY]);
        const val = Array.isArray(res) ? res[0] : res;
        if (val) {
          this._memSave = typeof val === 'string' ? JSON.parse(val) : val;
          return this._memSave;
        }
      } catch (_) {}
    }
    return this._memSave;
  }

  saveData(obj) {
    this._memSave = obj;
    if (this.bridge && this.bridge.storage) {
      try {
        const str = JSON.stringify(obj);
        this.bridge.storage.set([STORAGE_KEY], [str]).catch(() => {});
      } catch (_) {}
    }
  }

  requestAd(type = 'rewarded', placement = 'reward') {
    if (this.adActive) return Promise.resolve({ ok: false, reason: 'busy' });
    const ad = this.bridge && this.bridge.advertisement;
    if (!ad) return Promise.resolve({ ok: false, reason: 'no_sdk' });

    const isRew = type === 'rewarded';
    if (isRew && !ad.isRewardedSupported) {
      return Promise.resolve({ ok: false, reason: 'unsupported' });
    }
    if (!isRew && !ad.isInterstitialSupported) {
      return Promise.resolve({ ok: false, reason: 'unsupported' });
    }

    this.adActive = true;
    this._pauseListeners.forEach((fn) => fn(true));

    return new Promise((resolve) => {
      const EV = this.bridge.EVENT_NAME || {};
      const evName = isRew
        ? (EV.REWARDED_STATE_CHANGED || 'rewarded_state_changed')
        : (EV.INTERSTITIAL_STATE_CHANGED || 'interstitial_state_changed');

      let rewarded = false;
      let settled = false;

      const cleanup = (ok, reason) => {
        if (settled) return;
        settled = true;
        clearTimeout(watchdog);
        try { ad.off(evName, onState); } catch (_) {}
        this.adActive = false;
        this._muteListeners.forEach((fn) => fn(this.muted));
        this._pauseListeners.forEach((fn) => fn(false));
        resolve({ ok, reason });
      };

      const onState = (state) => {
        if (state === 'opened') {
          this._muteListeners.forEach((fn) => fn(true));
        } else if (state === 'rewarded') {
          rewarded = true;
        } else if (state === 'closed') {
          cleanup(isRew ? rewarded : true, 'closed');
        } else if (state === 'failed') {
          cleanup(isRew ? rewarded : false, 'failed');
        }
      };

      const watchdog = setTimeout(() => cleanup(isRew ? rewarded : false, 'timeout'), 45000);

      try {
        ad.on(evName, onState);
        if (isRew) ad.showRewarded(placement || 'reward');
        else ad.showInterstitial(placement || 'travel');
      } catch (e) {
        cleanup(false, String(e));
      }
    });
  }
}

export const sdk = new PlatformSDK();
