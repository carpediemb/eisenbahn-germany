const MUTE_KEY = 'eisenbahn_muted_v1';

class RailwayAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean) {
    this.muted = next;
    try {
      localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCardDraw() {
    this.playTone(460, 0.08, 'triangle', 0.06, 0, 620);
  }

  playTrackClaim(length: number) {
    const count = Math.min(4, Math.max(1, length));
    for (let i = 0; i < count; i++) {
      // Wooden train clack-clack rhythm
      this.playTone(170 + i * 28, 0.09, 'square', 0.045, i * 0.075, 110);
    }
    this.playTone(523.25, 0.16, 'triangle', 0.06, count * 0.075);
  }

  playTicketComplete() {
    // Classic brass station bell chime
    this.playTone(659.25, 0.25, 'sine', 0.09, 0);
    this.playTone(880, 0.32, 'sine', 0.09, 0.12);
    this.playTone(1046.5, 0.45, 'triangle', 0.08, 0.24);
  }

  playFinalWhistle() {
    // Warm two-tone steam locomotive whistle
    this.playTone(587.33, 0.55, 'sawtooth', 0.04, 0);
    this.playTone(739.99, 0.55, 'triangle', 0.055, 0.02);
    this.playTone(587.33, 0.65, 'sawtooth', 0.045, 0.35, 554.37);
    this.playTone(739.99, 0.65, 'triangle', 0.06, 0.37, 698.46);
  }

  playVictoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.36, 'triangle', 0.08, idx * 0.11);
    });
  }
}

export const railwayAudio = new RailwayAudio();
