import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).substring(2, 11);
}

export function formatDate(date: Date | string | number): string {
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" }).format(new Date(date));
}

export function formatDuration(totalSec: number): string {
  if (!isFinite(totalSec) || totalSec < 0) return "0:00";
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function downloadBlob(content: Blob | string, filename: string, type = "text/plain;charset=utf-8") {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function countWords(text: string): number {
  const words = text.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu);
  return words ? words.length : 0;
}

export function estimateReadingSec(words: number, rate = 1): number {
  // Average speaking rate is roughly 130-160 words/minute.
  return words <= 0 ? 0 : (words / 150) * 60 / Math.max(0.25, rate);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function slugify(title: string): string {
  const slug = title.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");
  return slug || "opentts-recording";
}
