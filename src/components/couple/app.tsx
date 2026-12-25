import { CHAT_MAX_LENGTH, CHAT_PENDING_LIMIT } from "@/lib/multiplayer/chat-delivery";
import { createContext, FormEvent, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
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
  CalendarDays,
  MapPin,
  Settings2,
  Users,
  Heart,
  House,
  CirclePlus,
  Link2,
  ExternalLink,
  Smile,
  Pause,
  Play,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  LogOut,
  Pin,
  Pencil,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoomSession, type Wire, type RoomConnection } from "@/components/couple/room-session";
import { TogetherTab } from "@/components/couple/together-tab";

import { DEFAULT_QUESTION_PREFERENCES, newId, promptForDay, promptForProfiles, todayKey, type QuestionPreferences } from "@/lib/couple/prompts";
import { makeRoomKeys } from "@/lib/multiplayer/room-crypto";
import { isRoomCode, normalizeRoomCode, roomError, type RoomAccess } from "@/lib/multiplayer/room-code";
import { streakLength, useCouple, type Profile } from "@/lib/couple/store";
import { cn } from "@/lib/utils";
import { COUPLE_EMOJI_GROUPS, COUPLE_EMOJI_SIGNATURES, insertEmojiAtSelection } from "@/lib/couple/emoji-picker";

type Tab = "home" | "together" | "chat" | "notes";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const SkyMotionContext = createContext({ paused: false, toggle: () => {} });

export function CoupleApp() {
  const [hydrated, setHydrated] = useState(false);
  const [skyPaused, setSkyPaused] = useState(false);
  const skyMotion = useMemo(() => ({
    paused: skyPaused,
    toggle: () => setSkyPaused((value) => !value),
  }), [skyPaused]);
  const profile = useCouple((s) => s.profile);
  const pairCode = useCouple((s) => s.pairCode);
  const access = useCouple(s => s.roomAccess);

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

  return (
    <SkyMotionContext.Provider value={skyMotion}>
      {!profile ? <Landing /> : !pairCode ? <PairGate profile={profile} /> : (
        access?.privateKey && access.memberId === profile.id && access.code === pairCode ? <RoomSession key={pairCode} code={pairCode} profile={profile} access={access}>
          {(ctx) => <Room profile={profile} code={pairCode} {...ctx} />}
        </RoomSession> : <Room profile={profile} code={pairCode} connected={false} peerCount={0} connection="legacy" send={() => {}} />
      )}
    </SkyMotionContext.Provider>
  );
}

function Shell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="midnight-shell min-h-dvh text-fg">
      <div className="midnight-container mx-auto flex min-h-dvh w-full max-w-[560px] flex-col px-5 pb-[max(6.25rem,calc(env(safe-area-inset-bottom)+5rem))] pt-[max(1.1rem,env(safe-area-inset-top))]">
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
    <section className={cn("rounded-3xl border border-line bg-surface", compact ? "luminous-install-card p-4" : "p-5")}>
      {compact && <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase luminous-install-label"><Smartphone className="size-4 text-gold" aria-hidden="true" />Home screen</p>}
      {compact && <h2 className="mt-2 font-display text-xl text-fg">Keep it on the phone</h2>}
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
            <ExternalLink className="size-4 text-gold" aria-hidden="true" /> Show iPhone steps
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
  if (compact) return (
    <details className="pair-install-disclosure romantic-fold">
      <summary><Smartphone size={18} aria-hidden="true" /> Keep it on the phone <ChevronDown size={16} aria-hidden="true" /></summary>
      {guide}
    </details>
  );
  return (
    <details className="romantic-fold romantic-fold--install">
      <summary><Smartphone size={18}/>Add to Home Screen<ChevronDown size={16}/></summary>
      {guide}
    </details>
  );
}

