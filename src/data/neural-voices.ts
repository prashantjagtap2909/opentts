import type { VoiceOption } from "@/types";

/** Curated subset of Kokoro-82M voices (model: onnx-community/Kokoro-82M-v1.0-ONNX). */
export const NEURAL_VOICES: VoiceOption[] = [
  { id: "af_heart", name: "Heart", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - warm, natural (recommended)" },
  { id: "af_bella", name: "Bella", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - soft and clear" },
  { id: "af_nicole", name: "Nicole", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - calm narrator" },
  { id: "af_sarah", name: "Sarah", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - bright" },
  { id: "af_sky", name: "Sky", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - youthful" },
  { id: "af_alloy", name: "Alloy", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - neutral" },
  { id: "af_aoede", name: "Aoede", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - expressive" },
  { id: "af_kore", name: "Kore", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - steady" },
  { id: "af_jessica", name: "Jessica", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - friendly" },
  { id: "af_river", name: "River", lang: "en-US", engine: "neural", genderHint: "Female", description: "American female - smooth" },
  { id: "am_adam", name: "Adam", lang: "en-US", engine: "neural", genderHint: "Male", description: "American male - deep narrator" },
  { id: "am_echo", name: "Echo", lang: "en-US", engine: "neural", genderHint: "Male", description: "American male - clear" },
  { id: "am_eric", name: "Eric", lang: "en-US", engine: "neural", genderHint: "Male", description: "American male - warm" },
  { id: "am_liam", name: "Liam", lang: "en-US", engine: "neural", genderHint: "Male", description: "American male - natural" },
  { id: "am_michael", name: "Michael", lang: "en-US", engine: "neural", genderHint: "Male", description: "American male - professional" },
  { id: "am_onyx", name: "Onyx", lang: "en-US", engine: "neural", genderHint: "Male", description: "American male - rich" },
  { id: "am_puck", name: "Puck", lang: "en-US", engine: "neural", genderHint: "Male", description: "American male - energetic" },
  { id: "bf_emma", name: "Emma", lang: "en-GB", engine: "neural", genderHint: "Female", description: "British female - gentle" },
  { id: "bf_isabella", name: "Isabella", lang: "en-GB", engine: "neural", genderHint: "Female", description: "British female - elegant" },
  { id: "bf_lily", name: "Lily", lang: "en-GB", engine: "neural", genderHint: "Female", description: "British female - cheerful" },
  { id: "bm_daniel", name: "Daniel", lang: "en-GB", engine: "neural", genderHint: "Male", description: "British male - documentary" },
  { id: "bm_george", name: "George", lang: "en-GB", engine: "neural", genderHint: "Male", description: "British male - classic" },
  { id: "bm_lewis", name: "Lewis", lang: "en-GB", engine: "neural", genderHint: "Male", description: "British male - crisp" },
];

export const DEFAULT_NEURAL_VOICE = "af_heart";
