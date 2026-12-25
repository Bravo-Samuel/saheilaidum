import type { RoomAccess } from "../multiplayer/room-code";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_QUESTION_PREFERENCES, newId, type QuestionPreferences } from "./prompts";

export type Profile = {
  id: string;
  name: string;
  mark: string;
  questionPreferences?: QuestionPreferences;
};

export type ChatMsg = {
  id: string;
  from: string;
  text: string;
  at: number;
  delivery?: "pending" | "delivered"; // local outgoing chat only
};

export type LoveNote = ChatMsg;

export type Surprise = ChatMsg & {
  category: "compliment" | "tiny-date" | "playful" | "comfort";
};

export type OpenWhenTrigger =
  | "miss-you"
  | "need-comfort"
  | "birthday"
  | "before-we-meet"
  | "custom";

export type OpenWhenLetter = {
  id: string;
  from: string;
  title: string;
  body: string;
  trigger: OpenWhenTrigger;
  createdAt: number;
  openedBy: string[];
};

export type MemoryEntry = {
  id: string;
  from: string;
  title: string;
  story: string;
  day: string;
  at: number;
  photoDataUrl?: string;
};

export type CountdownEvent = {
  id: string;
  from: string;
  title: string;
  date: string;
  at: number;
};

export type BucketListItem = {
  id: string;
  from: string;
  text: string;
  at: number;
  doneBy: string[];
};

