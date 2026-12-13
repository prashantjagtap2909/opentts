import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_TEXT } from "@/data/default-text";
import { DEFAULT_NEURAL_VOICE } from "@/data/neural-voices";
import { generateId } from "@/lib/utils";
import type { CustomVoiceMeta, LibraryText, SpeechSettings } from "@/types";

export const DEFAULT_SETTINGS: SpeechSettings = {
  theme: "dark",
  engine: "system",
  systemVoiceId: "",
  neuralVoiceId: DEFAULT_NEURAL_VOICE,
  rate: 1,
  pitch: 1,
  volume: 1,
  highlight: true,
  bgMusic: "off",
  bgMusicVolume: 0.15,
  customMusicName: "",
};

interface TtsState {
  settings: SpeechSettings;
  currentText: string;
  favorites: string[];
  libraryTexts: LibraryText[];
  customVoices: CustomVoiceMeta[];
  hydrated: boolean;
}

interface TtsActions {
  setHydrated: () => void;
  updateSettings: (patch: Partial<SpeechSettings>) => void;
  setCurrentText: (text: string) => void;
  toggleFavorite: (voiceKey: string) => void;
  addCustomVoice: (meta: CustomVoiceMeta) => void;
  removeCustomVoice: (id: string) => void;
  saveTextToLibrary: (title: string, text: string, words: number) => string;
  renameLibraryText: (id: string, title: string) => void;
  deleteLibraryText: (id: string) => void;
  resetAll: () => void;
}

export type TtsStore = TtsState & TtsActions;

export const useTtsStore = create<TtsStore>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      currentText: DEFAULT_TEXT,
      favorites: [],
      libraryTexts: [],
      customVoices: [],
      hydrated: false,

      setHydrated: () => set({ hydrated: true }),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setCurrentText: (text) => set({ currentText: text }),

      toggleFavorite: (voiceKey) =>
        set((s) => ({
          favorites: s.favorites.includes(voiceKey) ? s.favorites.filter((f) => f !== voiceKey) : [voiceKey, ...s.favorites],
        })),

      addCustomVoice: (meta) =>
        set((s) => ({ customVoices: [...s.customVoices.filter((v) => v.id !== meta.id), meta] })),

      removeCustomVoice: (id) =>
        set((s) => ({
          customVoices: s.customVoices.filter((v) => v.id !== id),
          settings: s.settings.neuralVoiceId === `custom:${id}` ? { ...s.settings, neuralVoiceId: DEFAULT_NEURAL_VOICE } : s.settings,
        })),

      saveTextToLibrary: (title, text, words) => {
        const id = generateId();
        const now = Date.now();
        const item: LibraryText = { id, title: title.trim() || "Untitled text", text, createdAt: now, updatedAt: now, words };
        set((s) => ({ libraryTexts: [item, ...s.libraryTexts] }));
        return id;
      },

      renameLibraryText: (id, title) =>
        set((s) => ({ libraryTexts: s.libraryTexts.map((t) => (t.id === id ? { ...t, title, updatedAt: Date.now() } : t)) })),

      deleteLibraryText: (id) => set((s) => ({ libraryTexts: s.libraryTexts.filter((t) => t.id !== id) })),

      resetAll: () => set({ settings: DEFAULT_SETTINGS, currentText: DEFAULT_TEXT, favorites: [], libraryTexts: [], customVoices: [] }),
    }),
    {
      name: "opentts-store-v1",
      version: 1,
      partialize: (s) => ({ settings: s.settings, currentText: s.currentText, favorites: s.favorites, libraryTexts: s.libraryTexts, customVoices: s.customVoices }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        if (!state.currentText) state.currentText = DEFAULT_TEXT;
        state.settings = { ...DEFAULT_SETTINGS, ...(state.settings ?? {}) };
        state.hydrated = true;
      },
    }
  )
);
