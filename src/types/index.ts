export type EngineId = "system" | "neural";
export type ThemeMode = "light" | "dark" | "system";
export type BgMusicKind = "off" | "pad" | "piano" | "rain" | "custom";

export interface CustomVoiceMeta {
  id: string;
  name: string;
}

export interface VoiceOption {
  /** Stable id: system voices use the browser voiceURI, neural voices use the model voice id. */
  id: string;
  name: string;
  lang: string;
  engine: EngineId;
  localService?: boolean;
  isDefault?: boolean;
  genderHint?: string;
  description?: string;
}

export interface SpeechSettings {
  theme: ThemeMode;
  engine: EngineId;
  systemVoiceId: string;
  neuralVoiceId: string;
  rate: number;
  pitch: number;
  volume: number;
  highlight: boolean;
  bgMusic: BgMusicKind;
  bgMusicVolume: number;
  /** File name of the imported custom background track (audio stored in IndexedDB). */
  customMusicName: string;
}

export interface LibraryText {
  id: string;
  title: string;
  text: string;
  createdAt: number;
  updatedAt: number;
  words: number;
}

export interface RecordingMeta {
  id: string;
  title: string;
  createdAt: number;
  durationSec: number;
  sentenceCount: number;
  engine: EngineId;
  blob: Blob;
}

export interface SentenceSegment {
  index: number;
  text: string;
}

export interface SubtitleCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}
