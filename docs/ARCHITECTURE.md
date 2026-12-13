# Architecture

OpenTTS is a **frontend-only** Next.js application. There is no
backend, no database and no text or audio ever leaves the browser
(apart from the one-time neural model download).

## Data flow

```
/ (studio)                  /voices             /library            /settings
    |                         |                    |                   |
    +------ Zustand store (localStorage: settings, current text, favorites, saved texts)
    +------ IndexedDB (recordings: WAV blobs from the neural engine)
```

- **State** (`src/store/ttsStore.ts`) - Zustand with `persist` under
  the `opentts-store-v1` localStorage key. Seeds the welcome sample
  text on first run.
- **Recordings** (`src/lib/storage.ts`) - a small promise-based
  IndexedDB wrapper; audio blobs are too large for localStorage.
- **Text processing** (`src/lib/tts/segment.ts`) - sentence
  segmentation via `Intl.Segmenter` (regex fallback), long-sentence
  splitting and title detection.

## Speech engines

Both engines sit behind one job: given sentences + voice + rate/pitch/
volume, speak them in order with per-sentence callbacks.

1. **System** (`src/lib/tts/systemEngine.ts`) - Web Speech API.
   Utterances are queued one sentence at a time (stable for long
   documents), `voiceschanged` populates the voice list, boundary
   events drive word highlighting, and a periodic-resume workaround
   covers Chrome's long-utterance pause bug. System audio cannot be
   captured or downloaded (browser limitation).
2. **Neural** (`src/lib/tts/neuralEngine.ts`) - Kokoro-82M via
   `kokoro-js`, lazy-imported so the studio works even if the model
   cannot load. The model downloads `q8` weights first (fp32 fallback)
   from Hugging Face and caches them in the browser.
   Generation is per sentence: samples play immediately and are kept
   for WAV merging (`src/lib/tts/audio.ts`), subtitle timing, and
   automatic saving to the Library. Imported Kokoro `.bin` voices are
   supported too: text is phonemized (`phonemizer`), tokenized, and
   the style row is sliced from the user's file (stored in IndexedDB).
3. **Background music** (`src/lib/tts/ambient.ts`) - generated Web Audio
   ambience (pad chords, gentle piano plucks, or filtered rain noise)
   mixed quietly under speech; it starts/stops/pauses with playback
   and needs no audio assets. A user-imported music file can also loop
   underneath (stored in IndexedDB via `src/lib/storage.ts`).

## Export

- **WAV** - 16-bit PCM encoder written in `src/lib/tts/audio.ts`
  (no dependency). Neural recordings download as one merged WAV.
- **SRT** - cues built from measured (system) or exact sample-based
  (neural) sentence durations.

## Routing and deployment

Static export (`output: "export"`, `trailingSlash: true`) produces
four routes in `out/`: `/` (studio - there is intentionally no
homepage), `/voices`, `/library`, `/settings`.

**Cloudflare Workers is the primary target**: `wrangler.jsonc` serves
`out/` as Workers Static Assets, and `public/_headers` sends
`Cross-Origin-Opener-Policy: same-origin` plus
`Cross-Origin-Embedder-Policy: credentialless`, which allows the
neural engine's ONNX/WASM runtime to use multiple threads where
supported. GitHub Pages remains a fallback (the workflow builds with
`NEXT_PUBLIC_BASE_PATH=/opentts`).

## Privacy model

Texts stay in localStorage, recordings in IndexedDB, settings in
localStorage. No analytics, no accounts, no uploads. The only network
traffic after first load is the optional model download and (for the
transformers runtime) its WASM files. Report vulnerabilities via
[SECURITY.md](../SECURITY.md).
