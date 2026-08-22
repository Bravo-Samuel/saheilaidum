import { FormEvent, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Flame,
  MessageCircle,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoomSession, type Wire } from "@/components/couple/room-session";

import { newId, promptForDay, todayKey } from "@/lib/couple/prompts";
import { streakLength, useCouple, type Profile } from "@/lib/couple/store";
import { cn } from "@/lib/utils";

type Tab = "home" | "chat" | "notes";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function CoupleApp() {
  const [hydrated, setHydrated] = useState(false);
  const profile = useCouple((s) => s.profile);
  const pairCode = useCouple((s) => s.pairCode);

  useEffect(() => setHydrated(true), []);

  if (!hydrated) {
    return (
      <Shell>
        <div className="flex flex-1 flex-col justify-end gap-3 pb-8">
          <div className="h-10 w-40 rounded-md bg-raised" />
          <div className="h-24 w-full rounded-xl bg-raised" />
          <div className="h-12 w-full rounded-xl bg-raised" />
        </div>
      </Shell>
    );
  }

  if (!profile) return <Landing />;
  if (!pairCode) return <PairGate profile={profile} />;
  return (
    <RoomSession key={pairCode} code={pairCode} profile={profile}>
      {(ctx) => <Room profile={profile} code={pairCode} {...ctx} />}
    </RoomSession>
  );
}

function Shell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-5 pb-[max(5.75rem,calc(env(safe-area-inset-bottom)+4.5rem))] pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        {footer}
      </div>
    </div>
  );
}

function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

function isIosDevice() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isAndroidDevice() {
  return /Android/i.test(navigator.userAgent);
}

function isEmbeddedFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function openIosInstallGuide() {
  const url = new URL(window.location.href);
  url.searchParams.set("install", "1");
  url.searchParams.set("platform", "ios");
  window.location.assign(`${url.pathname}${url.search}${url.hash}`);
}

function InstallHome({ compact = false }: { compact?: boolean }) {
  const [hidden, setHidden] = useState(true);
  const [embedded, setEmbedded] = useState(false);
  const [ios, setIos] = useState(false);
  const [android, setAndroid] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (isStandaloneDisplay()) {
      setHidden(true);
      return;
    }
    setHidden(false);
    setEmbedded(isEmbeddedFrame());
    setIos(isIosDevice());
    setAndroid(isAndroidDevice());

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function installAndroid() {
    if (!deferred) return;
    setInstalling(true);
    try {
      await deferred.prompt();
      await deferred.userChoice;
      setDeferred(null);
    } catch {
      /* user dismissed */
    } finally {
      setInstalling(false);
    }
  }

  if (hidden) return null;

  return (
    <section className={cn("rounded-3xl border border-line bg-surface", compact ? "p-4" : "p-5")}>
      <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">Home screen</p>
      <h2 className={cn("font-display text-fg", compact ? "mt-2 text-xl" : "mt-3 text-2xl")}>
        Keep it on the phone
      </h2>
      {embedded ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          This chat preview cannot pin the app. Publish it, open the site in Safari or Chrome on the
          phone, then add it to the Home Screen. It will open full-screen, like a real app.
        </p>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          No Play Store listing. Pin Saheilaidum from the browser and it stays with your other apps.
        </p>
      )}

      <ol className="mt-4 space-y-3 text-sm text-fg">
        <li className="flex gap-3">
          <span className="w-14 shrink-0 text-muted">iPhone</span>
          <span>
            Safari → Share → <span className="text-accent">Add to Home Screen</span>
          </span>
        </li>
        <li className="flex gap-3">
          <span className="w-14 shrink-0 text-muted">Android</span>
          <span>
            Chrome menu → <span className="text-accent">Install app</span>
          </span>
        </li>
      </ol>

      <div className="mt-4 flex flex-col gap-2">
        {(ios || embedded || !android) && (
          <Button type="button" variant="ghost" size="md" className="w-full" onClick={openIosInstallGuide}>
            Show iPhone steps
          </Button>
        )}
        {android && deferred && (
          <Button type="button" size="md" className="w-full" onClick={installAndroid} disabled={installing}>
            {installing ? "Installing…" : "Add to Home Screen"}
          </Button>
        )}
      </div>
    </section>
  );
}

