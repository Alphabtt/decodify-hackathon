import type { MusicTrack } from '@/types';

const MUTE_KEY = 'decodify.muted.v1';

export type SfxName =
  | 'jump'
  | 'airJump'
  | 'dash'
  | 'coin'
  | 'fragment'
  | 'stomp'
  | 'spring'
  | 'shatter'
  | 'checkpoint'
  | 'hurt'
  | 'death'
  | 'shoot'
  | 'complete'
  | 'select'
  | 'talk';

interface TrackSpec {
  bpm: number;
  /** Semitone offsets from C4 (261.63 Hz); null = rest. */
  melody: Array<number | null>;
  bass: Array<number | null>;
  wave: OscillatorType;
}

const TRACKS: Record<MusicTrack, TrackSpec> = {
  title: {
    bpm: 112,
    wave: 'triangle',
    melody: [0, 4, 7, 12, 11, 7, 4, null, 2, 5, 9, 14, 12, 9, 7, null],
    bass: [-12, null, -12, null, -17, null, -17, null, -10, null, -10, null, -17, null, -19, null],
  },
  boot: {
    bpm: 126,
    wave: 'square',
    melody: [0, 4, 7, null, 9, 7, 4, 2, 0, null, 4, 7, 12, 11, 9, 7],
    bass: [-12, -12, -17, -17, -15, -15, -17, -19, -12, -12, -17, -17, -10, -10, -17, -19],
  },
  grid: {
    bpm: 138,
    wave: 'sawtooth',
    melody: [0, 3, 7, 10, 12, 10, 7, 3, 5, 8, 12, 15, 14, 10, 7, null],
    bass: [-12, null, -12, -9, -12, null, -15, -14, -7, null, -7, -10, -14, null, -17, -19],
  },
  core: {
    bpm: 148,
    wave: 'sawtooth',
    melody: [0, 3, 6, 12, 11, 6, 3, 0, 5, 8, 11, 15, 14, 11, 8, 7],
    bass: [-12, -12, -12, -6, -12, -12, -15, -14, -7, -7, -7, -1, -14, -14, -17, -19],
  },
};

function midiFreq(semitonesFromC4: number): number {
  return 261.6256 * Math.pow(2, semitonesFromC4 / 12);
}

/**
 * Zero-asset Web Audio synthesizer and chiptune sequencer.
 *
 * Works 100% offline with zero external audio downloads, respects browser
 * autoplay policies (unlocks on the first user gesture), and persists mute
 * state in localStorage. Safe to call in Node / headless tests.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private currentTrack: MusicTrack | null = null;
  private step = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private coinCombo = 0;
  private lastCoinAt = 0;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this.muted = localStorage.getItem(MUTE_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }

    if (typeof window !== 'undefined') {
      const unlock = () => this.ensureContext();
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // ignore private-mode quota issues
    }
    if (!this.muted) this.ensureContext();
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        this.ctx = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  playMusic(track: MusicTrack): void {
    if (this.currentTrack === track && this.timer !== null) return;
    this.stopMusic();
    this.currentTrack = track;
    this.step = 0;
    if (typeof window === 'undefined') return;

    const spec = TRACKS[track];
    const stepMs = Math.round(60_000 / spec.bpm / 2);

    this.timer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.step % spec.melody.length;
      const lead = spec.melody[idx];
      const bass = spec.bass[idx];
      if (lead !== null) {
        this.tone(midiFreq(lead), stepMs / 1200, spec.wave, 0.032);
      }
      if (bass !== null) {
        this.tone(midiFreq(bass), stepMs / 1050, 'triangle', 0.048);
      }
      this.step += 1;
    }, stepMs);
  }

  stopMusic(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.currentTrack = null;
  }

  play(name: SfxName): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    switch (name) {
      case 'jump':
        this.sweep(240, 560, 0.11, 'square', 0.09);
        break;
      case 'airJump':
        this.sweep(360, 820, 0.12, 'triangle', 0.11);
        break;
      case 'dash':
        this.sweep(720, 180, 0.13, 'sawtooth', 0.1);
        this.noise(0.08, 0.06);
        break;
      case 'coin': {
        const ms = performance.now();
        this.coinCombo = ms - this.lastCoinAt < 850 ? Math.min(this.coinCombo + 1, 7) : 0;
        this.lastCoinAt = ms;
        const base = 780 * Math.pow(1.06, this.coinCombo);
        this.tone(base, 0.06, 'square', 0.08, now);
        this.tone(base * 1.25, 0.09, 'square', 0.08, now + 0.055);
        break;
      }
      case 'fragment':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.tone(f, 0.12, 'triangle', 0.11, now + i * 0.055),
        );
        break;
      case 'stomp':
        this.sweep(320, 90, 0.11, 'square', 0.11);
        this.tone(540, 0.06, 'triangle', 0.07, now + 0.04);
        break;
      case 'spring':
        this.sweep(220, 940, 0.2, 'triangle', 0.13);
        break;
      case 'shatter':
        this.noise(0.14, 0.12);
        this.sweep(260, 75, 0.14, 'sawtooth', 0.1);
        break;
      case 'checkpoint':
        [440, 554.37, 659.25, 880].forEach((f, i) =>
          this.tone(f, 0.11, 'sine', 0.1, now + i * 0.06),
        );
        break;
      case 'hurt':
        this.sweep(260, 110, 0.18, 'sawtooth', 0.12);
        break;
      case 'death':
        [360, 290, 220, 140].forEach((f, i) =>
          this.tone(f, 0.11, 'sawtooth', 0.1, now + i * 0.08),
        );
        break;
      case 'shoot':
        this.sweep(620, 220, 0.09, 'square', 0.06);
        break;
      case 'complete':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
          this.tone(f, 0.16, 'square', 0.09, now + i * 0.085),
        );
        break;
      case 'select':
        this.tone(660, 0.045, 'triangle', 0.07, now);
        break;
      case 'talk':
        this.tone(420 + Math.random() * 140, 0.04, 'square', 0.05, now);
        break;
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startAt?: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = startAt ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  private sweep(
    fromFreq: number,
    toFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  private noise(duration: number, volume: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }
}

export const sfx = new SoundEngine();