type CoupleState = {
  profile: Profile | null;
  pairCode: string | null;
  roomAccess: RoomAccess | null;
  partner: Profile | null;
  messages: ChatMsg[];
  notes: ChatMsg[];
  checkins: Record<string, string[]>;
  answers: Record<string, { from: string; text: string; question?: string }[]>;
  loveNotes: LoveNote[];
  surprises: Surprise[];
  letters: OpenWhenLetter[];
  memories: MemoryEntry[];
  countdowns: CountdownEvent[];
  bucketList: BucketListItem[];
  challengeCompletions: Record<string, string[]>;
  setProfile: (name: string) => void;
  setQuestionPreferences: (preferences: Partial<QuestionPreferences>) => void;
  enterRoom: (access: RoomAccess) => void;
  setPartner: (p: Profile) => void;
  addMessage: (m: ChatMsg) => void;
  acknowledgeChat: (id: string) => void;
  addNote: (m: ChatMsg) => void;
  addCheckin: (day: string, from: string) => void;
  addAnswer: (day: string, from: string, text: string, question?: string) => void;
  addLoveNote: (m: LoveNote) => void;
  addSurprise: (m: Surprise) => void;
  addLetter: (m: OpenWhenLetter) => void;
  openLetter: (id: string, by: string) => void;
  addMemory: (m: MemoryEntry) => void;
  addCountdown: (m: CountdownEvent) => void;
  addBucketItem: (m: BucketListItem) => void;
  toggleBucketItem: (id: string, by: string) => void;
  completeChallenge: (day: string, by: string) => void;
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
      roomAccess: null,
      partner: null,
      messages: [],
      notes: [],
      checkins: {},
      answers: {},
      loveNotes: [],
      surprises: [],
      letters: [],
      memories: [],
      countdowns: [],
      bucketList: [],
      challengeCompletions: {},
      setProfile: (name) => {
        const existing = get().profile;
        const id = existing?.id ?? `u-${newId()}`;
        set({ profile: { id, name: name.trim().slice(0, 32), mark: initials(name), questionPreferences: existing?.questionPreferences ?? { ...DEFAULT_QUESTION_PREFERENCES } } });
      },
      setQuestionPreferences: (preferences) =>
        set((s) => s.profile ? {
          profile: {
            ...s.profile,
            questionPreferences: {
              ...DEFAULT_QUESTION_PREFERENCES,
              ...s.profile.questionPreferences,
              ...preferences,
            },
          },
        } : s),
      enterRoom: (access) => {
        set({
          pairCode: access.code,
          roomAccess: access,
          partner: null,
          messages: [],
          notes: [],
          checkins: {},
          answers: {},
          loveNotes: [],
          surprises: [],
          letters: [],
          memories: [],
          countdowns: [],
          bucketList: [],
          challengeCompletions: {},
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
          const all = [...s.messages, m].sort((a, b) => a.at - b.at);
          const pending=all.filter(x=>x.delivery==="pending");
          const recent=all.filter(x=>x.delivery!=="pending").slice(-Math.max(1,200-pending.length));
          return { messages: [...pending,...recent].sort((a,b)=>a.at-b.at) };
        }),
      acknowledgeChat: (id) => set(s=>({messages:s.messages.map(m=>m.id===id && m.from===s.profile?.id && m.delivery==="pending"?{...m,delivery:"delivered"}:m)})),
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
      addAnswer: (day, from, text, question) =>
        set((s) => {
          const list = s.answers[day] ?? [];
          const answer = { from, text, ...(question ? { question } : {}) };
          if (list.some((a) => a.from === from)) {
            return {
              answers: {
                ...s.answers,
                [day]: list.map((a) => (a.from === from ? { ...a, ...answer } : a)),
              },
            };
          }
          return { answers: { ...s.answers, [day]: [...list, answer] } };
        }),
      addLoveNote: (m) =>
        set((s) => s.loveNotes.some((x) => x.id === m.id)
          ? s
          : { loveNotes: [m, ...s.loveNotes].slice(0, 60) }),
      addSurprise: (m) =>
        set((s) => s.surprises.some((x) => x.id === m.id)
          ? s
          : { surprises: [m, ...s.surprises].slice(0, 40) }),
      addLetter: (m) =>
        set((s) => s.letters.some((x) => x.id === m.id)
          ? s
          : { letters: [m, ...s.letters].slice(0, 60) }),
      openLetter: (id, by) =>
        set((s) => ({
          letters: s.letters.map((letter) =>
            letter.id === id && !letter.openedBy.includes(by)
              ? { ...letter, openedBy: [...letter.openedBy, by] }
              : letter,
          ),
        })),
      addMemory: (m) =>
        set((s) => s.memories.some((x) => x.id === m.id)
          ? s
          : { memories: [m, ...s.memories].slice(0, 30) }),
      addCountdown: (m) =>
        set((s) => s.countdowns.some((x) => x.id === m.id)
          ? s
          : { countdowns: [m, ...s.countdowns].slice(0, 20) }),
      addBucketItem: (m) =>
        set((s) => s.bucketList.some((x) => x.id === m.id)
          ? s
          : { bucketList: [m, ...s.bucketList].slice(0, 100) }),
      toggleBucketItem: (id, by) =>
        set((s) => ({
          bucketList: s.bucketList.map((item) =>
            item.id !== id ? item : {
              ...item,
              doneBy: item.doneBy.includes(by)
                ? item.doneBy.filter((person) => person !== by)
                : [...item.doneBy, by],
            },
          ),
        })),
      completeChallenge: (day, by) =>
        set((s) => {
          const completed = s.challengeCompletions[day] ?? [];
          if (completed.includes(by)) return s;
          return {
            challengeCompletions: {
              ...s.challengeCompletions,
              [day]: [...completed, by],
            },
          };
        }),
      leavePair: () =>
        set({
          pairCode: null,
          roomAccess: null,
          partner: null,
          messages: [],
          notes: [],
          checkins: {},
          answers: {},
          loveNotes: [],
          surprises: [],
          letters: [],
          memories: [],
          countdowns: [],
          bucketList: [],
          challengeCompletions: {},
        }),
      resetAll: () =>
        set({
          profile: null,
          pairCode: null,
          roomAccess: null,
          partner: null,
          messages: [],
          notes: [],
          checkins: {},
          answers: {},
          loveNotes: [],
          surprises: [],
          letters: [],
          memories: [],
          countdowns: [],
          bucketList: [],
          challengeCompletions: {},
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
