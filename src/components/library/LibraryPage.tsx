"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AudioLines, Download, FileText, FolderOpen, Pencil, Trash2 } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { deleteRecording, formatBytes, listRecordings } from "@/lib/storage";
import { formatDate, formatDuration, slugify, cn } from "@/lib/utils";
import { useTtsStore } from "@/store/ttsStore";
import type { LibraryText, RecordingMeta } from "@/types";

interface LoadedRecording extends RecordingMeta { url: string }

export function LibraryPage() {
  const router = useRouter();
  const libraryTexts = useTtsStore((s) => s.libraryTexts);
  const setCurrentText = useTtsStore((s) => s.setCurrentText);
  const renameLibraryText = useTtsStore((s) => s.renameLibraryText);
  const deleteLibraryText = useTtsStore((s) => s.deleteLibraryText);

  const [tab, setTab] = React.useState<"recordings" | "texts">("recordings");
  const [recordings, setRecordings] = React.useState<LoadedRecording[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [deleteRec, setDeleteRec] = React.useState<LoadedRecording | null>(null);
  const [deleteText, setDeleteText] = React.useState<LibraryText | null>(null);
  const [renameTarget, setRenameTarget] = React.useState<LibraryText | null>(null);
  const [renameValue, setRenameValue] = React.useState("");

  React.useEffect(() => {
    let alive = true;
    listRecordings()
      .then((recs) => {
        if (!alive) return;
        setRecordings(recs.map((r) => ({ ...r, url: URL.createObjectURL(r.blob) })));
      })
      .catch(() => { /* IndexedDB unavailable: recordings list stays empty */ })
      .finally(() => { if (alive) setLoading(false); });
    return () => {
      alive = false;
      setRecordings((prev) => { prev.forEach((r) => URL.revokeObjectURL(r.url)); return prev; });
    };
  }, []);

  const openText = (t: LibraryText) => { setCurrentText(t.text); router.push("/"); };

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader active="library" />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-2xl font-bold tracking-tight">Library</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Your saved texts and generated recordings, stored only in this browser (IndexedDB). Nothing is uploaded.
        </p>

        <div className="mt-6 flex rounded-lg border bg-muted/50 p-0.5 w-fit" role="group" aria-label="Library type">
          <button type="button" onClick={() => setTab("recordings")}
            className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer", tab === "recordings" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>
            <AudioLines className="size-3.5" /> Recordings ({recordings.length})
          </button>
          <button type="button" onClick={() => setTab("texts")}
            className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer", tab === "texts" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>
            <FileText className="size-3.5" /> Saved texts ({libraryTexts.length})
          </button>
        </div>

        {tab === "recordings" ? (
          loading ? <p className="py-14 text-center text-sm text-muted-foreground">Loading recordings…</p> :
          recordings.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed p-10 text-center">
              <AudioLines className="mx-auto size-10 text-muted-foreground" />
              <p className="mt-3 font-medium">No recordings yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Switch to the Neural engine in the studio, generate audio, and it will be saved here automatically for playback and download.</p>
              <Link href="/" className="mt-4 inline-block"><Button>Open the studio</Button></Link>
            </div>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recordings.map((r) => (
                <article key={r.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="min-w-0 flex-1 truncate text-sm font-semibold" title={r.title}>{r.title}</h2>
                    <Badge variant="secondary">{formatDuration(r.durationSec)}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{formatDate(r.createdAt)} · {r.sentenceCount} sentences · {formatBytes(r.blob.size)} · WAV</p>
                  <audio controls src={r.url} className="w-full" preload="metadata" aria-label={`Recording ${r.title}`} />
                  <div className="mt-auto flex gap-2">
                    <a href={r.url} download={`${slugify(r.title)}.wav`} className="flex-1">
                      <Button className="w-full" size="sm"><Download className="size-4" /> Download WAV</Button>
                    </a>
                    <Button variant="outline" size="icon-sm" title="Delete recording" aria-label="Delete recording" className="hover:text-destructive" onClick={() => setDeleteRec(r)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : libraryTexts.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed p-10 text-center">
            <FileText className="mx-auto size-10 text-muted-foreground" />
            <p className="mt-3 font-medium">No saved texts yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">In the studio, write or paste text and press Save - it will appear here for one-click replay.</p>
            <Link href="/" className="mt-4 inline-block"><Button>Open the studio</Button></Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {libraryTexts.map((t) => (
              <article key={t.id} className="flex flex-col rounded-xl border bg-card p-4 shadow-xs">
                <h2 className="truncate text-sm font-semibold" title={t.title}>{t.title}</h2>
                <p className="mt-1 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">{t.text}</p>
                <p className="mt-2 text-[11px] text-muted-foreground">{t.words.toLocaleString()} words · {formatDate(t.updatedAt)}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" className="flex-1" onClick={() => openText(t)}><FolderOpen className="size-4" /> Open in studio</Button>
                  <Button variant="outline" size="icon-sm" title="Rename" aria-label="Rename text" onClick={() => { setRenameTarget(t); setRenameValue(t.title); }}><Pencil className="size-4" /></Button>
                  <Button variant="outline" size="icon-sm" title="Delete" aria-label="Delete text" className="hover:text-destructive" onClick={() => setDeleteText(t)}><Trash2 className="size-4" /></Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <Dialog open={!!renameTarget} onClose={() => setRenameTarget(null)} title="Rename text">
        <label className="block text-sm font-medium" htmlFor="rename-text">Title</label>
        <Input id="rename-text" className="mt-1.5" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus
          onKeyDown={(e) => { if (e.key === "Enter" && renameTarget && renameValue.trim()) { renameLibraryText(renameTarget.id, renameValue.trim()); setRenameTarget(null); } }} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setRenameTarget(null)}>Cancel</Button>
          <Button onClick={() => { if (renameTarget && renameValue.trim()) renameLibraryText(renameTarget.id, renameValue.trim()); setRenameTarget(null); }}>Rename</Button>
        </DialogFooter>
      </Dialog>

      <Dialog open={!!deleteRec} onClose={() => setDeleteRec(null)} title="Delete this recording?" description={deleteRec ? `"${deleteRec.title}" will be permanently removed from this browser.` : undefined}>
        <DialogFooter>
          <Button variant="outline" onClick={() => setDeleteRec(null)}>Cancel</Button>
          <Button variant="destructive" onClick={() => {
            if (deleteRec) { void deleteRecording(deleteRec.id); URL.revokeObjectURL(deleteRec.url); setRecordings((prev) => prev.filter((r) => r.id !== deleteRec.id)); }
            setDeleteRec(null);
          }}>Delete recording</Button>
        </DialogFooter>
      </Dialog>

      <Dialog open={!!deleteText} onClose={() => setDeleteText(null)} title="Delete this text?" description={deleteText ? `"${deleteText.title}" will be permanently removed from this browser.` : undefined}>
        <DialogFooter>
          <Button variant="outline" onClick={() => setDeleteText(null)}>Cancel</Button>
          <Button variant="destructive" onClick={() => { if (deleteText) deleteLibraryText(deleteText.id); setDeleteText(null); }}>Delete text</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
