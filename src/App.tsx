import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  emptyState,
  loadState,
  makeCode,
  markFromName,
  newId,
  promptForDay,
  saveState,
  streakLength,
  todayKey,
  type CoupleState,
  type Message,
  type Profile,
} from "./lib/store";

type Tab = "home" | "chat" | "notes";

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<CoupleState>(emptyState);

  useEffect(() => {
    setState(loadState());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveState(state);
  }, [state, hydrated]);

  function patch(partial: Partial<CoupleState>) {
    setState((s) => ({ ...s, ...partial }));
  }

  if (!hydrated) {
    return (
      <div className="app-shell">
        <div className="app-body mt-auto stack">
          <div className="skeleton" style={{ height: 40, width: 160 }} />
          <div className="skeleton" style={{ height: 96, width: "100%" }} />
          <div className="skeleton" style={{ height: 48, width: "100%" }} />
        </div>
      </div>
    );
  }

  if (!state.profile) {
    return (
      <Landing
        onContinue={(name) => {
          const profile: Profile = {
            id: newId(),
            name: name.trim(),
            mark: markFromName(name),
          };
          patch({ profile });
        }}
      />
    );
  }

  if (!state.pairCode) {
    return (
      <PairGate
        profile={state.profile}
        onBack={() => patch({ profile: null })}
        onCreate={() => patch({ pairCode: makeCode(), partner: null })}
        onJoin={(code) =>
          patch({
            pairCode: code.trim().toUpperCase(),
            partner: null,
          })
        }
      />
    );
  }

  return (
    <Room
      state={state}
      onLeave={() =>
        patch({
          pairCode: null,
          partner: null,
          messages: [],
          notes: [],
          checkins: {},
          answers: {},
        })
      }
      onUpdate={patch}
      onMessage={(msg) => patch({ messages: [...state.messages, msg] })}
      onNote={(msg) => patch({ notes: [msg, ...state.notes] })}
      onCheckin={(day, from) => {
        const list = new Set(state.checkins[day] ?? []);
        list.add(from);
        patch({ checkins: { ...state.checkins, [day]: [...list] } });
      }}
      onAnswer={(day, from, text) => {
        const list = (state.answers[day] ?? []).filter((a) => a.from !== from);
        list.push({ from, text });
        patch({ answers: { ...state.answers, [day]: list } });
      }}
    />
  );
}

