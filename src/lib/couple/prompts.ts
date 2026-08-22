export const DAILY_PROMPTS = [
  "What made today feel a little lighter?",
  "One thing I noticed about you this week.",
  "A small kindness I want to remember.",
  "Where should we go when we next have a free afternoon?",
  "A song that belongs to us right now.",
  "Something I am proud of you for.",
  "What do you need more of this week?",
  "A memory I would like to replay.",
  "The meal we should cook together next.",
  "A quiet plan for tonight, if we had one.",
  "What I hope tomorrow holds for you.",
  "A worry I can set down because you are here.",
  "The first thing I want to tell you today.",
  "A place that still feels like ours.",
  "One sentence I wish I had said sooner.",
];

export function promptForDay(day: string): string {
  let n = 0;
  for (let i = 0; i < day.length; i++) n = (n * 33 + day.charCodeAt(i)) >>> 0;
  return DAILY_PROMPTS[n % DAILY_PROMPTS.length];
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function makePairCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export function roomIdFromCode(code: string): string {
  return `s${code.replace(/[^A-Za-z0-9]/g, "").slice(0, 8)}`;
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
