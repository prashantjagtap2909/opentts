/**
 * Neural text-to-speech engine (Kokoro-82M via kokoro-js / Transformers.js).
 * The model downloads from the Hugging Face hub on first use and is cached
 * by the browser; generation itself is fully local afterwards.
 * Official usage: https://huggingface.co/onnx-community/Kokoro-82M-ONNX
 *
 * Custom imported voices: a Kokoro voice `.bin` file (style vectors) can be
 * used by phonemizing with `phonemizer`, tokenizing with the model
 * tokenizer, slicing the style row for the token length, and calling the
 * underlying style model directly (mirrors kokoro-js internals).
 */

export type NeuralProgress = { status: string; file?: string; progress?: number; loaded?: number; total?: number };

export interface GeneratedAudio {
  samples: Float32Array;
  sampleRate: number;
}

interface KokoroModelInstance {
  generate(text: string, options: { voice: string; speed: number }): Promise<{ audio: Float32Array; sampling_rate: number }>;
  tokenizer: (text: string, options: { truncation: boolean }) => { input_ids: { dims: number[] } };
  model: (inputs: Record<string, unknown>) => Promise<{ waveform: { data: Float32Array } }>;
}

interface KokoroModule {
  KokoroTTS: {
    from_pretrained(modelId: string, options: Record<string, unknown>): Promise<KokoroModelInstance>;
  };
}

const MODEL_ID = "onnx-community/Kokoro-82M-ONNX";
const SAMPLE_RATE = 24000;

let modelPromise: Promise<KokoroModelInstance> | null = null;

async function loadModel(onProgress?: (p: NeuralProgress) => void): Promise<KokoroModelInstance> {
  if (!modelPromise) {
    modelPromise = (async () => {
      const mod = (await import("kokoro-js")) as unknown as KokoroModule;
      const progress_callback = (p: NeuralProgress) => onProgress?.(p);
      try {
        return await mod.KokoroTTS.from_pretrained(MODEL_ID, { dtype: "q8", progress_callback });
      } catch {
        return await mod.KokoroTTS.from_pretrained(MODEL_ID, { dtype: "fp32", progress_callback });
      }
    })().catch((err) => {
      modelPromise = null;
      throw err;
    });
  }
  return modelPromise;
}

/** Slice the 256-dim style row for a token count out of a Kokoro voice file. */
export function sliceVoiceStyle(samples: Float32Array, tokenCount: number): Float32Array {
  const index = 256 * Math.min(Math.max(tokenCount - 2, 0), 509);
  if (index + 256 > samples.length) {
    throw new Error("This voice file is too small or is not a Kokoro .bin voice file. Use a voice file from the Kokoro model repo (voices folder).");
  }
  return samples.slice(index, index + 256);
}

async function generateWithCustomBin(
  model: KokoroModelInstance,
  text: string,
  speed: number,
  customBin: ArrayBuffer
): Promise<GeneratedAudio> {
  const phonemizerMod = (await import("phonemizer")) as unknown as {
    phonemize: (text: string, language?: string) => Promise<string[]>;
  };
  const phonemes = (await phonemizerMod.phonemize(text, "en-us")).join(" ");
  const { input_ids } = model.tokenizer(phonemes, { truncation: true });
  const tokenCount = input_ids.dims[input_ids.dims.length - 1] ?? 0;
  const style = sliceVoiceStyle(new Float32Array(customBin), tokenCount);
  const tf = (await import("@huggingface/transformers")) as unknown as {
    Tensor: new (dtype: string, data: Float32Array, dims: number[]) => unknown;
  };
  const clampedSpeed = Math.max(0.5, Math.min(2, speed));
  const out = await model.model({
    input_ids,
    style: new tf.Tensor("float32", style, [1, 256]),
    speed: new tf.Tensor("float32", new Float32Array([clampedSpeed]), [1]),
  });
  return { samples: out.waveform.data, sampleRate: SAMPLE_RATE };
}

export async function generateNeuralSpeech(
  text: string,
  voiceId: string,
  speed: number,
  onProgress?: (p: NeuralProgress) => void,
  customBin?: ArrayBuffer
): Promise<GeneratedAudio> {
  const model = await loadModel(onProgress);
  if (customBin) return generateWithCustomBin(model, text, speed, customBin);
  const audio = await model.generate(text, {
    voice: voiceId,
    speed: Math.max(0.5, Math.min(2, speed)),
  });
  return { samples: audio.audio, sampleRate: audio.sampling_rate || SAMPLE_RATE };
}

export function neuralModelLabel(): string {
  return "Kokoro-82M (neural, downloads once)";
}
