"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Play, Search, Star, Trash2 } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SAMPLE_VOICE_PHRASE } from "@/data/default-text";
import { NEURAL_VOICES } from "@/data/neural-voices";
import { samplesToWav } from "@/lib/tts/audio";
import { generateNeuralSpeech } from "@/lib/tts/neuralEngine";
import { deleteVoiceBin, getVoiceBin } from "@/lib/storage";
import { loadSystemVoices, systemSpeech } from "@/lib/tts/systemEngine";
import { cn } from "@/lib/utils";
import { useTtsStore } from "@/store/ttsStore";
import type { EngineId, VoiceOption } from "@/types";

export function VoicesPage() {
  const router = useRouter();
  const settings = useTtsStore((s) => s.settings);
  const updateSettings = useTtsStore((s) => s.updateSettings);
  const favorites = useTtsStore((s) => s.favorites);
  const customVoices = useTtsStore((s) => s.customVoices);
  const removeCustomVoice = useTtsStore((s) => s.removeCustomVoice);
  const toggleFavorite = useTtsStore((s) => s.toggleFavorite);

  const [tab, setTab] = React.useState<EngineId>(settings.engine);
  const [systemVoices, setSystemVoices] = React.useState<VoiceOption[]>([]);
  const [query, setQuery] = React.useState("");
  const [langFilter, setLangFilter] = React.useState("all");
  const [busyId, setBusyId] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState("");

  React.useEffect(() => {
    let alive = true;
    void loadSystemVoices().then((v) => { if (alive) setSystemVoices(v); });
    const onChange = () => { void loadSystemVoices().then((v) => { if (alive) setSystemVoices(v); }); };
    if ("speechSynthesis" in window) window.speechSynthesis.addEventListener("voiceschanged", onChange);
    return () => { alive = false; if ("speechSynthesis" in window) window.speechSynthesis.removeEventListener("voiceschanged", onChange); };
  }, []);

  const all: VoiceOption[] = tab === "system"
    ? systemVoices
    : [...NEURAL_VOICES, ...customVoices.map((cv) => ({ id: `custom:${cv.id}`, name: cv.name, lang: "en", engine: "neural" as const, description: "Imported Kokoro voice (.bin)" }))];
  const langs = [...new Set(all.map((v) => v.lang))].sort();
  const filtered = all.filter((v) =>
    (langFilter === "all" || v.lang === langFilter) &&
    `${v.name} ${v.lang} ${v.description ?? ""} ${v.genderHint ?? ""}`.toLowerCase().includes(query.toLowerCase())
  );
  const favFirst = [...filtered].sort((a, b) => {
    const af = favorites.includes(`${tab}:${a.id}`) ? 0 : 1;
    const bf = favorites.includes(`${tab}:${b.id}`) ? 0 : 1;
    return af - bf;
  });

  const preview = async (voice: VoiceOption) => {
    setErrorMsg("");
    if (tab === "system") {
      systemSpeech.speakOnce(SAMPLE_VOICE_PHRASE, { voiceId: voice.id, rate: settings.rate, pitch: settings.pitch, volume: settings.volume });
      return;
    }
    setBusyId(voice.id);
    try {
      const bin = voice.id.startsWith("custom:") ? await getVoiceBin(voice.id.slice("custom:".length)) : undefined;
      const gen = await generateNeuralSpeech(SAMPLE_VOICE_PHRASE, voice.id, settings.rate, undefined, bin);
      const url = URL.createObjectURL(samplesToWav(gen.samples, gen.sampleRate));
      const audio = new Audio(url);
      audio.volume = settings.volume;
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Neural preview failed. Check your connection for the one-time model download.");
    } finally {
      setBusyId("");
    }
  };

  const applyVoice = (voice: VoiceOption) => {
    updateSettings(tab === "system" ? { engine: "system", systemVoiceId: voice.id } : { engine: "neural", neuralVoiceId: voice.id });
    router.push("/");
  };

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader active="voices" />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-2xl font-bold tracking-tight">Voices</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          System voices come from your device and work instantly (but cannot be downloaded as audio files).
          Neural voices are generated locally by the Kokoro model - the first preview downloads the model once, then it is cached in your browser.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border bg-muted/50 p-0.5" role="group" aria-label="Voice engine">
            {(["system", "neural"] as EngineId[]).map((e) => (
              <button key={e} type="button" onClick={() => { setTab(e); setLangFilter("all"); }}
                className={cn("rounded-md px-3 py-1.5 text-xs font-medium capitalize cursor-pointer", tab === e ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>
                {e === "system" ? `System (${systemVoices.length})` : `Neural (${NEURAL_VOICES.length})`}
              </button>
            ))}
          </div>
          <div className="relative min-w-52 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search voices, languages…" className="pl-9" aria-label="Search voices" />
          </div>
          <select value={langFilter} onChange={(e) => setLangFilter(e.target.value)} aria-label="Filter by language"
            className="h-9 cursor-pointer rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]">
            <option value="all">All languages</option>
            {langs.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>

        {errorMsg ? <p className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">{errorMsg}</p> : null}

        {tab === "system" && systemVoices.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed p-10 text-center">
            <p className="font-medium">No system voices found yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Browsers load voices asynchronously and the list varies by device. Wait a moment and refresh - Chrome and Edge usually offer the most voices.</p>
          </div>
        ) : favFirst.length === 0 ? (
          <p className="py-14 text-center text-sm text-muted-foreground">No voices match your search.</p>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {favFirst.map((v) => {
              const key = `${tab}:${v.id}`;
              const isFav = favorites.includes(key);
              const isActive = tab === "system" ? settings.systemVoiceId === v.id : settings.neuralVoiceId === v.id;
              return (
                <article key={v.id} className="flex flex-col rounded-xl border bg-card p-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold" title={v.name}>{v.name}</h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">{v.description ?? `${v.lang}${v.genderHint ? ` · ${v.genderHint}` : ""}`}</p>
                    </div>
                    <span className="flex shrink-0 items-center gap-0.5">
                      {v.id.startsWith("custom:") ? (
                        <button type="button" aria-label="Delete imported voice" title="Delete imported voice" className="cursor-pointer rounded-md p-1 hover:bg-accent hover:text-destructive"
                          onClick={() => { const cid = v.id.slice("custom:".length); removeCustomVoice(cid); void deleteVoiceBin(cid); }}>
                          <Trash2 className="size-4" />
                        </button>
                      ) : null}
                      <button type="button" onClick={() => toggleFavorite(key)} aria-label={isFav ? "Remove favorite" : "Add favorite"} className="cursor-pointer rounded-md p-1 hover:bg-accent">
                        <Star className={cn("size-4", isFav ? "fill-primary text-primary" : "text-muted-foreground")} />
                      </button>
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="secondary">{v.lang}</Badge>
                    {v.localService ? <Badge variant="outline">offline</Badge> : null}
                    {v.isDefault ? <Badge variant="outline">browser default</Badge> : null}
                    {isActive && settings.engine === tab ? <Badge>active</Badge> : null}
                  </div>
                  <div className="mt-4 flex gap-2 pt-1 mt-auto">
                    <Button variant="outline" size="sm" className="flex-1" disabled={busyId === v.id} onClick={() => void preview(v)}>
                      {busyId === v.id ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} Preview
                    </Button>
                    <Button size="sm" className="flex-1" onClick={() => applyVoice(v)}>Use voice <ArrowRight className="size-4" /></Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
