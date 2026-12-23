import { FormEvent, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  KeyRound,
  Plus,
  ArrowRight,
  ChevronDown,
  CircleHelp,
  Smartphone,
  UserRound,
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

  const guide = (
    <section className={cn("rounded-3xl border border-line bg-surface", compact ? "p-4" : "p-5")}>
      {compact && <div className="pair-phone">
        <Smartphone size={39} strokeWidth={1.5}/>
        <div><h2>Keep it on your phone</h2><p>Add Saheilaidum to your home screen.</p></div>
      </div>}
      {embedded ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          This chat preview cannot pin the app. Publish it, open the site in Safari or Chrome on the
          phone, then add it to the Home Screen. It will open full-screen, like a real app.
        </p>
      ) : !compact && (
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
  if (compact) return guide;
  return (
    <details>
      <summary><Smartphone size={18}/>Add to Home Screen<ChevronDown size={16}/></summary>
      {guide}
    </details>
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
    <main className="dusk">
      <div className="arrival">
        <header>
          <div className="duet" aria-hidden="true"><i /><i /></div>
          <p className="eyebrow">Private, for two</p>
          <h1>Saheilaidum</h1>
          <p className="intro">A quiet room for the two of you. Share a daily question, keep your streak going, and pick up where you left off.</p>
          <svg viewBox="0 0 520 298" aria-hidden="true" className="lake">
            <defs>
              <radialGradient id="halo"><stop stopColor="#ffd8ac" stopOpacity=".55"/><stop offset=".52" stopColor="#ba9bcb" stopOpacity=".21"/><stop offset="1" stopColor="#739ab0" stopOpacity="0"/></radialGradient>
              <linearGradient id="water" x2="0" y2="1"><stop stopColor="#527378"/><stop offset="1" stopColor="#102425"/></linearGradient>
            </defs>
            <ellipse cx="300" cy="114" rx="266" ry="170" fill="url(#halo)"/>
            {Array.from({length:54},(_,i)=><circle key={i} cx={(i*137)%519} cy={(i*i*17)%113} r={i%6===0?1.4:.7} fill="#fff4dc" opacity=".7"/>)}
            <circle cx="300" cy="99" r="39" fill="#ffebc8"/>
            <path fill="#726e83" d="M0 110L84 84 143 115 188 101 265 139 340 121 402 83 447 95 520 55V185H0Z"/>
            <path fill="#35545d" d="M0 64L49 92 88 98 142 136 190 128 278 160 348 135 400 138 520 83V190H0Z"/>
            <path fill="#203e43" d="M0 105Q91 113 173 157L252 180 340 163 430 128 520 120V200H0Z"/>
            <path fill="url(#water)" d="M0 180H520V298H0Z"/>
            {Array.from({length:35},(_,i)=><path key={i} stroke="#ffe2be" opacity={.72-i*.018} d={`M${278+Math.sin(i*4)*i*.85} ${181+i*3.3}h${44-i+10*Math.cos(i*2)}`}/>)}
            <path fill="#102c2d" d="M0 140L165 183 240 192 0 209ZM520 130L408 168 352 187 520 194Z"/>
            <g fill="#091e20">
              {Array.from({length:64},(_,i)=>{
                const j=i%32;
                const x=i<32?j*6:520-j*5;
                const h=(1-j/34)*(35+(i*37)%83);
                return <path key={i} transform={`translate(${x} ${174+j*.58}) scale(${h/100})`} d="M0 -100L-13 -56H-8L-20 -28H-12L-25 0H25L12 -28H20L8 -56H13Z"/>;
              })}
              <path d="M0 164L135 180 216 201 128 215 0 258ZM520 175L425 190 368 215 520 239Z"/>
              <path d="M139 166L163 148 188 166V190H139Z"/>
            </g>
            <path d="M136 167L163 147 191 167" stroke="#9b9998" fill="none" strokeWidth="2"/>
            <path fill="#ffcb85" d="M149 169h9v11h-9zM168 169h9v11h-9z"/>
            <path stroke="#eab37c" opacity=".68" d="M149 214h23m-15 4h19m-28 5h17m-7 6h11m-18 6h8"/>
          </svg>
        </header>
        <section className="entry">
          <h2>Let’s get started</h2>
          <p className="hint">Choose the name they know you by.</p>
          <form onSubmit={onSubmit}>
            <label htmlFor="name">Your name</label>
            <div className="nickname">
              <UserRound size={18} aria-hidden="true" />
              <input id="name" value={name} onChange={(e) => setName(e.target.value)}
                maxLength={32} autoComplete="nickname" placeholder="Name or nickname" />
            </div>
            <button type="submit" disabled={!name.trim()}>Continue <ArrowRight size={18} aria-hidden="true" /></button>
          </form>
          <details>
            <summary><CircleHelp size={18}/>How it works<ChevronDown size={16}/></summary>
            <ol className="steps">
              <li>Enter your name and tap Continue.</li>
              <li>Create a room and share its six-character code, or join with the code you received.</li>
              <li>Open the room on both phones to start chatting.</li>
            </ol>
          </details>
          <InstallHome />
        </section>
      </div>
    </main>
  );
}

function PairGate({ profile }: { profile: Profile }) {
  const startPair = useCouple((s) => s.startPair);
  const joinPair = useCouple((s) => s.joinPair);
  const resetAll = useCouple((s) => s.resetAll);
  const [code, setCode] = useState("");

  const valid = /^[A-Z0-9]{6}$/.test(code);
  return (
    <main className="twilight">
      <div className="pair-wrap">
        <header className="pair-nav">
          <button type="button" onClick={resetAll} aria-label="Back to name entry">
            <ArrowLeft size={18}/><span>{profile.name}</span>
          </button>
          <div><span className="pair-rings" aria-hidden="true"/>Saheilaidum</div>
        </header>
        <section className="pair-panel">
          <div className="pair-view">
            <h1>Meet them here</h1>
            <p>Create a room and share the six-character code. You can join from different Wi-Fi networks.</p>
          </div>
          <form onSubmit={(event) => { event.preventDefault(); if (valid) joinPair(code); }}>
            <button className="pair-create" type="button" onClick={() => startPair()}>
              <Plus size={22}/>Create a room
            </button>
            <div className="pair-or">or</div>
            <label htmlFor="code">I have a code</label>
            <div className="pair-actions">
              <div>
                <KeyRound size={19} aria-hidden="true"/>
                <input id="code" value={code} autoCapitalize="characters" autoComplete="off"
                  spellCheck={false} placeholder="e.g. 7K2M9Q"
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}/>
              </div>
              <button type="submit" disabled={!valid}>Join <ArrowRight size={18}/></button>
            </div>
            {code.length > 6 && <p role="alert">Enter just the six characters in your room code.</p>}
          </form>
        </section>
        <InstallHome compact />
      </div>
    </main>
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
