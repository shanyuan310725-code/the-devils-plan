export type SfxKind =
  | 'join'
  | 'click'
  | 'flip'
  | 'dice'
  | 'chip'
  | 'chip_win'
  | 'card_deal'
  | 'fold'
  | 'turn'
  | 'bust'
  | 'lock'
  | 'success'
  | 'error'
  | 'boom'
  | 'urgent'
  | 'coin_toss'
  | 'coin_land'
  | 'countdown_beat'
  | 'countdown_go'
  | 'fanfare';

export type BgmMood = 'off' | 'lobby' | 'match' | 'urgent';

export interface AudioPrefs {
  muted: boolean;
  bgmEnabled: boolean;
  bgmVolume: number; // 0..1
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  ttsEnabled: boolean;
  ttsVolume: number; // 0..1
}

const PREFS_KEY = 'tdp-audio-prefs-v1';

const DEFAULT_PREFS: AudioPrefs = {
  muted: false,
  bgmEnabled: true,
  bgmVolume: 0.35,
  sfxEnabled: true,
  sfxVolume: 0.78,
  ttsEnabled: true,
  ttsVolume: 0.9,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));
}

function loadPrefs(): AudioPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
    return {
      muted: Boolean(parsed.muted),
      bgmEnabled: parsed.bgmEnabled !== undefined ? Boolean(parsed.bgmEnabled) : DEFAULT_PREFS.bgmEnabled,
      bgmVolume: parsed.bgmVolume !== undefined ? clamp01(parsed.bgmVolume) : DEFAULT_PREFS.bgmVolume,
      sfxEnabled: parsed.sfxEnabled !== undefined ? Boolean(parsed.sfxEnabled) : DEFAULT_PREFS.sfxEnabled,
      sfxVolume: parsed.sfxVolume !== undefined ? clamp01(parsed.sfxVolume) : DEFAULT_PREFS.sfxVolume,
      ttsEnabled: parsed.ttsEnabled !== undefined ? Boolean(parsed.ttsEnabled) : DEFAULT_PREFS.ttsEnabled,
      ttsVolume: parsed.ttsVolume !== undefined ? clamp01(parsed.ttsVolume) : DEFAULT_PREFS.ttsVolume,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs: AudioPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

// D-minor atmospheric scale frequencies (Hz) for Devil's Plan dark chamber BGM
const LOBBY_ARP = [293.66, 349.23, 440.0, 523.25, 466.16, 440.0, 349.23, 329.63];
const MATCH_MOTIF = [146.83, 220.0, 174.61, 220.0, 130.81, 196.0, 174.61, 164.81];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private prefs: AudioPrefs = loadPrefs();
  private bgmMood: BgmMood = 'off';
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private ttsDucking = false;
  private listeners = new Set<(prefs: AudioPrefs) => void>();
  private unlockBound = false;

  public get muted(): boolean {
    return this.prefs.muted;
  }

  public getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  public subscribe(fn: (prefs: AudioPrefs) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emitPrefs(): void {
    const snap = this.getPrefs();
    savePrefs(snap);
    this.syncGains();
    for (const fn of this.listeners) fn(snap);
  }

  private bindGestureUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      } else if (!this.ctx && this.bgmMood !== 'off' && this.prefs.bgmEnabled && !this.prefs.muted) {
        this.ensureContext();
        this.restartBgmLoop();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (this.prefs.muted || typeof window === 'undefined') return null;
    this.bindGestureUnlock();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.ratio.value = 6;

      this.sfxGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain.connect(this.comp);
      this.bgmGain.connect(this.comp);
      this.comp.connect(this.ctx.destination);
      this.syncGains();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private syncGains(): void {
    if (!this.ctx || !this.sfxGain || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const sfxTarget =
      this.prefs.muted || !this.prefs.sfxEnabled
        ? 0
        : this.prefs.sfxVolume * (this.ttsDucking ? 0.36 : 0.72);
    const bgmTarget =
      this.prefs.muted || !this.prefs.bgmEnabled || this.bgmMood === 'off'
        ? 0
        : this.prefs.bgmVolume * (this.ttsDucking ? 0.14 : 0.36);

    this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.08);
    this.bgmGain.gain.setTargetAtTime(bgmTarget, now, 0.16);
  }

  public updatePrefs(patch: Partial<AudioPrefs>): void {
    const prevMuted = this.prefs.muted;
    const prevTts = this.prefs.ttsEnabled;
    this.prefs = {
      ...this.prefs,
      ...patch,
      bgmVolume: patch.bgmVolume !== undefined ? clamp01(patch.bgmVolume) : this.prefs.bgmVolume,
      sfxVolume: patch.sfxVolume !== undefined ? clamp01(patch.sfxVolume) : this.prefs.sfxVolume,
      ttsVolume: patch.ttsVolume !== undefined ? clamp01(patch.ttsVolume) : this.prefs.ttsVolume,
    };
    if ((this.prefs.muted && !prevMuted) || (!this.prefs.ttsEnabled && prevTts)) {
      this.stopSpeaking();
    }
    this.emitPrefs();
    if (this.prefs.muted || !this.prefs.bgmEnabled || this.bgmMood === 'off') {
      this.stopBgmLoop();
    } else {
      this.ensureContext();
      this.restartBgmLoop();
    }
  }

  public setMuted(val: boolean): void {
    this.updatePrefs({ muted: val });
  }

  public setBgmMood(mood: BgmMood): void {
    if (this.bgmMood === mood) return;
    this.bgmMood = mood;
    this.bindGestureUnlock();
    this.syncGains();
    if (mood === 'off' || this.prefs.muted || !this.prefs.bgmEnabled) {
      this.stopBgmLoop();
      return;
    }
    this.ensureContext();
    this.restartBgmLoop();
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private restartBgmLoop(): void {
    this.stopBgmLoop();
    if (typeof window === 'undefined') return;
    if (this.bgmMood === 'off' || this.prefs.muted || !this.prefs.bgmEnabled) return;

    const intervalMs =
      this.bgmMood === 'urgent' ? 520 : this.bgmMood === 'match' ? 920 : 1650;

    this.playBgmBeat();
    this.bgmTimer = window.setInterval(() => {
      this.playBgmBeat();
    }, intervalMs);
  }

  private playBgmBeat(): void {
    if (this.prefs.muted || !this.prefs.bgmEnabled || this.bgmMood === 'off') return;
    if (!this.ctx || !this.bgmGain || this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const step = this.bgmStep++;

    // 1. Warm sub-bass pulse through gentle low-pass filter
    const bassFreq =
      this.bgmMood === 'urgent'
        ? step % 2 === 0
          ? 73.42 // D2
          : 87.31 // F2
        : step % 4 === 0
        ? 73.42 // D2
        : step % 4 === 2
        ? 55.0 // A1
        : 65.41; // C2

    const bass = ctx.createOscillator();
    const bassFilter = ctx.createBiquadFilter();
    const bassEnv = ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(bassFreq, now);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(this.bgmMood === 'urgent' ? 280 : 190, now);

    const bassDur = this.bgmMood === 'urgent' ? 0.32 : this.bgmMood === 'match' ? 0.65 : 1.45;
    bassEnv.gain.setValueAtTime(0.001, now);
    bassEnv.gain.linearRampToValueAtTime(this.bgmMood === 'urgent' ? 0.28 : 0.22, now + 0.04);
    bassEnv.gain.exponentialRampToValueAtTime(0.001, now + bassDur);

    bass.connect(bassFilter);
    bassFilter.connect(bassEnv);
    bassEnv.connect(this.bgmGain);
    bass.start(now);
    bass.stop(now + bassDur + 0.04);

    // 2. Atmospheric obsidian motif note
    if (this.bgmMood === 'lobby') {
      const noteFreq = LOBBY_ARP[step % LOBBY_ARP.length];
      const pad = ctx.createOscillator();
      const padEnv = ctx.createGain();
      pad.type = 'sine';
      pad.frequency.setValueAtTime(noteFreq, now + 0.06);
      padEnv.gain.setValueAtTime(0.001, now + 0.06);
      padEnv.gain.linearRampToValueAtTime(0.085, now + 0.26);
      padEnv.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
      pad.connect(padEnv);
      padEnv.connect(this.bgmGain);
      pad.start(now + 0.06);
      pad.stop(now + 1.5);
    } else if (this.bgmMood === 'match') {
      const noteFreq = MATCH_MOTIF[step % MATCH_MOTIF.length];
      const pluck = ctx.createOscillator();
      const pluckEnv = ctx.createGain();
      pluck.type = 'sine';
      pluck.frequency.setValueAtTime(noteFreq * 2, now);
      pluckEnv.gain.setValueAtTime(0.001, now);
      pluckEnv.gain.linearRampToValueAtTime(0.075, now + 0.015);
      pluckEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      pluck.connect(pluckEnv);
      pluckEnv.connect(this.bgmGain);
      pluck.start(now);
      pluck.stop(now + 0.4);
    } else if (this.bgmMood === 'urgent') {
      // Crisp double-time tension tick
      const tick = ctx.createOscillator();
      const tickEnv = ctx.createGain();
      tick.type = 'sine';
      tick.frequency.setValueAtTime(step % 2 === 0 ? 1174.66 : 880, now);
      tickEnv.gain.setValueAtTime(0.07, now);
      tickEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      tick.connect(tickEnv);
      tickEnv.connect(this.bgmGain);
      tick.start(now);
      tick.stop(now + 0.09);
    }
  }

  public play(kind: SfxKind): void {
    if (this.prefs.muted || !this.prefs.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const tone = (
      freq: number,
      endFreq: number,
      dur: number,
      type: OscillatorType = 'triangle',
      vol = 0.25,
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + delay + dur);
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    const noiseBurst = (dur: number, centerHz: number, q: number, vol: number, delay = 0) => {
      const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp((-i / sampleCount) * 4.2);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(centerHz, now + delay);
      filter.Q.setValueAtTime(q, now + delay);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain!);
      src.start(now + delay);
    };

    switch (kind) {
      case 'click':
        tone(620, 420, 0.06, 'sine', 0.14);
        break;
      case 'join':
        tone(440, 554, 0.12, 'triangle', 0.2, 0);
        tone(554, 659, 0.16, 'triangle', 0.22, 0.09);
        break;
      case 'flip':
        tone(320, 760, 0.11, 'sine', 0.18);
        noiseBurst(0.055, 2200, 1.4, 0.14, 0);
        break;
      case 'card_deal':
        noiseBurst(0.07, 1850, 1.1, 0.22, 0);
        tone(380, 210, 0.045, 'triangle', 0.09, 0.01);
        break;
      case 'dice':
        tone(540, 180, 0.045, 'triangle', 0.22, 0);
        tone(920, 310, 0.032, 'sine', 0.14, 0.015);
        break;
      case 'chip':
        tone(2450, 2180, 0.036, 'sine', 0.15, 0);
        tone(3620, 3100, 0.032, 'triangle', 0.11, 0.014);
        noiseBurst(0.025, 4200, 2.6, 0.1, 0);
        break;
      case 'chip_win':
        for (let i = 0; i < 4; i++) {
          const d = i * 0.065;
          tone(2200 + i * 240, 1980 + i * 210, 0.045, 'sine', 0.16, d);
          tone(3350 + i * 280, 2950 + i * 250, 0.035, 'triangle', 0.1, d + 0.014);
        }
        tone(587, 880, 0.22, 'triangle', 0.18, 0.24);
        break;
      case 'fold':
        noiseBurst(0.11, 900, 0.9, 0.16, 0);
        tone(280, 140, 0.12, 'sine', 0.13, 0.02);
        break;
      case 'turn':
        tone(660, 660, 0.08, 'sine', 0.15, 0);
        tone(880, 880, 0.14, 'sine', 0.16, 0.08);
        break;
      case 'bust':
        tone(220, 92, 0.28, 'sawtooth', 0.22, 0);
        tone(155, 68, 0.34, 'triangle', 0.24, 0.12);
        break;
      case 'lock':
        tone(220, 330, 0.08, 'square', 0.14, 0);
        tone(440, 660, 0.12, 'triangle', 0.18, 0.06);
        break;
      case 'success':
        tone(523, 523, 0.11, 'triangle', 0.22, 0);
        tone(659, 659, 0.12, 'triangle', 0.22, 0.1);
        tone(784, 1046, 0.24, 'triangle', 0.26, 0.2);
        break;
      case 'error':
        tone(210, 140, 0.18, 'sawtooth', 0.22, 0);
        tone(160, 110, 0.22, 'sawtooth', 0.2, 0.12);
        break;
      case 'boom':
        tone(130, 34, 0.48, 'sawtooth', 0.42);
        break;
      case 'urgent':
        tone(880, 860, 0.07, 'square', 0.13);
        break;
      case 'coin_toss':
        // Metallic flick + shimmering harmonic ring in air
        noiseBurst(0.03, 5200, 3.0, 0.16, 0);
        tone(2950, 3420, 0.14, 'sine', 0.16, 0);
        tone(4480, 4120, 0.22, 'triangle', 0.11, 0.015);
        tone(6120, 5650, 0.16, 'sine', 0.07, 0.04);
        break;
      case 'coin_land':
        // Weighted metallic clink on obsidian slate + resonant confirmation chord
        noiseBurst(0.045, 3600, 2.2, 0.2, 0);
        tone(1980, 1740, 0.08, 'triangle', 0.2, 0);
        tone(2960, 2680, 0.11, 'sine', 0.14, 0.045);
        tone(587.33, 587.33, 0.18, 'triangle', 0.2, 0.09);
        tone(880, 880, 0.28, 'triangle', 0.22, 0.16);
        break;
      case 'countdown_beat':
        // Warm low studio timpani pulse (non-shrill, dignified Devil's Plan cadence)
        tone(146.83, 138.59, 0.22, 'sine', 0.28, 0);
        tone(293.66, 293.66, 0.14, 'triangle', 0.11, 0);
        break;
      case 'countdown_go':
        // Resonant studio start chord (D3 + A3 + D4)
        tone(146.83, 146.83, 0.34, 'sine', 0.26, 0);
        tone(220.0, 220.0, 0.3, 'triangle', 0.16, 0.02);
        tone(293.66, 293.66, 0.36, 'triangle', 0.18, 0.04);
        break;
      case 'fanfare':
        tone(440, 440, 0.14, 'triangle', 0.25, 0);
        tone(554, 554, 0.14, 'triangle', 0.25, 0.14);
        tone(659, 659, 0.16, 'triangle', 0.28, 0.28);
        tone(880, 880, 0.42, 'triangle', 0.34, 0.44);
        break;
    }
  }

  public announce(text: string): void {
    if (
      this.prefs.muted ||
      !this.prefs.ttsEnabled ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const spoken = text
        .replace(/[【】⚡📣💥🔫🔍🕵️🔄]/g, ' ')
        .replace(/第\s*(\d+)\s*\/\s*(\d+)\s*天/g, '第 $1 天，共 $2 天')
        .replace(/\+0\s*皮斯/g, '零個皮斯');
      const utter = new SpeechSynthesisUtterance(spoken);
      utter.lang = 'zh-TW';
      utter.rate = 1.06;
      utter.pitch = 0.92;
      utter.volume = this.prefs.ttsVolume;
      this.ttsDucking = true;
      this.syncGains();
      utter.onend = () => {
        this.ttsDucking = false;
        this.syncGains();
      };
      utter.onerror = () => {
        this.ttsDucking = false;
        this.syncGains();
      };
      window.speechSynthesis.speak(utter);
    } catch {
      this.ttsDucking = false;
      this.syncGains();
    }
  }

  public stopSpeaking(): void {
    this.ttsDucking = false;
    this.syncGains();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore TTS cancel errors
    }
  }

  public async requestWakeLock(): Promise<void> {
    try {
      if ('wakeLock' in navigator) {
        await navigator.wakeLock.request('screen');
      }
    } catch {
      // Wake lock optional
    }
  }
}

export const soundEngine = new SoundEngine();