function Landing() {
  const setProfile = useCouple((s) => s.setProfile);
  const [name, setName] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 1) return;
    setProfile(name);
  }

  return (
    <Shell>
      <header className="pt-6">
        <p className="text-xs font-medium tracking-[0.22em] text-muted uppercase">Private, for two</p>
        <h1 className="mt-4 font-display text-4xl text-fg sm:text-5xl">Saheilaidum</h1>
        <p className="mt-4 max-w-[34ch] text-sm leading-relaxed text-muted">
          A quiet room you share with one person. No feed. No ads. A streak, a daily question, and a
          thread that stays on your devices.
        </p>
      </header>
      <div className="mt-auto space-y-6 pb-2">
        <div className="rounded-3xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-muted">How it works</p>
          <ol className="mt-3 space-y-3 text-sm text-fg">
            <li className="flex gap-3">
              <span className="w-6 shrink-0 tabular-nums text-muted">01</span>
              Write the name they know you by.
            </li>
            <li className="flex gap-3">
              <span className="w-6 shrink-0 tabular-nums text-muted">02</span>
              Create a room, or join with their code.
            </li>
            <li className="flex gap-3">
              <span className="w-6 shrink-0 tabular-nums text-muted">03</span>
              Open it on two phones — you meet in the middle.
            </li>
          </ol>
        </div>
        <form onSubmit={onSubmit} className="space-y-3">
          <label className="block text-xs font-medium text-muted" htmlFor="name">
            Your name
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={32}
            autoComplete="nickname"
            placeholder="What they call you"
            className="h-12 w-full rounded-xl border border-line bg-raised px-4 text-sm text-fg placeholder:text-subtle outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          />
          <Button type="submit" disabled={!name.trim()}>
            Continue
          </Button>
        </form>
        <InstallHome />
      </div>
    </Shell>
  );
}

function PairGate({ profile }: { profile: Profile }) {
  const startPair = useCouple((s) => s.startPair);
  const joinPair = useCouple((s) => s.joinPair);
  const resetAll = useCouple((s) => s.resetAll);
  const [code, setCode] = useState("");

  return (
    <Shell>
      <button
        type="button"
        onClick={resetAll}
        className="flex items-center gap-2 self-start text-sm text-muted hover:text-fg"
      >
        <ArrowLeft className="size-4" />
        {profile.name}
      </button>
      <h1 className="mt-10 font-display text-3xl">Meet them here</h1>
      <p className="mt-3 max-w-[36ch] text-sm text-muted">
        One of you creates the room. The other types the six-character code. Same wifi is not required.
      </p>
      <div className="mt-auto space-y-3 pb-2">
        <Button type="button" onClick={() => startPair()}>
          Create a room
        </Button>
        <div className="rounded-3xl border border-line bg-surface p-4">
          <label className="text-xs font-medium text-muted" htmlFor="code">
            I have a code
          </label>
          <div className="mt-3 flex gap-2">
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={8}
              placeholder="e.g. 7K2M9Q"
              className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-raised px-4 font-mono text-sm tracking-[0.2em] text-fg placeholder:text-subtle placeholder:tracking-normal outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
            <Button
              type="button"
              size="md"
              className="shrink-0"
              disabled={code.trim().length < 4}
              onClick={() => joinPair(code)}
            >
              Join
            </Button>
          </div>
        </div>
        <InstallHome compact />
      </div>
    </Shell>
  );
}

