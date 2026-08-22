import { create } from "zustand";
import { persist } from "zustand/middleware";
import { makePairCode, newId } from "./prompts";

export type Profile = {
  id: string;
  name: string;
  mark: string;
};

export type ChatMsg = {
  id: string;
  from: string;
  text: string;
  at: number;
};

type CoupleState = {
  profile: Profile | null;
  pairCode: string | null;
  partner: Profile | null;
  messages: ChatMsg[];
  notes: ChatMsg[];
  checkins: Record<string, string[]>;
  answers: Record<string, { from: string; text: string }[]>;
  setProfile: (name: string) => void;
  startPair: () => string;
  joinPair: (code: string) => void;
  setPartner: (p: Profile) => void;
  addMessage: (m: ChatMsg) => void;
  addNote: (m: ChatMsg) => void;
  addCheckin: (day: string, from: string) => void;
  addAnswer: (day: string, from: string, text: string) => void;
  leavePair: () => void;
  resetAll: () => void;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const useCouple = create<CoupleState>()(
  persist(
    (set, get) => ({
      profile: null,
      pairCode: null,
      partner: null,
      messages: [],
      notes: [],
      checkins: {},
      answers: {},
      setProfile: (name) => {
        const existing = get().profile;
        const id = existing?.id ?? `u-${newId()}`;
        set({ profile: { id, name: name.trim().slice(0, 32), mark: initials(name) } });
      },
      startPair: () => {
        const code = makePairCode();
        set({
          pairCode: code,
          partner: null,
          messages: [],
          notes: [],
          checkins: {},
          answers: {},
        });
        return code;
      },
      joinPair: (code) => {
        set({
          pairCode: code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8),
          partner: null,
          messages: [],
          notes: [],
          checkins: {},
          answers: {},
        });
      },
      setPartner: (p) => {
        const me = get().profile;
        if (me && p.id === me.id) return;
        set({ partner: p });
      },
      addMessage: (m) =>
        set((s) => {
          if (s.messages.some((x) => x.id === m.id)) return s;
          const next = [...s.messages, m].sort((a, b) => a.at - b.at).slice(-200);
          return { messages: next };
        }),
      addNote: (m) =>
        set((s) => {
          if (s.notes.some((x) => x.id === m.id)) return s;
          return { notes: [m, ...s.notes].slice(0, 80) };
        }),
      addCheckin: (day, from) =>
        set((s) => {
          const list = s.checkins[day] ?? [];
          if (list.includes(from)) return s;
          return { checkins: { ...s.checkins, [day]: [...list, from] } };
        }),
      addAnswer: (day, from, text) =>
        set((s) => {
          const list = s.answers[day] ?? [];
          if (list.some((a) => a.from === from)) {
            return {
              answers: {
                ...s.answers,
                [day]: list.map((a) => (a.from === from ? { from, text } : a)),
              },
            };
          }
          return { answers: { ...s.answers, [day]: [...list, { from, text }] } };
        }),
      leavePair: () =>
        set({
          pairCode: null,
          partner: null,
          messages: [],
          notes: [],
          checkins: {},
          answers: {},
        }),
      resetAll: () =>
        set({
          profile: null,
          pairCode: null,
          partner: null,
          messages: [],
          notes: [],
          checkins: {},
          answers: {},
        }),
    }),
    { name: "saheilaidum-v1" },
  ),
);

export function streakLength(checkins: Record<string, string[]>, me: string, partner?: string): number {
  if (!partner) return 0;
  let n = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const list = checkins[key] ?? [];
    if (list.includes(me) && list.includes(partner)) n += 1;
    else if (i === 0) {
      /* today incomplete does not break yesterday */
    } else break;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
