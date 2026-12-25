export type SfxKind =
  | 'join'
  | 'click'
  | 'flip'
  | 'dice'
  | 'lock'
  | 'success'
  | 'error'
  | 'boom'
  | 'urgent'
  | 'fanfare';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.55;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    if (val && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public play(kind: SfxKind): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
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
      g.connect(this.masterGain!);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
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
        break;
      case 'dice':
        tone(540, 180, 0.045, 'triangle', 0.22, 0);
        tone(920, 310, 0.032, 'sine', 0.14, 0.015);
        break;
      case 'lock':
        tone(220, 140, 0.18, 'sawtooth', 0.2);
        break;
      case 'success':
        tone(523, 659, 0.12, 'triangle', 0.24, 0);
        tone(659, 784, 0.14, 'triangle', 0.24, 0.1);
        tone(784, 1046, 0.25, 'triangle', 0.28, 0.2);
        break;
      case 'error':
        tone(190, 130, 0.22, 'sawtooth', 0.24, 0);
        tone(150, 105, 0.28, 'sawtooth', 0.24, 0.16);
        break;
      case 'boom':
        tone(130, 34, 0.48, 'sawtooth', 0.42);
        break;
      case 'urgent':
        tone(880, 860, 0.07, 'square', 0.13);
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
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.replace(/[【】⚡📣💥🔫🔍🕵️🔄]/g, ' '));
      utter.lang = 'zh-TW';
      utter.rate = 1.06;
      utter.pitch = 0.92;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.05);
        utter.onend = () => {
          if (this.masterGain && this.ctx) {
            this.masterGain.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.1);
          }
        };
      }
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore TTS errors on restricted browsers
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
