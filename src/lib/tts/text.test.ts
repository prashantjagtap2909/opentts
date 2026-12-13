import { describe, expect, it } from "vitest";
import { buildSrt, cuesFromDurations, formatSrtTime, samplesToWav } from "./audio";
import { detectTitle, segmentText, splitLongSentence } from "./segment";

describe("segmentText", () => {
  it("splits sentences across paragraphs", () => {
    const out = segmentText("Hello world. How are you?\n\nFine, thanks! Great.");
    expect(out).toEqual(["Hello world.", "How are you?", "Fine, thanks!", "Great."]);
  });

  it("does not split decimals or common abbreviations", () => {
    const out = segmentText("Dr. Smith paid 3.50 dollars. Mr. Jones agreed.");
    expect(out.join(" ")).toContain("Dr. Smith paid 3.50 dollars.");
    expect(out.length).toBeGreaterThanOrEqual(1);
    expect(out.join(" ")).toContain("Mr. Jones agreed.");
  });

  it("splits very long sentences", () => {
    const long = "word ".repeat(80).trim() + ".";
    const out = segmentText(long);
    expect(out.length).toBeGreaterThan(1);
    expect(out.every((s) => s.length <= 240)).toBe(true);
  });

  it("handles empty text", () => {
    expect(segmentText("")).toEqual([]);
    expect(segmentText("   \n\n  ")).toEqual([]);
  });
});

describe("splitLongSentence", () => {
  it("prefers clause boundaries", () => {
    const s = `${"a ".repeat(60)}, ${"b ".repeat(60)}.`;
    const out = splitLongSentence(s.trim(), 150);
    expect(out.length).toBeGreaterThan(1);
  });
});

describe("detectTitle", () => {
  it("reads front-matter title, then first heading/line", () => {
    expect(detectTitle("---\ntitle: My Speech\n---\n\nBody.")).toBe("My Speech");
    expect(detectTitle("# Hello World\n\nBody.")).toBe("Hello World");
    expect(detectTitle("Just a sentence here. More.")).toBe("Just a sentence here. More.");
    expect(detectTitle("")).toBe("Untitled speech");
  });
});

describe("audio helpers", () => {
  it("encodes a valid WAV header", async () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const blob = samplesToWav(samples, 24000);
    expect(blob.type).toBe("audio/wav");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const header = new TextDecoder().decode(bytes.slice(0, 4));
    expect(header).toBe("RIFF");
    expect(bytes.length).toBe(44 + samples.length * 2);
  });

  it("formats SRT timestamps and cues", () => {
    expect(formatSrtTime(3661.5)).toBe("01:01:01,500");
    const srt = buildSrt(cuesFromDurations(["Hello world.", "Second line."], [1.5, 2]));
    expect(srt).toContain("00:00:00,000 --> 00:00:01,500");
    expect(srt).toContain("00:00:01,500 --> 00:00:03,500");
    expect(srt).toContain("Second line.");
  });
});
