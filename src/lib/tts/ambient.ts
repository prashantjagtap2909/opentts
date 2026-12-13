import type { BgMusicKind } from "@/types";

const CHORDS: number[][] = [
  [261.63, 329.63, 392.0, 523.25], // C major
  [220.0, 261.63, 329.63, 440.0], // A minor
  [174.61, 220.0, 261.63, 349.23], // F major
  [196.0, 246.94, 293.66, 392.0], // G major
];

const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

/**
 * Generated background ambience (Web Audio, no audio assets):
 * soft pad chords, gentle piano-like plucks, or filtered rain noise.
 * Runs quietly under speech and follows play/pause/stop with playback.
 */
export class AmbientMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: number | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  private kind: BgMusicKind | null = null;
  private chordIdx = 0;
  private noteIdx = 3;
  private customAudio: HTMLAudioElement | null = null;
  private customUrl: string | null = null;
  private customVolume = 0.15;

  private ensureCtx(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private stopSources() {
    for (const s of this.sources) {
      try { s.stop(); } catch { /* already stopped */ }
      try { s.disconnect(); } catch { /* noop */ }
    }
    this.sources = [];
    if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; }
  }

  private padChord(freqs: number[]) {
    const ctx = this.ensureCtx();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.connect(this.master!);
    const now = ctx.currentTime;
    for (const freq of freqs) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 1.6);
      gain.gain.linearRampToValueAtTime(0.0001, now + 4.4);
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 7;
      const osc2 = ctx.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.value = freq;
      osc2.detune.value = (Math.random() - 0.5) * 7;
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      osc.connect(gain);
      osc2.connect(g2).connect(gain);
      gain.connect(filter);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 4.6);
      osc2.stop(now + 4.6);
      this.sources.push(osc, osc2);
    }
  }

  private pluck(freq: number, vol = 0.22) {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    osc.connect(gain).connect(this.master!);
    osc.start(now);
    osc.stop(now + 1.5);
    this.sources.push(osc);
  }

  private startRain() {
    const ctx = this.ensureCtx();
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(filter).connect(gain).connect(this.master!);
    src.start();
    this.sources.push(src);
  }

  /** Loop a user-imported audio file quietly under speech. */
  startCustom(blob: Blob, volume: number) {
    this.kind = "custom";
    this.customVolume = Math.max(0, Math.min(0.6, volume));
    if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; }
    if (!this.customAudio) {
      this.customAudio = new Audio();
      this.customAudio.loop = true;
    }
    const url = URL.createObjectURL(blob);
    if (this.customUrl && this.customUrl !== url) URL.revokeObjectURL(this.customUrl);
    this.customUrl = url;
    this.customAudio.src = url;
    this.customAudio.volume = this.customVolume;
    void this.customAudio.play().catch(() => { /* autoplay policy: next resume retries */ });
  }

  start(kind: Exclude<BgMusicKind, "off" | "custom">, volume: number) {
    this.customAudio?.pause();
    const ctx = this.ensureCtx();
    void ctx.resume();
    this.master!.gain.setTargetAtTime(Math.max(0, Math.min(0.6, volume)), ctx.currentTime, 0.4);
    if (this.kind === kind && this.timer !== null) return;
    this.stopSources();
    this.kind = kind;
    if (kind === "pad") {
      this.padChord(CHORDS[this.chordIdx % CHORDS.length]);
      this.timer = window.setInterval(() => {
        this.chordIdx++;
        this.padChord(CHORDS[this.chordIdx % CHORDS.length]);
      }, 4000);
    } else if (kind === "piano") {
      this.pluck(PENTA[this.noteIdx], 0.16);
      this.timer = window.setInterval(() => {
        if (Math.random() < 0.22) return;
        this.noteIdx = Math.max(0, Math.min(PENTA.length - 1, this.noteIdx + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.3 ? 2 : 1)));
        this.pluck(PENTA[this.noteIdx]);
        if (Math.random() < 0.2) this.pluck(130.81, 0.1);
      }, 420);
    } else {
      this.startRain();
    }
  }

  pause() {
    if (this.kind === "custom") { this.customAudio?.pause(); return; }
    void this.ctx?.suspend();
  }

  resume() {
    if (this.kind === "custom") { void this.customAudio?.play().catch(() => {}); return; }
    void this.ctx?.resume();
  }

  stop() {
    if (this.kind === "custom" && this.customAudio) {
      this.customAudio.pause();
      this.customAudio.currentTime = 0;
    }
    this.kind = null;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      const sources = [...this.sources];
      window.setTimeout(() => {
        for (const s of sources) { try { s.stop(); } catch { /* noop */ } }
        this.sources = this.sources.filter((s) => !sources.includes(s));
      }, 400);
    }
    if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; }
  }
}

export const ambientMusic = new AmbientMusic();