function RomanticSky({ scene = "landing" }: { scene?: "landing" | "pair" | "room" }) {
  const { paused, toggle } = useContext(SkyMotionContext);

  return (
    <div className={`romantic-sky romantic-sky--${scene}`} data-paused={paused}>
      <div className="romantic-sky-effects" aria-hidden="true">
        <span className="romantic-moonlight" />
        <div className="romantic-stars">
          {Array.from({length:10},(_,i) => <span key={i} />)}
        </div>
        <span className="romantic-meteor" />
      </div>
      <button type="button" className="romantic-sky-toggle"
        aria-label={paused ? "Play night sky animation" : "Pause night sky animation"}
        onClick={toggle}>
        {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
      </button>
    </div>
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
          <div className="duet" aria-hidden="true"><img className="duet-mark" src="/atelier/duet-rings.webp" alt="" width="420" height="267" /></div>
          <p className="eyebrow">💞 Private, for two</p>
          <h1>Saheilaidum</h1>
          <p className="intro">A little world for two hearts. Share daily moments, keep your streak glowing, and save the memories that feel like yours. ✨</p>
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
          <RomanticSky />
        </header>
        <section className="entry">
          <h2>Let’s get started 💗</h2>
          <p className="hint">Choose the name they know you by. 🌷</p>
          <form onSubmit={onSubmit}>
            <label htmlFor="name">Your name</label>
            <div className="nickname">
              <UserRound size={18} aria-hidden="true" />
              <input id="name" value={name} onChange={(e) => setName(e.target.value)}
                maxLength={32} autoComplete="nickname" placeholder="Name or nickname" />
            </div>
            <button type="submit" disabled={!name.trim()}>Continue 💌 <ArrowRight size={18} aria-hidden="true" /></button>
          </form>
          <details className="romantic-fold romantic-fold--guide">
            <summary><CircleHelp size={18}/>How it works ✨<ChevronDown size={16}/></summary>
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
  const enterRoom = useCouple(s => s.enterRoom);
  const resetAll = useCouple((s) => s.resetAll);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function connect(op: "create" | "join") {
    if (pending) return;
    if (op === "join" && !isRoomCode(code)) { setError("Enter the exact six-character code."); return; }
    setPending(true); setError("");
    try {
      const keys = await makeRoomKeys();
      const response = await fetch("/api/rtc", {
        method:"POST", headers:{"content-type":"application/json"}, signal:AbortSignal.timeout(15000),
        body:JSON.stringify({op, memberId:profile.id, name:profile.name, publicKey:keys.publicKey, ...(op==="join" ? {code:normalizeRoomCode(code)} : {})}),
      });
      if (!response.ok) { setError(roomError(response.status)); return; }
      const access = await response.json() as RoomAccess;
      if (access.memberId !== profile.id || !isRoomCode(access.code) || !/^[a-f0-9]{64}$/.test(access.token)) throw new Error("Invalid room response");
      enterRoom({...access, privateKey:keys.privateKey});
    } catch { setError(roomError(0)); } finally { setPending(false); }
  }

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
      <RomanticSky scene="pair" />
      <h1 className="mt-10 font-display text-3xl">Meet them here 💞</h1>
      <p className="mt-3 max-w-[36ch] text-sm text-muted">
        One of you creates your little room. The other joins with the six-character code. You do not need the same Wi-Fi. 🫶
      </p>
      <div className="mt-auto space-y-3 pb-2">
        <Button type="button" disabled={pending} onClick={() => void connect("create")}>
          <CirclePlus className="size-5" aria-hidden="true" /> Create a room 💞
        </Button>
        <div className="rounded-3xl border border-line bg-surface p-4">
          <label className="luminous-code-label text-xs font-medium text-muted" htmlFor="code">
            <Link2 className="size-4 text-gold" aria-hidden="true" /> I have a code
          </label>
          <div className="mt-3 flex gap-2">
            <input
              id="code"
              value={code}
              onChange={(e) => { setCode(normalizeRoomCode(e.target.value).slice(0, 6)); setError(""); }}
              maxLength={10}
              placeholder="e.g. 7K2M9Q"
              className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-raised px-4 font-mono text-sm tracking-[0.2em] text-fg placeholder:text-subtle placeholder:tracking-normal outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
            <Button
              type="button"
              size="md"
              className="shrink-0"
              disabled={pending || !isRoomCode(code)}
              onClick={() => void connect("join")}
            >
              Join 💗
            </Button>
          </div>
        </div>
        {pending && <p role="status" className="text-sm text-muted">Connecting to room service…</p>}
        {error && <p role="alert" className="rounded-xl border border-line bg-surface p-3 text-sm text-fg">{error}</p>}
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
  connection,
  send,
  verification,
}: {
  profile: Profile;
  code: string;
  connected: boolean;
  peerCount: number;
  connection: RoomConnection;
  verification?:{code:string;confirm:()=>void};
  send: (data: Wire) => void;
}) {
  const [tab, setTab] = useState<Tab>("home");
  const partner = useCouple((s) => s.partner);
  const leavePair = useCouple((s) => s.leavePair);
  const together = connected;
  const access = useCouple(s => s.roomAccess);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState("");
  async function leaveRoom() {
    if (!window.confirm("Leave this room? This clears the room's memories from this device.")) return;
    if (!access) { leavePair(); return; }
    setLeaving(true); setLeaveError("");
    try {
      const response = await fetch("/api/rtc", {
        method:"POST",headers:{"content-type":"application/json", authorization:`Bearer ${access.token}`},
        signal:AbortSignal.timeout(12000),body:JSON.stringify({op:"leave",room:access.code,peer:access.memberId})
      });
      if(!response.ok && response.status!==403) throw new Error("Leave failed");
      leavePair();
    } catch { setLeaveError("Could not close the room. Your data is unchanged. Try again."); }
    finally { setLeaving(false); }
  }
  const statusText: Record<RoomConnection,string> = {
    connecting:"Connecting to room service…",
    waiting:"Waiting for them 🌙",
    verifying:"Confirm your partner",
    finding:"Partner found · connecting…",
    connected:"Together 💞",
    unavailable:"Connection service unavailable",
    denied:"Room closed or access expired",
    legacy:"Saved room · not connected",
  };

  return (
    <Shell
      footer={
        <nav className="midnight-nav mt-3 grid grid-cols-4 gap-1 rounded-2xl border border-line bg-surface p-1">
          {(
            [
              ["home", "Home", House],
              ["together", "Together", Heart],
              ["chat", "Chat", MessageCircle],
              ["notes", "Notes", BookOpen],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "midnight-nav-item flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-medium",
                tab === id ? "is-active text-fg" : "text-muted",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </nav>
      }
    >
      <header className="midnight-room-header flex items-start justify-between gap-3">
        <div className="relative z-10 min-w-0">
          <div className="midnight-brand flex items-center gap-2">
            <Heart className="size-5 text-gold" strokeWidth={1.8} />
            <p className="text-[0.68rem] font-semibold tracking-[0.24em] text-fg/85 uppercase">Saheilaidum ✦</p>
          </div>
          <h1 className="mt-5 font-display text-5xl leading-none text-fg sm:text-6xl">
            {partner ? `${profile.mark} · ${partner.mark}` : profile.name}
          </h1>
          <p className="mt-4 flex items-center gap-2 text-sm text-fg/80">
            <span className={cn("midnight-status-dot", together ? "is-connected" : "")} />
            {statusText[connection]}
          </p>
        </div>
        <button type="button" disabled={leaving} onClick={() => void leaveRoom()} className="midnight-outline-button relative z-10">
          Leave
        </button>
        <RomanticSky scene="room" />
      </header>

      {leaveError && <p role="alert" className="mt-2 text-sm text-fg">{leaveError}</p>}
      {connection === "legacy" && <p className="mt-2 text-sm text-muted">Your old room data is saved on this device. It cannot connect to the new service yet. Do not leave if you need to keep your memories.</p>}
      {verification && <section className="mt-3 rounded-2xl border border-line bg-surface p-3 text-center" aria-label="Partner verification">
        <p className="text-sm font-semibold text-fg">A little safety check 💚</p>
        <p className="mt-1 text-xs text-muted">Compare every group with your partner in person or through a trusted separate call. Don’t share it in this room.</p>
        <p aria-label="Partner safety code" className="my-2 break-words font-mono text-sm tracking-wide text-gold">{verification.code}</p>
        <Button type="button" onClick={verification.confirm} className="w-full">Codes match</Button>
        <p className="mt-1 text-xs text-muted">If different, do not continue. Leave and create a new room.</p>
      </section>}
      {connection !== "connected" && connection !== "legacy" && connection !== "verifying" && <p className="mt-2 text-sm text-muted">Both phones must stay open until connected. Messages and activities saved while disconnected may remain on this device only.</p>}
      {tab === "home" && (
        <HomeTab
          profile={profile}
          partner={partner}
          code={code}
          together={together}
          onLeave={() => void leaveRoom()}
          send={send}
        />
      )}
      {tab === "together" && <TogetherTab profile={profile} partner={partner} send={send} />}
      {tab === "chat" && <ChatTab profile={profile} send={send} connected={connected} />}
      {tab === "notes" && <NotesTab profile={profile} send={send} />}
    </Shell>
  );
}

function HomeTab({
  profile,
  partner,
  code,
  together,
  onLeave,
  send,
}: {
  profile: Profile;
  partner: Profile | null;
  code: string;
  together: boolean;
  onLeave: () => void;
  send: (data: Wire) => void;
}) {
  const checkins = useCouple((s) => s.checkins);
  const answers = useCouple((s) => s.answers);
  const addCheckin = useCouple((s) => s.addCheckin);
  const addAnswer = useCouple((s) => s.addAnswer);
  const day = todayKey();
  const savedDailyQuestion = (answers[day] ?? []).find((item) => item.question)?.question;
  const prompt = useMemo(() => savedDailyQuestion ?? promptForProfiles(day, [profile, ...(partner ? [partner] : [])]), [day, profile, partner, savedDailyQuestion]);
  const mine = (checkins[day] ?? []).includes(profile.id);
  const theirs = partner ? (checkins[day] ?? []).includes(partner.id) : false;
  const streak = streakLength(checkins, profile.id, partner?.id);
  const [copied, setCopied] = useState(false);
  const { paused: skyPaused } = useContext(SkyMotionContext);
  const [answer, setAnswer] = useState("");
  const myAnswer = (answers[day] ?? []).find((a) => a.from === profile.id)?.text ?? "";
  const theirAnswer = partner
    ? (answers[day] ?? []).find((a) => a.from === partner.id)?.text
    : undefined;
  const historyDays = Object.keys(answers)
    .filter((key) => key !== day && (answers[key] ?? []).length > 0)
    .sort()
    .reverse()
    .slice(0, 8);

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
    addAnswer(day, profile.id, text, prompt);
    send({ kind: "answer", day, from: profile.id, text, question: prompt });
    setAnswer("");
  }

  return (
    <div className="midnight-home mt-7 flex flex-1 flex-col gap-4">
      <section className="midnight-card midnight-code-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="midnight-card-label flex items-center gap-2">
            <Users className="size-4" />
            Room code 💌
          </p>
          <span className="text-xs text-fg/55">{together ? "Your shared room 💞" : "Invite your person 💌"}</span>
        </div>
        <div className="midnight-code-row mt-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <p className="min-w-0 font-display text-4xl tracking-[0.22em] text-gold sm:text-5xl">{code}</p>
          <Button type="button" variant="quiet" size="icon" className="midnight-copy-button shrink-0" onClick={copyCode} aria-label="Copy room code">
            {copied ? <Check className="size-5" /> : <Copy className="size-5" />}
          </Button>
        </div>
        {!together && (
          <p className="mt-4 max-w-[42ch] text-sm leading-relaxed text-fg/75">
            Give this code to them. They open Saheilaidum, join, and you both stay in this room.
          </p>
        )}
        {copied && <p className="mt-2 text-xs text-lavender">Room code copied</p>}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <div className="midnight-card midnight-stat-card rounded-3xl p-4 sm:p-5">
          <p className="midnight-card-label flex items-center gap-2"><Flame className="size-4 text-gold" /> Streak</p>
          <p className="midnight-stat-value mt-3 font-display text-5xl tabular-nums text-gold">{streak}</p>
          <p className="mt-1 max-w-[13ch] text-xs leading-relaxed text-fg/65">days you both arrived</p>
        </div>
        <div className="midnight-card midnight-stat-card rounded-3xl p-4 sm:p-5">
          <p className="midnight-card-label flex items-center gap-2"><CalendarDays className="size-4" /> Today ✨</p>
          <p className="mt-5 font-display text-2xl text-fg">
            {mine && theirs ? "Both here" : mine ? "You are in" : "Not yet"}
          </p>
          <button type="button" disabled={mine} onClick={checkIn} className="midnight-checkin-button mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold">
            <MapPin className="size-4" />
            {mine ? "Checked in 💚" : "I am here 💗"}
          </button>
        </div>
      </section>

      <section className="midnight-card midnight-question-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="midnight-card-label">Today's question 💭</p>
          <span className="midnight-question-mark">?</span>
        </div>
        <p className="mt-4 font-display text-3xl leading-[1.12] text-fg sm:text-4xl">
          <span className="text-lavender">“</span>{prompt}<span className="text-lavender">”</span>
        </p>
        {myAnswer ? (
          <div className="midnight-answer-box mt-5">
            <p className="text-[0.68rem] font-semibold tracking-[0.16em] text-lavender uppercase">Your answer</p>
            <p className="mt-2 text-sm leading-relaxed text-fg">{myAnswer}</p>
          </div>
        ) : (
          <form onSubmit={submitAnswer} className="mt-5 space-y-3">
            <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={3} placeholder="A few words is enough 💗" className="midnight-answer-input w-full resize-none rounded-2xl px-4 py-4 text-sm text-fg placeholder:text-fg/45 outline-none focus-visible:ring-2 focus-visible:ring-lavender/50" />
            <Button type="submit" size="lg" className="midnight-save-button w-full" disabled={!answer.trim()}>
              <Check className="size-5" />
              Save answer 💌
            </Button>
          </form>
        )}
        {theirAnswer && (
          <div className="midnight-answer-box mt-4">
            <p className="text-[0.68rem] font-semibold tracking-[0.16em] text-lavender uppercase">{partner?.name}'s answer</p>
            <p className="mt-2 text-sm leading-relaxed text-fg">{theirAnswer}</p>
          </div>
        )}
      </section>

      <details className="midnight-accordion romantic-fold romantic-fold--history">
        <summary>
          <span className="flex items-center gap-3"><CalendarDays className="size-5 text-gold" /> Past questions &amp; answers 🌙</span>
          <ChevronDown className="midnight-chevron size-5" />
        </summary>
        <div className="midnight-accordion-content">
          {historyDays.length === 0 ? (
            <p className="text-sm text-fg/60">Your shared memories will gather here as you answer each day.</p>
          ) : (
            <div className="space-y-4">
              {historyDays.map((pastDay) => (
                <article key={pastDay} className="midnight-history-item">
                  <p className="text-xs font-semibold tracking-[0.12em] text-gold uppercase">
                    {new Date(`${pastDay}T00:00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}
                  </p>
                  <p className="mt-2 font-display text-lg leading-snug text-fg">{(answers[pastDay] ?? []).find((item) => item.question)?.question ?? promptForDay(pastDay)}</p>
                  {(answers[pastDay] ?? []).map((item) => (
                    <p key={item.from} className="mt-2 text-sm leading-relaxed text-fg/70">
                      {(item.from === profile.id ? "You" : partner?.name ?? "Them")}: {item.text}
                    </p>
                  ))}
                </article>
              ))}
            </div>
          )}
        </div>
      </details>

      <details className="midnight-accordion romantic-fold romantic-fold--members">
        <summary>
          <span className="flex items-center gap-3"><Users className="size-5 text-gold" /> Room members 🫶</span>
          <ChevronDown className="midnight-chevron size-5" />
        </summary>
        <div className="midnight-accordion-content space-y-3">
          <div className="midnight-member-row">
            <span className="midnight-avatar">{profile.mark}</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-fg">{profile.name}</p>
              <p className="text-xs text-fg/55">You · Room creator/member</p>
            </div>
            <span className="midnight-member-status">Here</span>
          </div>
          {partner ? (
            <div className="midnight-member-row">
              <span className="midnight-avatar is-partner">{partner.mark}</span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-fg">{partner.name}</p>
                <p className="text-xs text-fg/55">Your person</p>
              </div>
              <span className="midnight-member-status">{together ? "Joined" : "Away"}</span>
            </div>
          ) : (
            <p className="text-sm text-fg/60">Your person will appear here after joining with your room code.</p>
          )}
        </div>
      </details>

      <QuestionPreferencesPanel profile={profile} />

      <details className="midnight-accordion premiere-settings romantic-fold">
        <summary>
          <span className="flex items-center gap-2"><Settings2 className="size-5 text-gold" aria-hidden="true" /> Room settings</span>
          <span className="premiere-string-lights" aria-hidden="true"><i/><i/><i/><i/><i/></span>
          <ChevronDown className="midnight-chevron size-5" aria-hidden="true" />
        </summary>
        <div className="midnight-accordion-content premiere-settings-body">
          <span className="premiere-settings-scene" data-paused={skyPaused} aria-hidden="true"><i /></span>
          <div className="midnight-setting-row premiere-setting-row">
            <span className="premiere-setting-label"><KeyRound aria-hidden="true" /> Room code</span>
            <button type="button" className="premiere-code-pill" onClick={copyCode} aria-label="Copy room code in settings">
              <span>{code}</span>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            </button>
            <span className="sr-only" aria-live="polite">{copied ? "Room code copied" : ""}</span>
          </div>
          <div className="midnight-setting-row premiere-setting-row">
            <span className="premiere-setting-label"><Heart aria-hidden="true" /> Room style</span>
            <span className="premiere-style-pill"><LockKeyhole aria-hidden="true" /> Private · for two</span>
          </div>
          <span className="premiere-heart-divider" aria-hidden="true"><Heart /></span>
          <p className="premiere-settings-note"><ShieldCheck aria-hidden="true" /> <span>No public feed or advertising. Share your code only with your person.</span></p>
          <div className="premiere-leave-wrap">
            <button type="button" onClick={() => { if (window.confirm("Leave this room? Your room data on this device will be cleared.")) onLeave(); }} className="midnight-leave-action premiere-leave-button">
              <LogOut aria-hidden="true" /> Leave this room
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}


function QuestionPreferencesPanel({ profile }: { profile: Profile }) {
  const setQuestionPreferences = useCouple((s) => s.setQuestionPreferences);
  const preferences: QuestionPreferences = {
    ...DEFAULT_QUESTION_PREFERENCES,
    ...profile.questionPreferences,
  };
  const selectClass = "mt-2 h-12 w-full rounded-xl border border-line-strong bg-[#031d1b]/75 px-3 text-sm text-fg outline-none transition focus:border-lavender/70 focus:ring-2 focus:ring-lavender/20 disabled:cursor-not-allowed disabled:opacity-45";
  const checkboxClass = "size-4 shrink-0 accent-[#b79bdc]";

  return (
    <details className="midnight-accordion romantic-fold romantic-fold--preferences">
      <summary>
        <span className="flex items-center gap-3"><Settings2 className="size-5 text-gold" /> My question preferences</span>
        <ChevronDown className="midnight-chevron size-5" />
      </summary>
      <div className="midnight-accordion-content space-y-4">
        <p className="text-sm leading-relaxed text-fg/65">
          Choose how Saheilaidum shapes your daily couple questions. Nothing here is required, and you can change it any time.
        </p>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-line-strong bg-black/10 p-3">
          <span>
            <span className="block text-sm font-semibold text-fg">Personalise daily questions</span>
            <span className="mt-1 block text-xs text-fg/50">Turn off to return to the original shared question rotation.</span>
          </span>
          <input type="checkbox" className={checkboxClass} checked={preferences.enabled}
            onChange={(event) => setQuestionPreferences({ enabled: event.target.checked })} />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-sm text-fg">Use our names in some questions</span>
          <input type="checkbox" className={checkboxClass} checked={preferences.useNames}
            disabled={!preferences.enabled}
            onChange={(event) => setQuestionPreferences({ useNames: event.target.checked })} />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span>
            <span className="block text-sm text-fg">Age-aware questions</span>
            <span className="mt-1 block text-xs text-fg/50">Uses an age range, never a birth date.</span>
          </span>
          <input type="checkbox" className={checkboxClass} checked={preferences.ageAware}
            disabled={!preferences.enabled}
            onChange={(event) => setQuestionPreferences({ ageAware: event.target.checked })} />
        </label>
        <label className="block text-xs font-semibold text-fg/75">
          Your age range
          <select className={selectClass} value={preferences.ageGroup}
            disabled={!preferences.enabled || !preferences.ageAware}
            onChange={(event) => setQuestionPreferences({ ageGroup: event.target.value as QuestionPreferences["ageGroup"] })}>
            <option value="">Choose an age range</option>
            <option value="under-18">Under 18</option>
            <option value="18-24">18–24</option>
            <option value="25-34">25–34</option>
            <option value="35-44">35–44</option>
            <option value="45-54">45–54</option>
            <option value="55-plus">55 and above</option>
          </select>
        </label>

        <label className="block text-xs font-semibold text-fg/75">
          Relationship stage
          <select className={selectClass} value={preferences.relationshipStage}
            disabled={!preferences.enabled}
            onChange={(event) => setQuestionPreferences({ relationshipStage: event.target.value as QuestionPreferences["relationshipStage"] })}>
            <option value="">Choose not to specify</option>
            <option value="getting-to-know">Getting to know each other</option>
            <option value="dating">Dating</option>
            <option value="engaged">Engaged</option>
            <option value="married">Married</option>
            <option value="long-term">Long-term partnership</option>
            <option value="prefer-not-to-say">Prefer not to say</option>
          </select>
        </label>

        <label className="block text-xs font-semibold text-fg/75">
          Relationship distance
          <select className={selectClass} value={preferences.distance}
            disabled={!preferences.enabled}
            onChange={(event) => setQuestionPreferences({ distance: event.target.value as QuestionPreferences["distance"] })}>
            <option value="both">A mix of both / no preference</option>
            <option value="nearby">We live nearby</option>
            <option value="long-distance">Long-distance</option>
          </select>
        </label>

        <label className="block text-xs font-semibold text-fg/75">
          Preferred question tone
          <select className={selectClass} value={preferences.tone}
            disabled={!preferences.enabled}
            onChange={(event) => setQuestionPreferences({ tone: event.target.value as QuestionPreferences["tone"] })}>
            <option value="balanced">Balanced</option>
            <option value="romantic">Romantic</option>
            <option value="gentle">Gentle</option>
            <option value="playful">Playful</option>
            <option value="deep">Deep and thoughtful</option>
            <option value="inspirational">Inspirational</option>
          </select>
        </label>

        <div className="rounded-xl border border-lavender/20 bg-lavender/5 p-3">
          <p className="text-sm font-semibold text-fg">Respect &amp; dignity</p>
          <p className="mt-1 text-xs leading-relaxed text-fg/60">
            Respectful, considerate wording is always on. Your tone choice changes the style, never the respect shown to either partner.
          </p>
        </div>
        <p className="text-xs leading-relaxed text-fg/45">
          To keep one daily question consistent on both devices, your selected question preferences are shared only with your paired partner. Names appear in questions only when both partners opt in. Age-specific questions require both partners to enable age-aware questions and choose the same age range; relationship-stage questions require a shared stage choice. If tones differ, Saheilaidum uses a gentle shared mix. Your age range is shared only while Age-aware questions is turned on. No birth date is collected.
        </p>
      </div>
    </details>
  );
}

function ChatTab({
  profile,
  send,
  connected,
}: {
  profile: Profile;
  connected: boolean;
  send: (data: Wire) => void;
}) {
  const messages = useCouple((s) => s.messages);
  const queueFull=messages.filter(m=>m.from===profile.id&&m.delivery==="pending").length>=CHAT_PENDING_LIMIT;
  const addMessage = useCouple((s) => s.addMessage);
  const [text, setText] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiGroup, setEmojiGroup] = useState<typeof COUPLE_EMOJI_GROUPS[number]["id"]>("sweet");
  const composer = useRef<HTMLDivElement>(null);
  const chatInput = useRef<HTMLInputElement>(null);
  const emojiToggle = useRef<HTMLButtonElement>(null);
  const selection = useRef({start:0,end:0});
  const pendingCaret = useRef<number | null>(null);
  const group = COUPLE_EMOJI_GROUPS.find(item => item.id === emojiGroup) ?? COUPLE_EMOJI_GROUPS[0];

  function rememberSelection() {
    const input = chatInput.current;
    if (input) selection.current = { start:input.selectionStart ?? text.length, end:input.selectionEnd ?? text.length };
  }

  function insertEmoji(emoji: string) {
    const result = insertEmojiAtSelection(text, selection.current.start, selection.current.end, emoji);
    selection.current = {start:result.caret,end:result.caret};
    pendingCaret.current = result.caret;
    setText(result.text);
  }

  useEffect(() => {
    if(pendingCaret.current !== null && chatInput.current) {
      chatInput.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
      pendingCaret.current = null;
    }
  }, [text]);

  useEffect(() => {
    if (!emojiOpen) return;
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !composer.current?.contains(event.target)) setEmojiOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setEmojiOpen(false);
        emojiToggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown",onOutside);
    document.addEventListener("keydown",onEscape);
    return () => {
      document.removeEventListener("pointerdown",onOutside);
      document.removeEventListener("keydown",onEscape);
    };
  },[emojiOpen]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || !connected || queueFull || t.length>CHAT_MAX_LENGTH) return;
    const msg = { id: newId(), from: profile.id, text: t, at: Date.now(), delivery:"pending" as const };
    try { addMessage(msg); } catch { return; }
    send({ kind: "chat", msg });
    setText("");
    selection.current = {start:0,end:0};
    pendingCaret.current = null;
    setEmojiOpen(false);
  }

  return (
    <div className="interior-chat mt-6 flex min-h-0 flex-1 flex-col">
      <div className="interior-chat-messages flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <section className="interior-chat-empty text-center">
            <img src="/atelier/chat-bubbles.webp" alt="" className="interior-chat-art" />
            <h2>No messages yet</h2>
            <p>Verify your partner, then send a message. Pending messages retry when you reconnect.</p>
            <div className="interior-heart-divider" aria-hidden="true"><Heart className="size-5" /></div>
          </section>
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
                <span className="break-words">{m.text}</span>
                {mine && m.delivery && <span className="block text-[0.65rem] opacity-75" aria-label={m.delivery==="delivered"?"Delivered to partner":"Pending delivery"}>{m.delivery==="delivered"?"Delivered ✓":"Pending · retries on reconnect"}</span>}
              </div>
            </div>
          );
        })}
      </div>
      {queueFull && <p role="status" className="text-xs text-muted">Waiting for earlier messages to deliver. Keep the room open.</p>}
      <div ref={composer} className="couple-chat-tools">
        {emojiOpen && (
          <section id="chat-emoji-picker" className="couple-emoji-picker" aria-label="Couple emoji picker">
            <header className="couple-emoji-heading">
              <span><Heart aria-hidden="true" /> Little love language</span>
              <button type="button" className="couple-emoji-close" aria-label="Close emoji picker" onClick={() => {setEmojiOpen(false);emojiToggle.current?.focus();}}><X aria-hidden="true" /></button>
            </header>
            <div className="couple-emoji-categories" role="group" aria-label="Emoji categories">
              {COUPLE_EMOJI_GROUPS.map(item => (
                <button key={item.id} type="button" aria-pressed={emojiGroup === item.id}
                  onClick={() => setEmojiGroup(item.id)}><span aria-hidden="true">{item.icon}</span>{item.label}</button>
              ))}
            </div>
            <div className="couple-emoji-grid" role="group" aria-label={group.label + " emoji"}>
              {group.emojis.map(([symbol,label])=>(
                <button key={label} type="button" aria-label={"Insert "+label} title={label} onClick={()=>insertEmoji(symbol)}>{symbol}</button>
              ))}
            </div>
            <div className="couple-emoji-signatures" role="group" aria-label="Signature emoji combinations">
              {COUPLE_EMOJI_SIGNATURES.map(([symbol,label])=>(
                <button key={label} type="button" aria-label={"Insert "+label} title={label} onClick={()=>insertEmoji(symbol)}>{symbol}</button>
              ))}
            </div>
            <p className="couple-emoji-hint">Tap to add. Send only when you're ready.</p>
          </section>
        )}
        <form onSubmit={submit} className="interior-chat-composer mt-3 flex gap-2">
          <div className="interior-chat-field flex min-w-0 flex-1 items-center gap-2">
            <button ref={emojiToggle} type="button" className="couple-emoji-toggle" aria-label="Emoji picker"
              aria-expanded={emojiOpen} aria-controls="chat-emoji-picker"
              onClick={() => {rememberSelection();setEmojiOpen(value=>!value);}}>
              <Smile aria-hidden="true" />
            </button>
            <input
              ref={chatInput}
              aria-label="Write to them"
              maxLength={CHAT_MAX_LENGTH}
              value={text}
              onChange={(e) => {setText(e.target.value);selection.current={start:e.target.selectionStart??e.target.value.length,end:e.target.selectionEnd??e.target.value.length};}}
              onSelect={rememberSelection}
              onClick={rememberSelection}
              onKeyUp={rememberSelection}
              placeholder="Write to them…"
              className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-raised px-4 text-sm text-fg placeholder:text-subtle outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
          </div>
          <Button type="submit" size="icon" className="interior-chat-send shrink-0" disabled={!text.trim() || !connected || queueFull || text.length>CHAT_MAX_LENGTH} aria-label="Send">
            <Send className="size-4" />
          </Button>
        </form>
      </div>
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
    <div className="interior-notes mt-6 flex flex-1 flex-col gap-4">
      <form onSubmit={submit} className="interior-notes-form premiere-notes-form midnight-card">
        <div className="premiere-note-heading">
          <BookOpen aria-hidden="true" />
          <div>
            <label htmlFor="note">Leave a note <span className="premiere-note-flourish" aria-hidden="true"><Heart /></span></label>
            <p>Something they can find later.</p>
          </div>
        </div>
        <div className="premiere-note-field">
          <textarea
            id="note"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="Write a note..."
            className="w-full resize-none rounded-xl border border-line bg-raised px-3 py-2 text-sm text-fg placeholder:text-subtle outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          />
          <Pencil className="premiere-note-pencil" aria-hidden="true" />
        </div>
        <Button type="submit" size="md" className="midnight-save-button premiere-note-pin w-full" disabled={!text.trim()}>
          <Pin aria-hidden="true" /> Pin note
        </Button>
      </form>
      <ul className="space-y-3">
        {notes.length === 0 && <li className="interior-empty-state premiere-notes-empty midnight-card text-center"><div className="premiere-empty-copy"><BookOpen className="mx-auto text-gold" aria-hidden="true" /><p className="font-display">No notes pinned yet</p><p>Notes you both pin stay in this room.</p></div></li>}
        {notes.map((n) => (
          <li key={n.id} className="premiere-pinned-note rounded-2xl border border-line bg-surface p-4">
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
