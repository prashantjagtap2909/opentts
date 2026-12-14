# OpenTTS

**A free, open-source text-to-speech studio that runs entirely in your browser.**

No account. No server. No uploads. Your text never leaves your device.

**Repository:** https://github.com/prashantjagtap2909/opentts
**Live site:** https://opentts.prashantjagtap06532.workers.dev/

![License](https://img.shields.io/badge/license-MIT-blue.svg) ![Next.js](https://img.shields.io/badge/Next.js-16-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)

OpenTTS opens **straight into the studio** - there is no homepage, no
paywall and no sign-up wall. Paste any text, pick a voice, and listen -
sentence by sentence, with following-along highlighting. Switch to the
Neural engine to generate natural audio locally and **download it as WAV**.

## Features

- **Two engines** - System voices (your device built-in voices, instant,
  works offline) and Neural voices (Kokoro-82M running locally in your
  browser via Transformers.js; downloads once, then cached).
- **Real studio** - text editor with word/character counts and reading-time
  estimate, sentence segmentation, click-to-speak sentence list, and
  word highlighting while speaking (Chrome/Edge).
- **Voice controls** - search and filter voices by language, preview any
  voice, favorite voices, speed (0.5x-2x), pitch and volume sliders.
- **Playback controls** - play, pause, resume, stop, previous/next sentence,
  restart, progress bar, and `Ctrl+Enter` keyboard shortcut.
- **Background music** - generated calm pad, gentle piano or rain ambience
  (Web Audio, no audio files needed) playing quietly under speech, with
  its own volume control - or import your own MP3/WAV track to loop
  underneath.
- **Import voices** - add extra Kokoro `.bin` voice files and use them in
  Neural mode; they appear in the voice list like built-in voices.
- **Import** - bring in `.txt` / `.md` files by button; text is split
  into sentences automatically.
- **Library** - save texts and generated recordings in your browser
  (IndexedDB): replay, download, rename and delete. Nothing is uploaded.
- **Exports** - downloadable WAV audio (Neural engine), `.srt` subtitles
  generated from sentence timings, and the plain text itself.
- **Voices, Library and Settings pages** - browse every voice, manage your
  library, and control engine, defaults, highlighting and storage
  (including clearing the neural model cache).
- **Cloudflare-ready** - deploy to Cloudflare Workers in one command
  (`npm run cf:deploy`); the COOP/COEP headers in `public/_headers` let
  the neural WASM engine run multi-threaded there.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000 - the studio, immediately
```

Requires Node `>= 20`.

```bash
npm run build      # fully static export into out/
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm test           # Vitest unit tests
npm run cf:deploy  # build + deploy to Cloudflare Workers
```

The production build is a **static site** (`output: "export"`): host
`out/` on Cloudflare Workers (recommended, see below), GitHub Pages, or
any static host. There are no environment variables to configure.

## Deployment

**Cloudflare Workers (recommended):**

```bash
npx wrangler login
npm run cf:deploy
```

**GitHub Pages:** enable Settings -> Pages -> Source: GitHub Actions;
the included workflow builds with `NEXT_PUBLIC_BASE_PATH=/opentts`
automatically. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for details.

## How it works

```
src/app/                  Routes only: / (studio), /voices, /library, /settings
src/components/ui/        shadcn-style primitives (button, input, badge, dialog, switch)
src/components/studio/    Studio: editor, voice picker, playback, sentence list
src/components/voices/    Voices gallery page
src/components/library/   Recordings + saved texts page
src/components/settings/  Settings page
src/lib/tts/              segment.ts · systemEngine.ts · neuralEngine.ts · audio.ts
src/lib/storage.ts        IndexedDB recordings store
src/store/                Zustand store (persisted to localStorage)
src/data/                 Welcome sample text + neural voice list
src/providers/            Theme provider
```

Speech has two engines behind one interface (`src/lib/tts/`):

- **System** - the browser Web Speech API (`speechSynthesis`), queued
  sentence by sentence so long documents stay stable.
- **Neural** - Kokoro-82M via `@huggingface/transformers`, generated
  locally per sentence, played progressively, and merged into a
  downloadable WAV. The model downloads once from Hugging Face and is
  cached by your browser; generation itself is fully offline.

Because the System engine cannot be recorded (browser limitation),
audio download is available with the Neural engine.

## Design and conventions

The UI follows the reference client conventions used across these
open-source projects: Next.js 16 + React 19, Tailwind CSS v4,
shadcn/ui "new-york" style, neutral colour scheme with the indigo
primary, Inter font, `--radius: 0.625rem`, Zustand stores, `@/` import
aliases and strict TypeScript throughout. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Project files

| File | Purpose |
| --- | --- |
| [LICENSE](LICENSE) | MIT license |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Setup, coding standards, PR checklist |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Contributor Covenant |
| [SECURITY.md](SECURITY.md) | Privately reporting vulnerabilities |
| [SUPPORT.md](SUPPORT.md) | How to get help |
| [GOVERNANCE.md](GOVERNANCE.md) | How decisions are made; project non-negotiables |
| [CHANGELOG.md](CHANGELOG.md) | Release history |
| [CONTRIBUTORS.md](CONTRIBUTORS.md) | Contributor list |
| [CITATION.cff](CITATION.cff) | How to cite OpenTTS |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | Dependency and model licenses |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Engines, storage and privacy model |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Cloudflare Workers and other hosting |
| [Dockerfile](Dockerfile) | Containerised deployment |
| [.github/](.github) | Issue/PR templates, CI and deploy workflows, Dependabot |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). All four checks must pass:
`lint`, `typecheck`, `test`, `build`.

## License

MIT - see [LICENSE](LICENSE). Free for personal and commercial use,
including self-hosting your own instance.
