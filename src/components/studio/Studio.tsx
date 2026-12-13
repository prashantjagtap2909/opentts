"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle, AudioLines, BookmarkPlus, BrainCircuit, Check, ChevronLeft, ChevronRight,
  Download, Eraser, FileText, FileUp, Loader2, Library, Moon, Pause, Play, RotateCcw, Settings as SettingsIcon,
  Square, Star, Sun, Trash2, Upload, Volume2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DEFAULT_TEXT } from "@/data/default-text";
import { NEURAL_VOICES } from "@/data/neural-voices";
import { buildSrt, concatSamples, cuesFromDurations, estimateDuration, samplesToWav } from "@/lib/tts/audio";
import { generateNeuralSpeech, neuralModelLabel } from "@/lib/tts/neuralEngine";
import { detectTitle, segmentText } from "@/lib/tts/segment";
import { loadSystemVoices, pickDefaultSystemVoice, systemSpeech, type CancelToken } from "@/lib/tts/systemEngine";
import { ambientMusic } from "@/lib/tts/ambient";
import { deleteCustomMusic, getCustomMusicBlob, getVoiceBin, saveCustomMusic, saveRecording, saveVoiceBin } from "@/lib/storage";
import { clamp, countWords, downloadBlob, estimateReadingSec, formatDuration, generateId, slugify, cn } from "@/lib/utils";
import { useTtsStore } from "@/store/ttsStore";
import type { EngineId, VoiceOption } from "@/types";

type PlayerStatus = "idle" | "playing" | "paused" | "generating";

function SliderRow({ label, value, min, max, step, display, onChange, disabled }: {
  label: string; value: number; min: number; max: number; step: number; display: string;
  onChange: (v: number) => void; disabled?: boolean;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="tabular-nums font-semibold">{display}</span>
      </div>
      <input type="range" className="ol-range w-full" min={min} max={max} step={step} value={value} disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
    </div>
  );
}

