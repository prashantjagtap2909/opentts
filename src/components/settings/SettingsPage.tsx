"use client";

import * as React from "react";
import { AlertTriangle, HardDrive, Trash2 } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { estimateStorageBytes, formatBytes, clearRecordings, clearVoiceBins, deleteCustomMusic, listRecordings } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { useTtsStore } from "@/store/ttsStore";
import type { EngineId, ThemeMode } from "@/types";

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer", checked ? "bg-primary" : "bg-input")}>
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-background shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {hint ? <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card px-5 py-2 shadow-xs">
      <h2 className="border-b py-3 text-sm font-semibold">{title}</h2>
      <div className="divide-y">{children}</div>
    </section>
  );
}

function SliderRow({ label, value, min, max, step, display, onChange, disabled }: {
  label: string; value: number; min: number; max: number; step: number; display: string; onChange: (v: number) => void; disabled?: boolean;
}) {
  return (
    <Row title={label} hint={display}>
      <input type="range" className="ol-range w-44" min={min} max={max} step={step} value={value} disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
    </Row>
  );
}

export function SettingsPage() {
  const settings = useTtsStore((s) => s.settings);
  const updateSettings = useTtsStore((s) => s.updateSettings);
  const resetAll = useTtsStore((s) => s.resetAll);
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [storage, setStorage] = React.useState<{ usage: number; quota: number; recordings: number }>({ usage: 0, quota: 0, recordings: 0 });
  const [cacheMsg, setCacheMsg] = React.useState("");

  const refreshStorage = React.useCallback(() => {
    void Promise.all([estimateStorageBytes(), listRecordings().catch(() => [])]).then(([est, recs]) =>
      setStorage({ usage: est.usage, quota: est.quota, recordings: recs.length }));
  }, []);

  React.useEffect(() => { refreshStorage(); }, [refreshStorage]);

  const clearNeuralCache = async () => {
    try {
      const keys = await caches.keys();
      const ours = keys.filter((k) => /transformers|huggingface|kokoro/i.test(k));
      await Promise.all(ours.map((k) => caches.delete(k)));
      setCacheMsg(ours.length ? `Cleared ${ours.length} neural model cache(s). The model will download again on next generation.` : "No neural model cache found in this browser yet.");
      refreshStorage();
    } catch {
      setCacheMsg("Could not access the browser cache storage.");
    }
  };

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader active="settings" />
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">Applied instantly and saved in this browser.</p>
        </div>

        <Section title="Speech engine">
          <Row title="Engine" hint="System uses your device built-in voices. Neural generates downloadable audio locally with the Kokoro model (one-time download, then cached).">
            <div className="flex rounded-lg border bg-muted/50 p-0.5" role="group" aria-label="Speech engine">
              {(["system", "neural"] as EngineId[]).map((e) => (
                <button key={e} type="button" onClick={() => updateSettings({ engine: e })}
                  className={cn("rounded-md px-3 py-1.5 text-xs font-medium capitalize cursor-pointer", settings.engine === e ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>
                  {e}
                </button>
              ))}
            </div>
          </Row>
          <SliderRow label="Default speed" value={settings.rate} min={0.5} max={2} step={0.05} display={`${settings.rate.toFixed(2)}x`} onChange={(v) => updateSettings({ rate: v })} />
          <SliderRow label="Default pitch (system voices)" value={settings.pitch} min={0} max={2} step={0.05} display={settings.pitch.toFixed(2)} disabled={settings.engine === "neural"} onChange={(v) => updateSettings({ pitch: v })} />
          <SliderRow label="Default volume" value={settings.volume} min={0} max={1} step={0.05} display={`${Math.round(settings.volume * 100)}%`} onChange={(v) => updateSettings({ volume: v })} />
          <Row title="Background music" hint="Generated ambience that plays quietly under speech (no audio files needed).">
            <select
              value={settings.bgMusic}
              onChange={(e) => updateSettings({ bgMusic: e.target.value as typeof settings.bgMusic })}
              className="h-9 cursor-pointer rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              aria-label="Background music"
            >
              <option value="off">Off</option>
              <option value="pad">Calm pad</option>
              <option value="piano">Gentle piano</option>
              <option value="rain">Rain</option>
              <option value="custom">Custom (import in studio)</option>
            </select>
          </Row>
          {settings.bgMusic !== "off" ? (
            <SliderRow label="Music volume" value={settings.bgMusicVolume} min={0} max={0.5} step={0.01} display={`${Math.round(settings.bgMusicVolume * 100)}%`} onChange={(v) => updateSettings({ bgMusicVolume: v })} />
          ) : null}
        </Section>

        <Section title="Reading">
          <Row title="Word highlighting" hint="Highlight the spoken word inside the active sentence (best supported in Chrome/Edge).">
            <Toggle checked={settings.highlight} onChange={(v) => updateSettings({ highlight: v })} label="Word highlighting" />
          </Row>
        </Section>

        <Section title="Appearance">
          <Row title="Theme" hint="System follows your operating-system light/dark preference.">
            <div className="flex rounded-lg border bg-muted/50 p-0.5" role="group" aria-label="Theme">
              {(["light", "dark", "system"] as ThemeMode[]).map((m) => (
                <button key={m} type="button" onClick={() => updateSettings({ theme: m })}
                  className={cn("rounded-md px-3 py-1.5 text-xs font-medium capitalize cursor-pointer", settings.theme === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>
                  {m}
                </button>
              ))}
            </div>
          </Row>
        </Section>

        <Section title="Your data">
          <Row title="Stored locally" hint={`${storage.recordings} recording(s) · about ${formatBytes(storage.usage)}${storage.quota ? ` of ${formatBytes(storage.quota)}` : ""} used by this origin. Nothing is uploaded, ever.`}>
            <Badge variant="secondary"><HardDrive className="size-3.5" /> This browser only</Badge>
          </Row>
          <Row title="Clear neural model cache" hint="Removes the downloaded Kokoro model from this browser. It will download again on first generation.">
            <Button variant="outline" size="sm" onClick={() => void clearNeuralCache()}><Trash2 className="size-4" /> Clear cache</Button>
          </Row>
          {cacheMsg ? <p className="py-2 text-xs font-medium text-primary" role="status">{cacheMsg}</p> : null}
          <Row title="Reset everything" hint="Delete saved texts, recordings and settings on this device and restore defaults.">
            <Button variant="destructive" size="sm" onClick={() => setConfirmReset(true)}><AlertTriangle className="size-4" /> Reset data</Button>
          </Row>
        </Section>
      </main>

      <Dialog open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset all OpenTTS data?" description="All saved texts, recordings and settings on this device will be deleted. The neural model cache remains (clear it separately above). This cannot be undone.">
        <DialogFooter>
          <Button variant="outline" onClick={() => setConfirmReset(false)}>Cancel</Button>
          <Button variant="destructive" onClick={() => { resetAll(); void Promise.all([clearRecordings(), clearVoiceBins(), deleteCustomMusic()]).then(refreshStorage); setConfirmReset(false); }}>Yes, reset everything</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
