/**
 * Split text into speakable sentences.
 * Uses Intl.Segmenter when available (handles abbreviations/decimals well),
 * falls back to a regex splitter. Very long sentences are further split at
 * clause boundaries so browser speech engines stay stable.
 */

const ABBREVIATIONS = new Set(["mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "vs", "etc", "e.g", "i.e", "u.s", "u.k", "fig", "no", "approx", "dept", "est"]);

export function splitLongSentence(sentence: string, maxChars = 220): string[] {
  const clean = sentence.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean ? [clean] : [];
  const parts: string[] = [];
  let rest = clean;
  while (rest.length > maxChars) {
    const window = rest.slice(0, maxChars);
    const clauseIdx = Math.max(window.lastIndexOf(", "), window.lastIndexOf("; "), window.lastIndexOf(" - "), window.lastIndexOf(": "));
    const spaceIdx = window.lastIndexOf(" ");
    const cut = clauseIdx > maxChars * 0.4 ? clauseIdx + 1 : spaceIdx;
    if (cut <= 0) break;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts.filter(Boolean);
}

function regexSentences(paragraph: string): string[] {
  const matches = paragraph.match(/[^.!?\n]+(?:[.!?]+["')\]]*)?\s*/g) ?? [];
  const out: string[] = [];
  for (const m of matches) {
    const text = m.trim();
    if (!text) continue;
    const prev = out[out.length - 1];
    // Re-join things like "Mr." + " Smith went..." and decimals split apart.
    const prevWord = prev ? prev.replace(/[.!?]+$/, "").split(/\s+/).pop()?.toLowerCase().replace(/\./g, "") : "";
    if (prev && prevWord && ABBREVIATIONS.has(prevWord)) {
      out[out.length - 1] = `${prev} ${text}`;
    } else {
      out.push(text);
    }
  }
  return out;
}

export function segmentText(text: string): string[] {
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
  const sentences: string[] = [];
  const segmenter: Intl.Segmenter | null =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? new Intl.Segmenter(undefined, { granularity: "sentence" })
      : null;

  for (const para of paragraphs) {
    const raw = segmenter
      ? [...segmenter.segment(para)].map((s) => s.segment.trim()).filter(Boolean)
      : regexSentences(para);
    for (const s of raw) sentences.push(...splitLongSentence(s));
  }
  return sentences;
}

export function detectTitle(text: string): string {
  const fm = /^---\s*\n([\s\S]*?)\n---/.exec(text);
  if (fm) {
    const title = /^title:\s*(.+)$/m.exec(fm[1])?.[1]?.trim().replace(/^["']|["']$/g, "");
    if (title) return title;
  }
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const clean = line.replace(/^#{1,6}\s+/, "").replace(/[*_`>|]/g, "").trim();
    if (clean.length >= 3) return clean.slice(0, 80);
  }
  return "Untitled speech";
}
