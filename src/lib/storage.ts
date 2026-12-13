import type { RecordingMeta } from "@/types";

/** Minimal IndexedDB wrapper for recordings and imported voice files. */
const DB_NAME = "open-tts-db";
const DB_VERSION = 3;
const RECORDINGS = "recordings";
const VOICE_BINS = "voiceBins";
const CUSTOM_MUSIC = "customMusic";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(RECORDINGS)) db.createObjectStore(RECORDINGS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(VOICE_BINS)) db.createObjectStore(VOICE_BINS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(CUSTOM_MUSIC)) db.createObjectStore(CUSTOM_MUSIC, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(storeName: string, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(storeName, mode);
        const request = run(transaction.objectStore(storeName));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => db.close();
      })
  );
}

export async function saveRecording(recording: RecordingMeta): Promise<void> {
  await tx(RECORDINGS, "readwrite", (s) => s.put(recording) as unknown as IDBRequest<void>);
}

export async function listRecordings(): Promise<RecordingMeta[]> {
  const all = await tx<RecordingMeta[]>(RECORDINGS, "readonly", (s) => s.getAll() as IDBRequest<RecordingMeta[]>);
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteRecording(id: string): Promise<void> {
  await tx(RECORDINGS, "readwrite", (s) => s.delete(id) as IDBRequest<void>);
}

export async function clearRecordings(): Promise<void> {
  await tx(RECORDINGS, "readwrite", (s) => s.clear() as IDBRequest<void>);
}

/* Imported Kokoro voice style files (.bin), keyed by custom voice id. */

interface VoiceBinRecord { id: string; buffer: ArrayBuffer }

export async function saveVoiceBin(id: string, buffer: ArrayBuffer): Promise<void> {
  await tx(VOICE_BINS, "readwrite", (s) => s.put({ id, buffer }) as unknown as IDBRequest<void>);
}

export async function getVoiceBin(id: string): Promise<ArrayBuffer | undefined> {
  const rec = await tx<VoiceBinRecord | undefined>(VOICE_BINS, "readonly", (s) => s.get(id) as IDBRequest<VoiceBinRecord | undefined>);
  return rec?.buffer;
}

export async function deleteVoiceBin(id: string): Promise<void> {
  await tx(VOICE_BINS, "readwrite", (s) => s.delete(id) as IDBRequest<void>);
}

export async function clearVoiceBins(): Promise<void> {
  await tx(VOICE_BINS, "readwrite", (s) => s.clear() as IDBRequest<void>);
}

/* Imported custom background music track (single record). */

export async function saveCustomMusic(blob: Blob): Promise<void> {
  await tx(CUSTOM_MUSIC, "readwrite", (s) => s.put({ id: "current", blob }) as unknown as IDBRequest<void>);
}

export async function getCustomMusicBlob(): Promise<Blob | undefined> {
  const rec = await tx<{ id: string; blob: Blob } | undefined>(CUSTOM_MUSIC, "readonly", (s) => s.get("current") as IDBRequest<{ id: string; blob: Blob } | undefined>);
  return rec?.blob;
}

export async function deleteCustomMusic(): Promise<void> {
  await tx(CUSTOM_MUSIC, "readwrite", (s) => s.delete("current") as IDBRequest<void>);
}

export async function estimateStorageBytes(): Promise<{ usage: number; quota: number }> {
  try {
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
    }
  } catch { /* ignore */ }
  return { usage: 0, quota: 0 };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(1)} ${units[i]}`;
}
