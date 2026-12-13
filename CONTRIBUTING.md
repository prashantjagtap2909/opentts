# Contributing to OpenTTS

Thank you for helping build a free text-to-speech studio for everyone.
This project is frontend-only (Next.js, React, TypeScript) - there is
no backend to run.

## Setup

```bash
git clone https://github.com/prashantjagtap2909/opentts.git
cd open-tts
npm install
npm run dev        # http://localhost:3000  (opens the studio directly)
```

Node `>= 20` is required. The Neural engine downloads its model
(Kokoro-82M) from Hugging Face on first use and caches it in the
browser - generation itself is fully offline afterwards.

## Before you open a PR

```bash
npm run lint       # ESLint (Next.js config)
npm run typecheck  # tsc --noEmit
npm test           # Vitest unit tests (segmentation, audio, cleaning)
npm run build      # production build (fully static export to out/)
```

All four must pass. Add or update tests for anything in `src/lib/tts/`
(segmentation, WAV/SRT export, title detection) - those are pure
functions and easy to test.

## Code standards

- **TypeScript + TSX everywhere.** No `.js`/`.jsx` source files. Strict mode is on.
- **File layout:** `src/app` (routes only), `src/components/ui`
  (shadcn-style primitives), `src/components/<feature>` (feature
  components), `src/lib` (pure helpers), `src/lib/tts` (speech engines
  and text processing), `src/store` (Zustand), `src/types`, `src/data`,
  `src/providers`.
- **Imports:** always `@/...` aliases.
- **Styling:** Tailwind v4 utilities + the design tokens in
  `src/app/globals.css` (neutral base, indigo primary,
  `--radius: 0.625rem`). No hard-coded colours outside those tokens.
- **State:** Zustand with `persist` for settings/texts; recordings
  (audio blobs) go to IndexedDB via `src/lib/storage.ts`. Everything
  stays in the browser - **never add a server, API route, analytics,
  or upload of user text** - privacy is a core feature.
- **Speech engines:** keep both engines behind the existing interfaces
  in `src/lib/tts/` (system via Web Speech API, neural via a lazy
  dynamic import so the studio works even if the model cannot load).
- **Icons:** `lucide-react` only.
- **Components:** client components start with `"use client"`; route
  files in `src/app/...` stay thin wrappers.
- Use plain hyphens (`-`) in user-visible text.

## Commits and PRs

- Small, focused commits; imperative summary.
- Describe what changed and how you verified it (tests, browser used
  for voice testing - voice lists differ per browser/OS).
- Update `CHANGELOG.md` under *Unreleased* for user-visible changes.

## Reporting bugs

Use the bug-report template. Include: browser/OS, engine (System or
Neural), voice name, the exact text that failed, expected vs actual
behaviour, and any console errors.