function Landing({ onContinue }: { onContinue: (name: string) => void }) {
  const [name, setName] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onContinue(name);
  }
  return (
    <div className="app-shell">
      <div className="app-body">
        <header className="pt-6">
          <p className="eyebrow">Private, for two</p>
          <h1 className="display-xl mt-4">Saheilaidum</h1>
          <p className="muted mt-4" style={{ maxWidth: "34ch" }}>
            A quiet room you share with one person. No feed. No ads. A streak, a
            daily question, and a thread that stays on your device.
          </p>
        </header>
        <div className="mt-auto stack-lg" style={{ paddingBottom: "0.5rem" }}>
          <div className="card">
            <p className="eyebrow" style={{ letterSpacing: "0.08em" }}>How it works</p>
            <ol className="steps">
              <li><span className="n">01</span>Write the name they know you by.</li>
              <li><span className="n">02</span>Create a room, or join with their code.</li>
              <li><span className="n">03</span>Open it on two phones — you meet in the middle.</li>
            </ol>
          </div>
          <form className="stack" onSubmit={submit}>
            <div className="field">
              <label htmlFor="name">Your name</label>
              <input
                id="name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={32}
                autoComplete="nickname"
                placeholder="What they call you"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
              Continue
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function PairGate({
  profile,
  onBack,
  onCreate,
  onJoin,
}: {
  profile: Profile;
  onBack: () => void;
  onCreate: () => void;
  onJoin: (code: string) => void;
}) {
  const [code, setCode] = useState("");
  return (
    <div className="app-shell">
      <div className="app-body">
        <button type="button" className="back" onClick={onBack}>
          ← {profile.name}
        </button>
        <h1 className="display-lg mt-10">Meet them here</h1>
        <p className="muted mt-3" style={{ maxWidth: "36ch" }}>
          One of you creates the room. The other types the six-character code.
        </p>
        <div className="mt-auto stack" style={{ paddingBottom: "0.5rem" }}>
          <button type="button" className="btn btn-primary" onClick={onCreate}>
            Create a room
          </button>
          <div className="card-sm">
            <div className="field">
              <label htmlFor="code">I have a code</label>
              <div className="row">
                <input
                  id="code"
                  className="input input-code flex-1"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  maxLength={8}
                  placeholder="e.g. 7K2M9Q"
                />
                <button
                  type="button"
                  className="btn btn-quiet shrink-0"
                  disabled={code.trim().length < 4}
                  onClick={() => onJoin(code)}
                >
                  Join
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Room({
  state,
  onLeave,
  onUpdate,
  onMessage,
  onNote,
  onCheckin,
  onAnswer,
}: {
  state: CoupleState;
  onLeave: () => void;
  onUpdate: (p: Partial<CoupleState>) => void;
  onMessage: (m: Message) => void;
  onNote: (m: Message) => void;
  onCheckin: (day: string, from: string) => void;
  onAnswer: (day: string, from: string, text: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("home");
  const profile = state.profile!;
  const partner = state.partner;
  return (
    <div className="app-shell">
      <div className="app-body">
        <header className="header-row">
          <div>
            <p className="eyebrow">Saheilaidum</p>
            <h1 className="display-md mt-2">
              {partner ? `${profile.mark} · ${partner.mark}` : profile.name}
            </h1>
            <p className="muted mt-2" style={{ fontSize: "0.75rem" }}>
              {partner ? "Room open" : "Waiting for them"}
            </p>
          </div>
          <button type="button" className="leave" onClick={onLeave}>
            Leave
          </button>
        </header>
        {tab === "home" && (
          <HomeTab
            state={state}
            onCheckin={onCheckin}
            onAnswer={onAnswer}
            onPartnerName={(name) =>
              onUpdate({
                partner: {
                  id: partner?.id ?? newId(),
                  name,
                  mark: markFromName(name),
                },
              })
            }
          />
        )}
        {tab === "chat" && (
          <ChatTab profile={profile} messages={state.messages} onSend={onMessage} />
        )}
        {tab === "notes" && (
          <NotesTab profile={profile} notes={state.notes} onPin={onNote} />
        )}
      </div>
      <nav className="tab-bar" aria-label="Main">
        {(["home", "chat", "notes"] as const).map((id) => (
          <button
            key={id}
            type="button"
            className={`tab${tab === id ? " active" : ""}`}
            onClick={() => setTab(id)}
          >
            {id[0].toUpperCase() + id.slice(1)}
          </button>
        ))}
      </nav>
    </div>
  );
}

function HomeTab({
  state,
  onCheckin,
  onAnswer,
  onPartnerName,
}: {
  state: CoupleState;
  onCheckin: (day: string, from: string) => void;
  onAnswer: (day: string, from: string, text: string) => void;
  onPartnerName: (name: string) => void;
}) {
  const profile = state.profile!;
  const partner = state.partner;
  const day = todayKey();
  const prompt = useMemo(() => promptForDay(day), [day]);
  const mine = (state.checkins[day] ?? []).includes(profile.id);
  const theirs = partner ? (state.checkins[day] ?? []).includes(partner.id) : false;
  const streak = streakLength(state.checkins, profile.id, partner?.id);
  const [copied, setCopied] = useState(false);
  const [answer, setAnswer] = useState("");
  const [partnerDraft, setPartnerDraft] = useState("");
  const myAnswer =
    (state.answers[day] ?? []).find((a) => a.from === profile.id)?.text ?? "";
  const theirAnswer = partner
    ? (state.answers[day] ?? []).find((a) => a.from === partner.id)?.text
    : undefined;

  async function copyCode() {
    if (!state.pairCode) return;
    try {
      await navigator.clipboard.writeText(state.pairCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  function submitAnswer(e: FormEvent) {
    e.preventDefault();
    const text = answer.trim();
    if (!text) return;
    onAnswer(day, profile.id, text);
    setAnswer("");
  }

  return (
    <div className="stack mt-8">
      <section className="card">
        <p className="eyebrow" style={{ letterSpacing: "0.08em" }}>Room code</p>
        <div className="row-between mt-2">
          <p className="code-mono">{state.pairCode}</p>
          <button type="button" className="btn btn-icon" onClick={copyCode} aria-label="Copy code">
            {copied ? "✓" : "⎘"}
          </button>
        </div>
        {!partner && (
          <p className="muted mt-3">
            Share this code. When they join, enter their name below so the room feels shared.
          </p>
        )}
      </section>

      {!partner && (
        <section className="card-sm">
          <div className="field">
            <label htmlFor="partner">Their name</label>
            <div className="row">
              <input
                id="partner"
                className="input flex-1"
                value={partnerDraft}
                onChange={(e) => setPartnerDraft(e.target.value)}
                maxLength={32}
                placeholder="Optional, for your side"
              />
              <button
                type="button"
                className="btn btn-quiet shrink-0"
                disabled={!partnerDraft.trim()}
                onClick={() => {
                  onPartnerName(partnerDraft.trim());
                  setPartnerDraft("");
                }}
              >
                Save
              </button>
            </div>
          </div>
        </section>
      )}

      <section className="grid-2">
        <div className="card-sm">
          <p className="muted" style={{ fontSize: "0.75rem" }}>Streak</p>
          <p className="stat-value">{streak}</p>
          <p className="muted mt-2" style={{ fontSize: "0.75rem" }}>days you arrived</p>
        </div>
        <div className="card-sm">
          <p className="muted" style={{ fontSize: "0.75rem" }}>Today</p>
          <p className="display-sm mt-2">
            {mine && theirs ? "Both here" : mine ? "You are in" : "Not yet"}
          </p>
          <button
            type="button"
            className="btn-link mt-3"
            disabled={mine}
            onClick={() => onCheckin(day, profile.id)}
          >
            {mine ? "Checked in" : "I am here"}
          </button>
        </div>
      </section>

      <section className="card">
        <p className="eyebrow" style={{ letterSpacing: "0.08em" }}>Today's question</p>
        <p className="display-sm mt-2" style={{ lineHeight: 1.35 }}>
          {prompt}
        </p>
        {myAnswer ? (
          <p className="mt-4" style={{ fontSize: "0.875rem" }}>You: {myAnswer}</p>
        ) : (
          <form className="stack mt-4" onSubmit={submitAnswer}>
            <textarea
              className="textarea"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={3}
              placeholder="A few words is enough"
            />
            <button type="submit" className="btn btn-primary" disabled={!answer.trim()}>
              Save
            </button>
          </form>
        )}
        {theirAnswer && (
          <p className="muted mt-3" style={{ fontSize: "0.875rem" }}>
            {partner?.name}: {theirAnswer}
          </p>
        )}
      </section>
    </div>
  );
}

function ChatTab({
  profile,
  messages,
  onSend,
}: {
  profile: Profile;
  messages: Message[];
  onSend: (m: Message) => void;
}) {
  const [text, setText] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    onSend({ id: newId(), from: profile.id, text: t, at: Date.now() });
    setText("");
  }
  return (
    <div className="app-body mt-6" style={{ gap: "0.75rem" }}>
      <div className="chat-list">
        {messages.length === 0 && (
          <p className="empty">No messages yet. This thread lives on your device.</p>
        )}
        {messages.map((m) => {
          const mine = m.from === profile.id;
          return (
            <div key={m.id} className={`bubble ${mine ? "mine" : "theirs"}`}>
              {m.text}
            </div>
          );
        })}
      </div>
      <form className="row" onSubmit={submit}>
        <input
          className="input flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write to them"
        />
        <button
          type="submit"
          className="btn btn-icon shrink-0"
          disabled={!text.trim()}
          aria-label="Send"
        >
          →
        </button>
      </form>
    </div>
  );
}

function NotesTab({
  profile,
  notes,
  onPin,
}: {
  profile: Profile;
  notes: Message[];
  onPin: (m: Message) => void;
}) {
  const [text, setText] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    onPin({ id: newId(), from: profile.id, text: t, at: Date.now() });
    setText("");
  }
  return (
    <div className="stack mt-6">
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="note">Leave a note</label>
          <textarea
            id="note"
            className="textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="Something they can find later"
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
          Pin note
        </button>
      </form>
      <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {notes.length === 0 && <p className="muted">Notes you pin stay in this room.</p>}
        {notes.map((n) => (
          <li key={n.id} className="note-item">
            <p style={{ fontSize: "0.875rem" }}>{n.text}</p>
            <p className="note-meta">
              {n.from === profile.id ? "You" : "Them"} ·{" "}
              {new Date(n.at).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
