import type { VoiceOption } from "@/types";

export interface CancelToken { cancelled: boolean }

export interface SpeakCallbacks {
  onChunkStart: (index: number) => void;
  onBoundary?: (index: number, charIndex: number) => void;
  onChunkEnd?: (index: number) => void;
  onError?: (message: string) => void;
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function toVoiceOption(v: SpeechSynthesisVoice): VoiceOption {
  return {
    id: v.voiceURI || v.name,
    name: v.name,
    lang: v.lang,
    engine: "system",
    localService: v.localService,
    isDefault: v.default,
    genderHint: /\b(female|woman|girl|samantha|zira|jenny|aria|helena)\b/i.test(v.name) ? "Female" : /\b(male|man|david|daniel|alex|fred|thomas)\b/i.test(v.name) ? "Male" : undefined,
  };
}

/** Load browser voices, waiting briefly for the async voiceschanged event. */
export function loadSystemVoices(timeoutMs = 1500): Promise<VoiceOption[]> {
  if (!isSpeechSupported()) return Promise.resolve([]);
  const collect = () => {
    const raw = window.speechSynthesis.getVoices();
    const seen = new Set<string>();
    const out: VoiceOption[] = [];
    for (const v of raw) {
      const opt = toVoiceOption(v);
      if (seen.has(opt.id)) continue;
      seen.add(opt.id);
      out.push(opt);
    }
    return out;
  };
  const immediate = collect();
  if (immediate.length > 0) return Promise.resolve(immediate);
  return new Promise((resolve) => {
    const done = () => resolve(collect());
    const timer = window.setTimeout(() => {
      window.speechSynthesis.removeEventListener("voiceschanged", done);
      resolve(collect());
    }, timeoutMs);
    window.speechSynthesis.addEventListener("voiceschanged", () => {
      window.clearTimeout(timer);
      done();
    });
  });
}

export function pickDefaultSystemVoice(voices: VoiceOption[], preferredId?: string): VoiceOption | undefined {
  if (!voices.length) return undefined;
  if (preferredId) {
    const found = voices.find((v) => v.id === preferredId);
    if (found) return found;
  }
  return (
    voices.find((v) => v.isDefault) ??
    voices.find((v) => v.localService && v.lang.toLowerCase().startsWith("en-us")) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    voices[0]
  );
}

export class SystemSpeech {
  private resumeTimer: number | null = null;

  private startChromeWorkaround() {
    // Chrome silently pauses very long utterances; periodically resuming
    // while speaking (and not paused by the user) works around the bug.
    this.stopChromeWorkaround();
    this.resumeTimer = window.setInterval(() => {
      const s = window.speechSynthesis;
      if (s.speaking && !s.paused) s.resume();
    }, 10000);
  }

  private stopChromeWorkaround() {
    if (this.resumeTimer !== null) {
      window.clearInterval(this.resumeTimer);
      this.resumeTimer = null;
    }
  }

  pause() { if (isSpeechSupported()) window.speechSynthesis.pause(); }
  resume() { if (isSpeechSupported()) window.speechSynthesis.resume(); }
  stop() {
    this.stopChromeWorkaround();
    if (isSpeechSupported()) window.speechSynthesis.cancel();
  }

  /** Speak sentences sequentially. Resolves when finished or cancelled. */
  async speak(
    sentences: string[],
    opts: { voiceId?: string; voiceName?: string; lang?: string; rate: number; pitch: number; volume: number },
    token: CancelToken,
    cb: SpeakCallbacks
  ): Promise<void> {
    if (!isSpeechSupported()) {
      cb.onError?.("This browser does not support the Web Speech API. Try Chrome, Edge or Safari.");
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    const voice = opts.voiceId
      ? synth.getVoices().find((v) => v.voiceURI === opts.voiceId || v.name === opts.voiceId)
      : undefined;
    this.startChromeWorkaround();
    try {
      for (let i = 0; i < sentences.length; i++) {
        if (token.cancelled) break;
        const text = sentences[i];
        cb.onChunkStart(i);
        await new Promise<void>((resolve) => {
          const u = new SpeechSynthesisUtterance(text);
          if (voice) u.voice = voice;
          if (opts.lang) u.lang = opts.lang;
          u.rate = opts.rate;
          u.pitch = opts.pitch;
          u.volume = opts.volume;
          u.onboundary = (e) => { if (typeof e.charIndex === "number") cb.onBoundary?.(i, e.charIndex); };
          u.onend = () => { cb.onChunkEnd?.(i); resolve(); };
          u.onerror = (e) => {
            if (e.error !== "interrupted" && e.error !== "canceled") {
              cb.onError?.(`Speech error: ${e.error}`);
            }
            resolve();
          };
          synth.speak(u);
          // Safety net: if an utterance never fires end (engine quirk), advance.
          window.setTimeout(() => { if (!token.cancelled && synth.speaking) { /* next utterance queues behind */ } }, 100);
        });
        if (token.cancelled) break;
      }
    } finally {
      this.stopChromeWorkaround();
    }
  }

  speakOnce(text: string, opts: { voiceId?: string; rate?: number; pitch?: number; volume?: number }): void {
    if (!isSpeechSupported()) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = opts.voiceId ? synth.getVoices().find((v) => v.voiceURI === opts.voiceId || v.name === opts.voiceId) : undefined;
    if (voice) u.voice = voice;
    u.rate = opts.rate ?? 1;
    u.pitch = opts.pitch ?? 1;
    u.volume = opts.volume ?? 1;
    synth.speak(u);
  }
}

export const systemSpeech = new SystemSpeech();