export function Studio() {
  const hydrated = useTtsStore((s) => s.hydrated);
  const settings = useTtsStore((s) => s.settings);
  const updateSettings = useTtsStore((s) => s.updateSettings);
  const currentText = useTtsStore((s) => s.currentText);
  const setCurrentText = useTtsStore((s) => s.setCurrentText);
  const favorites = useTtsStore((s) => s.favorites);
  const customVoices = useTtsStore((s) => s.customVoices);
  const addCustomVoice = useTtsStore((s) => s.addCustomVoice);
  const toggleFavorite = useTtsStore((s) => s.toggleFavorite);
  const saveTextToLibrary = useTtsStore((s) => s.saveTextToLibrary);

  const [systemVoices, setSystemVoices] = React.useState<VoiceOption[]>([]);
  const [voiceQuery, setVoiceQuery] = React.useState("");
  const [status, setStatus] = React.useState<PlayerStatus>("idle");
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [boundaryChar, setBoundaryChar] = React.useState<number | null>(null);
  const [errorMsg, setErrorMsg] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [progressLabel, setProgressLabel] = React.useState("");
  const [generatedUrl, setGeneratedUrl] = React.useState<string | null>(null);
  const [generatedName, setGeneratedName] = React.useState("");
  const [customMusicBlob, setCustomMusicBlob] = React.useState<Blob | null>(null);
  const resolveCustomBin = React.useCallback(
    async (voiceId: string) => (voiceId.startsWith("custom:") ? getVoiceBin(voiceId.slice("custom:".length)) : undefined),
    []
  );

  const tokenRef = React.useRef<CancelToken>({ cancelled: false });
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const samplesRef = React.useRef<Float32Array[]>([]);
  const sampleRateRef = React.useRef(24000);
  const durationsRef = React.useRef<Record<number, number>>({});
  const chunkStartRef = React.useRef<Record<number, number>>({});
  const importRef = React.useRef<HTMLInputElement>(null);
  const voiceImportRef = React.useRef<HTMLInputElement>(null);
  const musicImportRef = React.useRef<HTMLInputElement>(null);
  const noticeTimer = React.useRef<number | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 3500);
  };

  React.useEffect(() => {
    let alive = true;
    loadSystemVoices().then((v) => { if (alive) setSystemVoices(v); });
    const onChange = () => { void loadSystemVoices().then((v) => { if (alive) setSystemVoices(v); }); };
    if ("speechSynthesis" in window) window.speechSynthesis.addEventListener("voiceschanged", onChange);
    return () => {
      alive = false;
      if ("speechSynthesis" in window) window.speechSynthesis.removeEventListener("voiceschanged", onChange);
    };
  }, []);

  React.useEffect(() => () => {
    tokenRef.current.cancelled = true;
    systemSpeech.stop();
    audioRef.current?.pause();
  }, []);

  const sentences = React.useMemo(() => segmentText(currentText), [currentText]);
  const words = React.useMemo(() => countWords(currentText), [currentText]);
  const estSec = estimateReadingSec(words, settings.rate);

  const isNeural = settings.engine === "neural";
  const voiceOptions = isNeural
    ? [...NEURAL_VOICES, ...customVoices.map((cv): VoiceOption => ({ id: `custom:${cv.id}`, name: cv.name, lang: "en", engine: "neural", description: "Imported Kokoro voice (.bin)" }))]
    : systemVoices;
  const defaultSystem = pickDefaultSystemVoice(systemVoices, settings.systemVoiceId || undefined);
  const selectedVoiceId = isNeural ? settings.neuralVoiceId : (settings.systemVoiceId || defaultSystem?.id || "");
  const selectedVoice = voiceOptions.find((v) => v.id === selectedVoiceId);
  const filteredVoices = voiceOptions.filter((v) => `${v.name} ${v.lang} ${v.description ?? ""}`.toLowerCase().includes(voiceQuery.toLowerCase()));

  const stopPlayback = React.useCallback(() => {
    tokenRef.current.cancelled = true;
    systemSpeech.stop();
    if (audioRef.current) { audioRef.current.pause(); }
    setStatus("idle");
    setActiveIndex(-1);
    setBoundaryChar(null);
    setProgressLabel("");
  }, []);

  const playBlob = React.useCallback((blob: Blob, volume: number) =>
    new Promise<void>((resolve) => {
      if (!audioRef.current) audioRef.current = new Audio();
      const a = audioRef.current;
      const url = URL.createObjectURL(blob);
      a.src = url;
      a.volume = clamp(volume, 0, 1);
      const done = () => { URL.revokeObjectURL(url); resolve(); };
      a.onended = done;
      a.onerror = done;
      a.play().catch(done);
    }), []);

  const finishRecording = React.useCallback(async (fromIndex: number) => {
    if (fromIndex !== 0 || samplesRef.current.length === 0) return;
    const sr = sampleRateRef.current;
    const gained = samplesRef.current.map((chunk) => {
      const out = new Float32Array(chunk.length);
      for (let i = 0; i < chunk.length; i++) out[i] = clamp(chunk[i] * settings.volume, -1, 1);
      return out;
    });
    const blob = samplesToWav(concatSamples(gained), sr);
    const title = detectTitle(currentText);
    const name = slugify(title);
    setGeneratedUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return URL.createObjectURL(blob); });
    setGeneratedName(`${name}.wav`);
    const durationSec = gained.reduce((n, c) => n + c.length / sr, 0);
    try {
      await saveRecording({
        id: generateId(), title, createdAt: Date.now(), durationSec,
        sentenceCount: gained.length, engine: "neural", blob,
      });
      showNotice("Recording saved to Library.");
    } catch { /* storage full/unavailable: download still works via button */ }
  }, [currentText, settings.volume]);

  const speakFrom = React.useCallback(async (fromIndex: number) => {
    if (!sentences.length) { setErrorMsg("Add some text first, then press play."); return; }
    stopPlayback();
    const token: CancelToken = { cancelled: false };
    tokenRef.current = token;
    samplesRef.current = fromIndex === 0 ? [] : samplesRef.current;
    durationsRef.current = fromIndex === 0 ? {} : durationsRef.current;
    setGeneratedUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return null; });
    setErrorMsg("");
    setStatus(isNeural ? "generating" : "playing");
    try {
      if (!isNeural) {
        const voice = systemVoices.find((v) => v.id === selectedVoiceId) ?? defaultSystem;
        await systemSpeech.speak(
          sentences.slice(fromIndex),
          { voiceId: voice?.id, lang: voice?.lang, rate: settings.rate, pitch: settings.pitch, volume: settings.volume },
          token,
          {
            onChunkStart: (local) => {
              const idx = fromIndex + local;
              setActiveIndex(idx);
              setBoundaryChar(null);
              chunkStartRef.current[idx] = performance.now();
            },
            onBoundary: (_local, charIndex) => setBoundaryChar(charIndex),
            onChunkEnd: (local) => {
              const idx = fromIndex + local;
              const started = chunkStartRef.current[idx];
              if (started) durationsRef.current[idx] = Math.max(0.3, (performance.now() - started) / 1000);
            },
            onError: (m) => setErrorMsg(m),
          }
        );
      } else {
        const customBin = await resolveCustomBin(settings.neuralVoiceId);
        for (let i = fromIndex; i < sentences.length; i++) {
          if (token.cancelled) break;
          setActiveIndex(i);
          setBoundaryChar(null);
          setProgressLabel(`Generating sentence ${i + 1} of ${sentences.length}…`);
          const started = performance.now();
          const gen = await generateNeuralSpeech(sentences[i], settings.neuralVoiceId, settings.rate, (p) => {
            const pct = typeof p.progress === "number" ? (p.progress <= 1 ? Math.round(p.progress * 100) : Math.round(p.progress)) : null;
            setProgressLabel(p.status === "ready" ? `Model ready. Generating sentence ${i + 1} of ${sentences.length}…` : `Downloading model ${p.file ?? ""} ${pct !== null ? `${pct}%` : ""}`.trim());
          }, customBin);
          sampleRateRef.current = gen.sampleRate;
          if (token.cancelled) break;
          samplesRef.current[i] = gen.samples;
          durationsRef.current[i] = Math.max(0.3, (performance.now() - started) / 1000);
          setStatus("playing");
          setProgressLabel(`Playing ${i + 1} of ${sentences.length}…`);
          const blob = samplesToWav(gen.samples, gen.sampleRate);
          await playBlob(blob, settings.volume);
          if (token.cancelled) break;
        }
        if (!token.cancelled) await finishRecording(fromIndex);
      }
    } catch (err) {
      if (!token.cancelled) {
        setErrorMsg(err instanceof Error ? err.message : "Speech failed. Try the System engine instead.");
      }
    } finally {
      if (!token.cancelled) {
        setStatus("idle");
        setActiveIndex(-1);
        setBoundaryChar(null);
        setProgressLabel("");
      }
    }
  }, [sentences, isNeural, systemVoices, selectedVoiceId, defaultSystem, settings.rate, settings.pitch, settings.volume, settings.neuralVoiceId, stopPlayback, playBlob, finishRecording, resolveCustomBin]);

  const generateOnly = React.useCallback(async () => {
    if (!sentences.length) { setErrorMsg("Add some text first, then generate audio."); return; }
    stopPlayback();
    const token: CancelToken = { cancelled: false };
    tokenRef.current = token;
    samplesRef.current = [];
    durationsRef.current = {};
    setErrorMsg("");
    setStatus("generating");
    try {
      const customBin = await resolveCustomBin(settings.neuralVoiceId);
      for (let i = 0; i < sentences.length; i++) {
        if (token.cancelled) break;
        setActiveIndex(i);
        setProgressLabel(`Generating sentence ${i + 1} of ${sentences.length}…`);
        const gen = await generateNeuralSpeech(sentences[i], settings.neuralVoiceId, settings.rate, (p) => {
          const pct = typeof p.progress === "number" ? (p.progress <= 1 ? Math.round(p.progress * 100) : Math.round(p.progress)) : null;
          setProgressLabel(p.status === "ready" ? `Model ready. Generating sentence ${i + 1} of ${sentences.length}…` : `Downloading model ${p.file ?? ""} ${pct !== null ? `${pct}%` : ""}`.trim());
        }, customBin);
        sampleRateRef.current = gen.sampleRate;
        samplesRef.current[i] = gen.samples;
        durationsRef.current[i] = gen.samples.length / gen.sampleRate;
      }
      if (!token.cancelled) {
        await finishRecording(0);
        showNotice("Audio generated and saved to Library.");
      }
    } catch (err) {
      if (!token.cancelled) setErrorMsg(err instanceof Error ? `Neural generation failed: ${err.message}` : "Neural generation failed.");
    } finally {
      if (!token.cancelled) { setStatus("idle"); setActiveIndex(-1); setProgressLabel(""); }
    }
  }, [sentences, settings.neuralVoiceId, settings.rate, stopPlayback, finishRecording, resolveCustomBin]);

  const togglePlayPause = React.useCallback(() => {
    if (status === "playing") {
      if (isNeural) audioRef.current?.pause(); else systemSpeech.pause();
      setStatus("paused");
      return;
    }
    if (status === "paused") {
      if (isNeural) void audioRef.current?.play().catch(() => {}); else systemSpeech.resume();
      setStatus("playing");
      return;
    }
    if (status === "generating") return;
    void speakFrom(activeIndex >= 0 && activeIndex < sentences.length ? activeIndex : 0);
  }, [status, isNeural, speakFrom, activeIndex, sentences.length]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); togglePlayPause(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlayPause]);

  // Load the imported custom background track (if any) on mount.
  React.useEffect(() => {
    let alive = true;
    void getCustomMusicBlob().then((b) => { if (alive && b) setCustomMusicBlob(b); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // Background music follows playback state.
  React.useEffect(() => {
    if (settings.bgMusic === "off") { ambientMusic.stop(); return; }
    if (settings.bgMusic === "custom") {
      if ((status === "playing" || status === "generating") && customMusicBlob) ambientMusic.startCustom(customMusicBlob, settings.bgMusicVolume);
      else if (status === "paused") ambientMusic.pause();
      else ambientMusic.stop();
      return;
    }
    if (status === "playing" || status === "generating") ambientMusic.start(settings.bgMusic, settings.bgMusicVolume);
    else if (status === "paused") ambientMusic.pause();
    else ambientMusic.stop();
  }, [status, settings.bgMusic, settings.bgMusicVolume, customMusicBlob]);

  const handleImportMusic = async (list: FileList | null) => {
    const file = list?.[0];
    if (!file) return;
    if (!/\.(mp3|wav|ogg|m4a|webm|flac)$/i.test(file.name) && !file.type.startsWith("audio/")) {
      setErrorMsg("Music files must be audio files (MP3, WAV, OGG, M4A or FLAC).");
      return;
    }
    try {
      await saveCustomMusic(file);
      setCustomMusicBlob(file);
      updateSettings({ customMusicName: file.name, bgMusic: "custom" });
      setErrorMsg("");
      showNotice(`Background music imported: ${file.name}`);
    } catch {
      setErrorMsg("Could not save that music file in this browser.");
    }
  };

  const handleRemoveMusic = async () => {
    await deleteCustomMusic().catch(() => {});
    setCustomMusicBlob(null);
    ambientMusic.stop();
    updateSettings({ customMusicName: "", bgMusic: settings.bgMusic === "custom" ? "off" : settings.bgMusic });
  };

  const handleImportVoice = async (list: FileList | null) => {
    const file = list?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".bin")) {
      setErrorMsg("Voice files must be Kokoro voice files (.bin) from the model repository voices folder.");
      return;
    }
    const buffer = await file.arrayBuffer();
    if (buffer.byteLength < 10000) {
      setErrorMsg("That file is too small to be a Kokoro voice file.");
      return;
    }
    const id = generateId();
    await saveVoiceBin(id, buffer);
    const rawName = file.name.replace(/\.bin$/i, "").replace(/[_-]+/g, " ").trim() || "Custom voice";
    const name = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    addCustomVoice({ id, name });
    updateSettings({ engine: "neural", neuralVoiceId: `custom:${id}` });
    setErrorMsg("");
    showNotice(`Imported voice "${name}" - selected in Neural mode.`);
  };

  const handleDownloadAudio = () => {
    if (generatedUrl) return;
    if (!isNeural) {
      setErrorMsg("System voices cannot be recorded or downloaded in the browser. Switch to the Neural engine, then press Download audio to generate a WAV file.");
      return;
    }
    void generateOnly();
  };

  const handleImport = async (list: FileList | null) => {
    if (!list?.length) return;
    const file = list[0];
    const text = await file.text();
    setCurrentText(text);
    showNotice(`Imported ${file.name}.`);
  };

  const downloadSrt = () => {
    const durations = sentences.map((s, i) => durationsRef.current[i] ?? estimateDuration(s, settings.rate));
    const srt = buildSrt(cuesFromDurations(sentences, durations));
    downloadBlob(srt, `${slugify(detectTitle(currentText))}.srt`, "text/plain;charset=utf-8");
  };

  const isDark = settings.theme === "dark";
  const engineBtn = (id: EngineId, label: string, Icon: React.ComponentType<{ className?: string }>) => (
    <button
      type="button"
      onClick={() => { stopPlayback(); updateSettings({ engine: id }); }}
      className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer", settings.engine === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground")}
    >
      <Icon className="size-3.5" />{label}
    </button>
  );

  const favoriteKey = `${settings.engine}:${selectedVoiceId}`;
  const isFav = favorites.includes(favoriteKey);
  const progressPct = sentences.length ? Math.round(((activeIndex < 0 ? 0 : activeIndex) / sentences.length) * 100) : 0;

  if (!hydrated) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><AudioLines className="size-6" /></span>
          <p className="text-sm">Loading OpenTTS…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 sm:px-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0" title="OpenTTS studio">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><AudioLines className="size-5" /></span>
          <span className="hidden leading-tight min-[900px]:block">
            <span className="block text-sm font-bold tracking-tight">OpenTTS</span>
            <span className="block text-[10px] text-muted-foreground">free · open source · no sign-up</span>
          </span>
        </Link>
        <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
        <span className="hidden max-w-44 truncate text-sm font-medium md:block">{detectTitle(currentText)}</span>
        <span className="hidden items-center gap-1 text-[11px] text-muted-foreground lg:flex"><Check className="size-3.5 text-emerald-600" /> Saved locally</span>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex rounded-lg border bg-muted/50 p-0.5" role="group" aria-label="Speech engine">
            {engineBtn("system", "System", Volume2)}
            {engineBtn("neural", "Neural", BrainCircuit)}
          </div>
          <Link href="/voices" prefetch={false} className="hidden sm:inline-flex"><Button variant="ghost" size="sm"><Volume2 className="size-4" /><span className="hidden xl:inline">Voices</span></Button></Link>
          <Link href="/library" prefetch={false}><Button variant="ghost" size="sm" title="Library" aria-label="Library"><Library className="size-4" /><span className="hidden xl:inline">Library</span></Button></Link>
          <Link href="/settings" prefetch={false}><Button variant="ghost" size="icon" title="Settings" aria-label="Settings"><SettingsIcon className="size-4" /></Button></Link>
          <Button variant="ghost" size="icon" title={isDark ? "Switch to light theme" : "Switch to dark theme"} aria-label="Toggle theme" onClick={() => updateSettings({ theme: isDark ? "light" : "dark" })}>
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
          <Button size="sm" onClick={togglePlayPause} disabled={status === "generating"} className="ml-1 min-w-[92px]">
            {status === "generating" ? <Loader2 className="size-4 animate-spin" /> : status === "playing" ? <Pause className="size-4" /> : <Play className="size-4" />}
            {status === "playing" ? "Pause" : status === "paused" ? "Resume" : status === "generating" ? "Working" : "Play"}
          </Button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="flex flex-col rounded-xl border bg-card shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5 border-b px-3 py-2">
              <FileText className="size-4 text-muted-foreground" />
              <span className="text-sm font-medium">Text to speak</span>
              <span className="ml-auto flex flex-wrap items-center gap-1.5">
                <Button variant="outline" size="sm" onClick={() => importRef.current?.click()} title="Import a .txt or .md file"><FileUp className="size-4" /><span className="hidden md:inline">Import</span></Button>
                <Button variant="outline" size="sm" onClick={() => setCurrentText(DEFAULT_TEXT)} title="Load the welcome sample text"><FileText className="size-4" /><span className="hidden md:inline">Sample</span></Button>
                <Button variant="outline" size="sm" onClick={() => setCurrentText("")} title="Clear the editor"><Eraser className="size-4" /><span className="hidden md:inline">Clear</span></Button>
                <Button variant="secondary" size="sm" onClick={() => { saveTextToLibrary(detectTitle(currentText), currentText, words); showNotice("Saved to Library."); }} title="Save this text to your library"><BookmarkPlus className="size-4" /><span className="hidden md:inline">Save</span></Button>
                <input ref={importRef} type="file" accept=".txt,.md,.markdown,text/plain" className="hidden" onChange={(e) => { void handleImport(e.target.files); e.target.value = ""; }} />
              </span>
            </div>
            <textarea
              value={currentText}
              onChange={(e) => setCurrentText(e.target.value)}
              placeholder="Paste or type the text you want to hear…"
              aria-label="Text to speak"
              className="min-h-56 w-full flex-1 resize-y bg-transparent px-4 py-3 text-base leading-relaxed outline-none placeholder:text-muted-foreground"
              spellCheck
            />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-4 py-2 text-[11px] text-muted-foreground">
              <span>{words.toLocaleString()} words</span>
              <span>{currentText.length.toLocaleString()} chars</span>
              <span>~{formatDuration(estSec)} at {settings.rate.toFixed(2)}x</span>
              <span>{sentences.length} sentence{sentences.length === 1 ? "" : "s"}</span>
              {notice ? <span className="ml-auto font-medium text-primary">{notice}</span> : null}
            </div>
          </section>

          {errorMsg ? (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <section className="rounded-xl border bg-card shadow-xs">
            <div className="flex items-center gap-2 border-b px-4 py-2.5">
              <span className="text-sm font-medium">Sentences</span>
              <Badge variant="secondary">{sentences.length}</Badge>
              <span className="ml-auto text-[11px] text-muted-foreground">Click a sentence to speak from there</span>
            </div>
            {sentences.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">Your sentences will appear here once you add text.</p>
            ) : (
              <ol className="max-h-80 overflow-y-auto p-2">
                {sentences.map((sentence, i) => {
                  const active = i === activeIndex;
                  let inner: React.ReactNode = sentence;
                  if (active && settings.highlight && boundaryChar !== null && status === "playing") {
                    const at = clamp(boundaryChar, 0, sentence.length);
                    let start = at;
                    while (start > 0 && sentence[start - 1] !== " ") start--;
                    let end = at;
                    while (end < sentence.length && sentence[end] !== " ") end++;
                    inner = (<>{sentence.slice(0, start)}<mark className="ol-word-mark">{sentence.slice(start, end)}</mark>{sentence.slice(end)}</>);
                  }
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => void speakFrom(i)}
                        aria-current={active ? "true" : undefined}
                        className={cn("flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left text-sm leading-relaxed transition-colors cursor-pointer", active ? "bg-accent text-accent-foreground" : "hover:bg-accent/60 text-foreground/85")}
                      >
                        <span className="mt-0.5 flex h-4 w-5 shrink-0 items-end justify-center gap-[2px]" aria-hidden>
                          {active && status === "playing" ? (
                            <>
                              <span className="ol-eq-bar w-[3px] rounded bg-primary" style={{ height: 14, animationDelay: "0s" }} />
                              <span className="ol-eq-bar w-[3px] rounded bg-primary" style={{ height: 14, animationDelay: "0.2s" }} />
                              <span className="ol-eq-bar w-[3px] rounded bg-primary" style={{ height: 14, animationDelay: "0.4s" }} />
                            </>
                          ) : (
                            <span className="text-[11px] tabular-nums text-muted-foreground">{i + 1}</span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">{inner}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <section className="rounded-xl border bg-card p-4 shadow-xs lg:sticky lg:top-20">
            <div className="flex items-center justify-center gap-2 pb-1">
              <Button variant="outline" size="icon-lg" className="rounded-full" title="Previous sentence" aria-label="Previous sentence"
                disabled={sentences.length === 0 || status === "generating"}
                onClick={() => void speakFrom(clamp((activeIndex < 0 ? 0 : activeIndex) - 1, 0, Math.max(0, sentences.length - 1)))}>
                <ChevronLeft className="size-5" />
              </Button>
              <Button size="icon-lg" className="size-14 rounded-full" title={status === "playing" ? "Pause (Ctrl+Enter)" : "Play (Ctrl+Enter)"} aria-label={status === "playing" ? "Pause" : "Play"}
                disabled={status === "generating" || sentences.length === 0}
                onClick={togglePlayPause}>
                {status === "generating" ? <Loader2 className="size-6 animate-spin" /> : status === "playing" ? <Pause className="size-6" /> : <Play className="size-6 translate-x-px" />}
              </Button>
              <Button variant="outline" size="icon-lg" className="rounded-full" title="Stop" aria-label="Stop" disabled={status === "idle"} onClick={stopPlayback}>
                <Square className="size-4" />
              </Button>
              <Button variant="outline" size="icon-lg" className="rounded-full" title="Next sentence" aria-label="Next sentence"
                disabled={sentences.length === 0 || status === "generating"}
                onClick={() => void speakFrom(clamp(activeIndex + 1, 0, Math.max(0, sentences.length - 1)))}>
                <ChevronRight className="size-5" />
              </Button>
              <Button variant="ghost" size="icon" title="Restart from beginning" aria-label="Restart" disabled={status === "generating" || sentences.length === 0} onClick={() => void speakFrom(0)}>
                <RotateCcw className="size-4" />
              </Button>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="mt-1.5 text-center text-[11px] text-muted-foreground" aria-live="polite">
              {progressLabel || (status === "paused" ? "Paused" : sentences.length ? `Sentence ${clamp(activeIndex + 1, 0, sentences.length)} of ${sentences.length}` : "Add text to begin")}
            </p>

            <div className="mt-4 space-y-3 border-t pt-4">
              <div>
                <label htmlFor="tts-voice-search" className="mb-1.5 block text-xs font-medium text-muted-foreground">Voice</label>
                <input id="tts-voice-search" value={voiceQuery} onChange={(e) => setVoiceQuery(e.target.value)} placeholder={isNeural ? "Search neural voices…" : "Search system voices…"}
                  className="mb-2 h-9 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]" />
                <div className="flex items-center gap-1.5">
                  <select
                    value={selectedVoiceId}
                    onChange={(e) => updateSettings(isNeural ? { neuralVoiceId: e.target.value } : { systemVoiceId: e.target.value })}
                    className="h-10 min-w-0 flex-1 cursor-pointer rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                    aria-label="Select voice"
                  >
                    {!isNeural && systemVoices.length === 0 ? <option value="">Loading system voices…</option> : null}
                    {!isNeural && !selectedVoice && selectedVoiceId ? <option value={selectedVoiceId}>{selectedVoiceId}</option> : null}
                    {filteredVoices.map((v) => (
                      <option key={v.id} value={v.id}>{v.name} - {v.lang}{v.localService ? " (offline)" : ""}</option>
                    ))}
                  </select>
                  <Button variant="outline" size="icon" title={isFav ? "Remove from favorites" : "Add to favorites"} aria-label="Toggle favorite voice" disabled={!selectedVoiceId}
                    onClick={() => toggleFavorite(favoriteKey)}>
                    <Star className={cn("size-4", isFav && "fill-primary text-primary")} />
                  </Button>
                </div>
                {selectedVoice ? <p className="mt-1.5 text-[11px] text-muted-foreground">{selectedVoice.description ?? `${selectedVoice.lang}${selectedVoice.localService ? " · works offline" : ""}`}</p> : null}
                {!isNeural && systemVoices.length === 0 ? (
                  <p className="mt-1.5 text-[11px] text-muted-foreground">No system voices found in this browser yet. They usually load a moment after the page opens - or try Chrome/Edge.</p>
                ) : null}
              </div>

              <SliderRow label="Speed" value={settings.rate} min={0.5} max={2} step={0.05} display={`${settings.rate.toFixed(2)}x`} onChange={(v) => updateSettings({ rate: v })} />
              <SliderRow label="Pitch" value={settings.pitch} min={0} max={2} step={0.05} display={settings.pitch.toFixed(2)} disabled={isNeural} onChange={(v) => updateSettings({ pitch: v })} />
              <SliderRow label="Volume" value={settings.volume} min={0} max={1} step={0.05} display={`${Math.round(settings.volume * 100)}%`} onChange={(v) => updateSettings({ volume: v })} />

              <div>
                <label htmlFor="tts-bg-music" className="mb-1.5 block text-xs font-medium text-muted-foreground">Background music</label>
                <select
                  id="tts-bg-music"
                  value={settings.bgMusic}
                  onChange={(e) => updateSettings({ bgMusic: e.target.value as typeof settings.bgMusic })}
                  className="h-9 w-full cursor-pointer rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                  aria-label="Background music"
                >
                  <option value="off">Off</option>
                  <option value="pad">Calm pad</option>
                  <option value="piano">Gentle piano</option>
                  <option value="rain">Rain</option>
                  <option value="custom">Custom (imported)</option>
                </select>
                <div className="mt-2 flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => musicImportRef.current?.click()}>
                    <Upload className="size-4" /> Import music
                  </Button>
                  <input ref={musicImportRef} type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac" className="hidden"
                    aria-label="Import background music file"
                    onChange={(e) => { void handleImportMusic(e.target.files); e.target.value = ""; }} />
                  {settings.customMusicName ? (
                    <>
                      <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground" title={settings.customMusicName}>{settings.customMusicName}</span>
                      <Button variant="ghost" size="icon-xs" title="Remove imported music" aria-label="Remove imported music" className="hover:text-destructive" onClick={() => void handleRemoveMusic()}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">MP3, WAV, OGG or M4A</span>
                  )}
                </div>
                {settings.bgMusic === "custom" && !customMusicBlob ? (
                  <p className="mt-1.5 text-[11px] text-muted-foreground">Import a music file above to use it as background music.</p>
                ) : null}
              </div>
              {settings.bgMusic !== "off" ? (
                <SliderRow label="Music volume" value={settings.bgMusicVolume} min={0} max={0.5} step={0.01} display={`${Math.round(settings.bgMusicVolume * 100)}%`} onChange={(v) => updateSettings({ bgMusicVolume: v })} />
              ) : null}

              <div className="space-y-2 border-t pt-4">
                {isNeural ? (
                  <>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      {neuralModelLabel()}. First generation downloads the model once (cached afterwards). Generated audio can be downloaded and is saved to your Library.
                    </p>
                    <Button variant="outline" className="w-full" disabled={status === "generating" || sentences.length === 0} onClick={() => void generateOnly()}>
                      {status === "generating" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                      Generate audio (no playback)
                    </Button>
                    <Button variant="outline" className="w-full" disabled={status === "generating"} onClick={() => voiceImportRef.current?.click()}>
                      <Upload className="size-4" /> Import voice (.bin)
                    </Button>
                    <input ref={voiceImportRef} type="file" accept=".bin" className="hidden"
                      aria-label="Import Kokoro voice file"
                      onChange={(e) => { void handleImportVoice(e.target.files); e.target.value = ""; }} />
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      Extra Kokoro voices live in the model repo voices folder (e.g. af_jessica.bin). Import one and it appears in the Neural voice list, ready to use.
                    </p>
                  </>
                ) : (
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    System voices play live in your browser and cannot be recorded or downloaded (browser limitation). Switch to the Neural engine to generate downloadable WAV audio.
                  </p>
                )}
                {generatedUrl ? (
                  <a href={generatedUrl} download={generatedName} className="block">
                    <Button className="w-full"><Download className="size-4" /> Download audio (WAV)</Button>
                  </a>
                ) : (
                  <Button className="w-full" disabled={status === "generating" || sentences.length === 0} onClick={handleDownloadAudio}>
                    {status === "generating" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Download audio
                  </Button>
                )}
                <Button variant="outline" className="w-full" disabled={sentences.length === 0} onClick={downloadSrt} title="Download subtitles for this text">
                  <Download className="size-4" /> Download subtitles (.srt)
                </Button>
              </div>
            </div>
          </section>

          <p className="px-1 text-center text-[11px] leading-relaxed text-muted-foreground">
            100% in your browser · nothing is uploaded · <Link href="/settings" prefetch={false} className="underline underline-offset-2">Engine settings</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
