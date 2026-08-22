export type Profile = {
  id: string;
  name: string;
  mark: string;
};

export type Message = {
  id: string;
  from: string;
  text: string;
  at: number;
};

export type CoupleState = {
  profile: Profile | null;
  partner: Profile | null;
  pairCode: string | null;
  messages: Message[];
  notes: Message[];
  checkins: Record<string, string[]>;
  answers: Record<string, { from: string; text: string }[]>;
};

const STORAGE_KEY = "saheilaidum.v1";

const PROMPTS = [
  "What made you smile today?",
  "One thing you are grateful for right now.",
  "A small win from this week.",
  "What do you need more of lately?",
  "A memory you still return to.",
  "Something you want us to try together.",
  "What felt heavy today, in one sentence?",
  "A compliment you have not said yet.",
];

export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function promptForDay(day: string) {
  let h = 0;
  for (let i = 0; i < day.length; i++) h = (h * 31 + day.charCodeAt(i)) >>> 0;
  return PROMPTS[h % PROMPTS.length];
}

export function newId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(36).slice(2, 10);
}

export function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function markFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function emptyState(): CoupleState {
  return {
    profile: null,
    partner: null,
    pairCode: null,
    messages: [],
    notes: [],
    checkins: {},
    answers: {},
  };
}

export function loadState(): CoupleState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as CoupleState;
    return { ...emptyState(), ...parsed };
  } catch {
    return emptyState();
  }
}

export function saveState(state: CoupleState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota */
  }
}

export function streakLength(
  checkins: Record<string, string[]>,
  selfId: string,
  partnerId?: string | null,
) {
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = todayKey(cursor);
    const list = checkins[key] ?? [];
    const mine = list.includes(selfId);
    const theirs = partnerId ? list.includes(partnerId) : true;
    if (mine && theirs) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}
