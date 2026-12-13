import { describe, expect, it } from "vitest";
import { sliceVoiceStyle } from "./neuralEngine";

describe("sliceVoiceStyle", () => {
  const voice = new Float32Array(512 * 256).map((_, i) => i % 97);

  it("slices the style row for the token count", () => {
    const style = sliceVoiceStyle(voice, 12);
    expect(style.length).toBe(256);
    // tokenCount 12 -> index 256 * (12 - 2) = 2560
    expect(style[0]).toBe(voice[2560]);
    expect(style[255]).toBe(voice[2560 + 255]);
  });

  it("clamps short token counts to the first row", () => {
    const style = sliceVoiceStyle(voice, 1);
    expect(style[0]).toBe(voice[0]);
  });

  it("rejects files that are too small", () => {
    expect(() => sliceVoiceStyle(new Float32Array(10), 100)).toThrow(/too small/);
  });
});
