# Third-party notices

OpenTTS is MIT-licensed (see LICENSE). It is built on the following
open-source libraries and model, each under its own license. This file
is a summary for convenience; the authoritative license text ships with
each package in `node_modules/<package>/LICENSE`.

## Runtime dependencies

| Package | Purpose | License |
| --- | --- | --- |
| next | React framework / static export | MIT |
| react, react-dom | UI runtime | MIT |
| tailwindcss, @tailwindcss/postcss, tw-animate-css | Styling | MIT |
| zustand | State management | MIT |
| lucide-react | Icons | ISC |
| class-variance-authority | Variant styling helpers | Apache-2.0 |
| clsx, tailwind-merge | Class-name utilities | MIT |
| kokoro-js | Neural TTS interface (Kokoro) | Apache-2.0 |
| @huggingface/transformers | Neural TTS runtime (ONNX/WASM), via kokoro-js | Apache-2.0 |

## Model

| Model | Purpose | License |
| --- | --- | --- |
| onnx-community/Kokoro-82M-ONNX (Kokoro-82M) | Neural voices, downloaded at runtime from Hugging Face and cached in the browser | Apache-2.0 |

## Browser APIs

System voices use the Web Speech API (`speechSynthesis`) built into
the user's browser; available voices are provided by the operating
system/browser and are not redistributed by this project.

## Development dependencies

| Package | Purpose | License |
| --- | --- | --- |
| typescript | Type checking | Apache-2.0 |
| eslint, eslint-config-next | Linting | MIT |
| vitest | Unit tests | MIT |
| wrangler | Cloudflare Workers deployment CLI | MIT |
| @types/* | Type declarations | MIT |
