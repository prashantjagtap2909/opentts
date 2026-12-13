# Changelog

All notable changes to OpenTTS are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Studio-first interface: the app opens straight into text-to-speech at `/` - no homepage, no sign-up.
- System voices engine (Web Speech API) with sentence queueing, word highlighting, speed/pitch/volume controls, per-voice preview and favorites.
- Neural engine (Kokoro-82M via Transformers.js): local generation, progressive playback, downloadable WAV audio, and automatic recording saves.
- Background music generator (pad/piano/rain via Web Audio) with its own volume, following playback state.
- Import custom Kokoro `.bin` voice files and use them as neural voices.
- Sentence segmentation with long-sentence splitting, clickable sentence list, and previous/next/restart playback controls.
- `.txt`/`.md` import by button or drag-and-drop.
- Library page with IndexedDB recordings and saved texts; Voices gallery; Settings page (engine, defaults, storage, neural cache clearing).
- Subtitle (`.srt`) export from sentence timings.
- Cloudflare Workers deployment (`wrangler.jsonc`, `public/_headers` COOP/COEP, `cf:deploy` script) plus GitHub Pages fallback workflow.
- Design tokens, file layout and coding standards matched to the project reference client (Next.js 16, React 19, Tailwind v4, shadcn/new-york, Zustand).

## [1.0.0] - 2026-12-13

### Added
- Initial open-source release.