function Room({
  profile,
  code,
  connected,
  peerCount,
  send,
}: {
  profile: Profile;
  code: string;
  connected: boolean;
  peerCount: number;
  send: (data: Wire) => void;
}) {
  const [tab, setTab] = useState<Tab>("home");
  const partner = useCouple((s) => s.partner);
  const leavePair = useCouple((s) => s.leavePair);
  const together = Boolean(partner) || peerCount > 0;

  return (
    <Shell
      footer={
        <nav className="mt-3 grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface p-1">
          {(
            [
              ["home", "Home", Flame],
              ["chat", "Chat", MessageCircle],
              ["notes", "Notes", BookOpen],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "flex h-11 items-center justify-center gap-2 rounded-xl text-xs font-medium",
                tab === id ? "bg-raised text-fg" : "text-muted",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </nav>
      }
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">Saheilaidum</p>
          <h1 className="mt-1 font-display text-2xl">
            {partner ? `${profile.mark} · ${partner.mark}` : profile.name}
          </h1>
          <p className="mt-1 text-xs text-muted">
            {together ? (connected ? "Together" : "Finding each other") : "Waiting for them"}
          </p>
        </div>
        <button type="button" onClick={leavePair} className="text-xs text-muted hover:text-fg">
          Leave
        </button>
      </header>

      {tab === "home" && (
        <HomeTab
          profile={profile}
          partner={partner}
          code={code}
          together={together}
          send={send}
        />
      )}
      {tab === "chat" && <ChatTab profile={profile} send={send} />}
      {tab === "notes" && <NotesTab profile={profile} send={send} />}
    </Shell>
  );
}

function HomeTab({
  profile,
  partner,
  code,
  together,
  send,
}: {
  profile: Profile;
  partner: Profile | null;
  code: string;
  together: boolean;
  send: (data: Wire) => void;
}) {
  const checkins = useCouple((s) => s.checkins);
  const answers = useCouple((s) => s.answers);
  const addCheckin = useCouple((s) => s.addCheckin);
  const addAnswer = useCouple((s) => s.addAnswer);
  const day = todayKey();
  const prompt = useMemo(() => promptForDay(day), [day]);
  const mine = (checkins[day] ?? []).includes(profile.id);
  const theirs = partner ? (checkins[day] ?? []).includes(partner.id) : false;
  const streak = streakLength(checkins, profile.id, partner?.id);
  const [copied, setCopied] = useState(false);
  const [answer, setAnswer] = useState("");
  const myAnswer = (answers[day] ?? []).find((a) => a.from === profile.id)?.text ?? "";
  const theirAnswer = partner
    ? (answers[day] ?? []).find((a) => a.from === partner.id)?.text
    : undefined;

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  function checkIn() {
    addCheckin(day, profile.id);
    send({ kind: "checkin", day, from: profile.id });
  }

  function submitAnswer(e: FormEvent) {
    e.preventDefault();
    const text = answer.trim();
    if (!text) return;
    addAnswer(day, profile.id, text);
    send({ kind: "answer", day, from: profile.id, text });
    setAnswer("");
  }

  return (
    <div className="mt-8 flex flex-1 flex-col gap-4">
      <section className="rounded-3xl border border-line bg-surface p-5">
        <p className="text-xs font-medium text-muted">Room code</p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="font-mono text-2xl tracking-[0.28em] text-fg">{code}</p>
          <Button type="button" variant="quiet" size="icon" onClick={copyCode} aria-label="Copy code">
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          </Button>
        </div>
        {!together && (
          <p className="mt-3 text-sm text-muted">
            Give this code to them. They open Saheilaidum, join, and you both stay in this room.
          </p>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl border border-line bg-surface p-4">
          <p className="text-xs text-muted">Streak</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{streak}</p>
          <p className="mt-1 text-xs text-muted">days you both arrived</p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-4">
          <p className="text-xs text-muted">Today</p>
          <p className="mt-2 font-display text-lg">
            {mine && theirs ? "Both here" : mine ? "You are in" : "Not yet"}
          </p>
          <button
            type="button"
            disabled={mine}
            onClick={checkIn}
            className="mt-3 text-xs font-medium text-accent disabled:text-subtle"
          >
            {mine ? "Checked in" : "I am here"}
          </button>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-5">
        <p className="text-xs font-medium text-muted">Today's question</p>
        <p className="mt-2 font-display text-xl leading-snug">{prompt}</p>
        {myAnswer ? (
          <p className="mt-4 text-sm text-fg">You: {myAnswer}</p>
        ) : (
          <form onSubmit={submitAnswer} className="mt-4 space-y-2">
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={3}
              placeholder="A few words is enough"
              className="w-full resize-none rounded-xl border border-line bg-raised px-3 py-2 text-sm text-fg placeholder:text-subtle outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
            <Button type="submit" size="md" className="w-full" disabled={!answer.trim()}>
              Save
            </Button>
          </form>
        )}
        {theirAnswer && (
          <p className="mt-3 text-sm text-muted">
            {partner?.name}: {theirAnswer}
          </p>
        )}
      </section>
    </div>
  );
}

function ChatTab({
  profile,
  send,
}: {
  profile: Profile;
  send: (data: Wire) => void;
}) {
  const messages = useCouple((s) => s.messages);
  const addMessage = useCouple((s) => s.addMessage);
  const [text, setText] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    const msg = { id: newId(), from: profile.id, text: t, at: Date.now() };
    addMessage(msg);
    send({ kind: "chat", msg });
    setText("");
  }

  return (
    <div className="mt-6 flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <p className="pt-10 text-center text-sm text-muted">
            No messages yet. This thread lives on your two devices — not on a public server.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.from === profile.id;
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-3 py-2 text-sm",
                  mine ? "rounded-br-sm bg-accent text-accent-fg" : "rounded-bl-sm bg-raised text-fg",
                )}
              >
                {m.text}
              </div>
            </div>
          );
        })}
      </div>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write to them"
          className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-raised px-4 text-sm text-fg placeholder:text-subtle outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        />
        <Button type="submit" size="icon" className="shrink-0" disabled={!text.trim()} aria-label="Send">
          <Send className="size-4" />
        </Button>
      </form>
    </div>
  );
}

function NotesTab({
  profile,
  send,
}: {
  profile: Profile;
  send: (data: Wire) => void;
}) {
  const notes = useCouple((s) => s.notes);
  const addNote = useCouple((s) => s.addNote);
  const [text, setText] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    const msg = { id: newId(), from: profile.id, text: t, at: Date.now() };
    addNote(msg);
    send({ kind: "note", msg });
    setText("");
  }

  return (
    <div className="mt-6 flex flex-1 flex-col gap-4">
      <form onSubmit={submit} className="space-y-2">
        <label className="text-xs font-medium text-muted" htmlFor="note">
          Leave a note
        </label>
        <textarea
          id="note"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="Something they can find later"
          className="w-full resize-none rounded-xl border border-line bg-raised px-3 py-2 text-sm text-fg placeholder:text-subtle outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        />
        <Button type="submit" size="md" className="w-full" disabled={!text.trim()}>
          Pin note
        </Button>
      </form>
      <ul className="space-y-3">
        {notes.length === 0 && <p className="text-sm text-muted">Notes you both pin stay in this room.</p>}
        {notes.map((n) => (
          <li key={n.id} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-sm text-fg">{n.text}</p>
            <p className="mt-2 text-xs text-muted">
              {n.from === profile.id ? "You" : "Them"} ·{" "}
              {new Date(n.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
