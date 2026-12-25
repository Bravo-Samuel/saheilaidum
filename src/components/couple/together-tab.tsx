import { useMemo, useState, type FormEvent, type ChangeEvent } from "react";
import {
  CalendarDays,
  Camera,
  Check,
  Compass,
  Gift,
  Heart,
  Mail,
  MapPin,
  Plus,
  Send,
  Sparkles,
  Pencil,
  Target,
  Info,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { newId, questionPoolForProfiles, todayKey } from "@/lib/couple/prompts";
import {
  useCouple,
  type BucketListItem,
  type CountdownEvent,
  type MemoryEntry,
  type OpenWhenLetter,
  type OpenWhenTrigger,
  type Profile,
  type Surprise,
} from "@/lib/couple/store";
import { challengeForDay, DATE_NIGHT_IDEAS, LOVE_NOTE_PROMPTS, OPEN_WHEN_LABELS, SURPRISE_IDEAS } from "@/lib/couple/together-content";
import type { Wire } from "@/components/couple/room-session";
import { cn } from "@/lib/utils";

type TogetherSection = "daily" | "memories" | "letters" | "plans";


const INPUT_CLASS = "mt-2 h-12 w-full rounded-xl border border-line-strong bg-[#031d1b]/75 px-4 text-sm text-fg placeholder:text-fg/40 outline-none transition focus:border-lavender/70 focus:ring-2 focus:ring-lavender/20";
const TEXTAREA_CLASS = "mt-2 min-h-24 w-full resize-y rounded-xl border border-line-strong bg-[#031d1b]/75 px-4 py-3 text-sm leading-relaxed text-fg placeholder:text-fg/40 outline-none transition focus:border-lavender/70 focus:ring-2 focus:ring-lavender/20";

function dateLabel(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

function daysUntil(value: string) {
  const target = new Date(`${value}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
}

async function compressMemoryPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 12 * 1024 * 1024) throw new Error("Choose an image smaller than 12 MB.");

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();

    const createBlob = (maxSide: number, quality: number) =>
      new Promise<Blob>((resolve, reject) => {
        const ratio = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("This browser could not prepare the photo."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => blob ? resolve(blob) : reject(new Error("This photo could not be compressed.")),
          "image/jpeg",
          quality,
        );
      });

    let blob = await createBlob(480, 0.48);
    if (blob.size > 38_000) blob = await createBlob(360, 0.38);
    if (blob.size > 42_000) throw new Error("This photo is too detailed to share safely. Try a smaller image.");

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("This photo could not be read."));
      reader.readAsDataURL(blob);
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function TogetherTab({
  profile,
  partner,
  send,
}: {
  profile: Profile;
  partner: Profile | null;
  send: (data: Wire) => void;
}) {
  const [section, setSection] = useState<TogetherSection>("daily");
  const sections = [
    { id: "daily" as const, label: "Daily 💗", icon: Heart },
    { id: "memories" as const, label: "Memories 🌸", icon: Camera },
    { id: "letters" as const, label: "Letters 💌", icon: Mail },
    { id: "plans" as const, label: "Plans ✨", icon: CalendarDays },
  ];

  return (
    <div className="luminous-together mt-5 flex flex-1 flex-col gap-4 pb-4">
      <header className="space-y-2">
        <p className="midnight-card-label flex items-center gap-2"><Sparkles className="size-4 text-gold" /> The little things 💞</p>
        <h2 className="font-display text-4xl leading-tight text-fg">A little closer, every day.</h2>
        <p className="max-w-[42ch] text-sm leading-relaxed text-fg/65">
          Little notes, shared memories and plans for the next time you are together. 🌙
        </p>
      </header>

      <div className="luminous-subnav grid grid-cols-4 gap-1 rounded-2xl border border-line bg-[#062723]/80 p-1">
        {sections.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[0.68rem] font-medium transition",
              section === id ? "luminous-subnav-active bg-[linear-gradient(135deg,#a98bd2,#715897)] text-white shadow-lg" : "text-fg/60 hover:bg-white/5 hover:text-fg",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {section === "daily" && <DailyRomance profile={profile} partner={partner} send={send} />}
      {section === "memories" && <MemoryGarden profile={profile} send={send} />}
      {section === "letters" && <OpenWhenLetters profile={profile} partner={partner} send={send} />}
      {section === "plans" && <SharedPlans profile={profile} partner={partner} send={send} />}
    </div>
  );
}

function DailyRomance({ profile, partner, send }: { profile: Profile; partner: Profile | null; send: (data: Wire) => void }) {
  const day = todayKey();
  const loveNotes = useCouple((s) => s.loveNotes);
  const surprises = useCouple((s) => s.surprises);
  const challengeCompletions = useCouple((s) => s.challengeCompletions);
  const addLoveNote = useCouple((s) => s.addLoveNote);
  const addSurprise = useCouple((s) => s.addSurprise);
  const completeChallenge = useCouple((s) => s.completeChallenge);
  const [note, setNote] = useState("");
  const [surpriseText, setSurpriseText] = useState("");
  const [quizQuestion, setQuizQuestion] = useState("");
  const quizQuestions = useMemo(() => questionPoolForProfiles([profile, ...(partner ? [partner] : [])]), [profile, partner]);
  const prompt = useMemo(() => LOVE_NOTE_PROMPTS[
    [...day].reduce((sum, character) => sum + character.charCodeAt(0), 0) % LOVE_NOTE_PROMPTS.length
  ], [day]);
  const challenge = challengeForDay(day);
  const completed = challengeCompletions[day] ?? [];
  const todayNotes = loveNotes.filter((item) => new Date(item.at).toDateString() === new Date().toDateString());
  const latestSurprises = surprises.slice(0, 4);

  function saveLoveNote(event: FormEvent) {
    event.preventDefault();
    const text = note.trim();
    if (!text) return;
    const msg = { id: newId(), from: profile.id, text, at: Date.now() };
    addLoveNote(msg);
    send({ kind: "love-note", msg });
    setNote("");
  }

  function sendSurprise(item?: Surprise) {
    const idea = item ?? (() => {
      const picked = SURPRISE_IDEAS[Math.floor(Math.random() * SURPRISE_IDEAS.length)]!;
      return { ...picked, id: newId(), from: profile.id, at: Date.now() };
    })();
    const surprise = { ...idea, id: newId(), from: profile.id, at: Date.now() };
    addSurprise(surprise);
    send({ kind: "surprise", msg: surprise });
    setSurpriseText(surprise.text);
  }

  function markChallengeDone() {
    completeChallenge(day, profile.id);
    send({ kind: "challenge", day, from: profile.id });
  }

  function pickQuiz() {
    const question = quizQuestions[Math.floor(Math.random() * quizQuestions.length)]!;
    setQuizQuestion(question);
    const msg: Surprise = {
      id: newId(), from: profile.id, at: Date.now(), category: "playful",
      text: `A little couple question for us: ${question}`,
    };
    addSurprise(msg);
    send({ kind: "surprise", msg });
  }

  return (
    <>
      <section className="midnight-card midnight-question-card luminous-daily-note rounded-3xl p-5">
        <p className="midnight-card-label flex items-center gap-2"><Pencil className="size-4 text-gold" aria-hidden="true" /> Love note of the day 💌</p>
        <p className="mt-3 font-display text-2xl leading-snug text-fg">“{prompt}”</p>
        <form onSubmit={saveLoveNote} className="mt-4 space-y-3">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280}
            placeholder="Write something they can carry with them today…" className={TEXTAREA_CLASS} />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-fg/45">{note.length}/280</span>
            <Button type="submit" size="md" className="midnight-save-button" disabled={!note.trim()}>
              <Heart className="size-4" /> Send love 💗
            </Button>
          </div>
        </form>
        <div className="mt-4 space-y-3">
          {todayNotes.length === 0 ? (
            <p className="flex items-center gap-1.5 text-xs text-fg/50"><Info className="size-3.5" aria-hidden="true" /> Your notes for today will appear here.</p>
          ) : todayNotes.map((item) => (
            <article key={item.id} className="midnight-answer-box">
              <p className="text-xs font-semibold tracking-[0.12em] text-lavender uppercase">{item.from === profile.id ? "You sent" : partner?.name ?? "Your person"}</p>
              <p className="mt-2 text-sm leading-relaxed text-fg">{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="midnight-card luminous-surprise rounded-3xl p-5">
        <div className="flex items-center gap-2">
          <Gift className="size-5 text-gold" />
          <p className="midnight-card-label">Surprise me 🎁</p>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-fg/65">Send a tiny unexpected moment: a compliment, a playful dare or a little date idea.</p>
        {surpriseText && <p className="mt-4 rounded-2xl border border-lavender/30 bg-lavender/10 p-3 font-display text-lg leading-snug text-fg">“{surpriseText}”</p>}
        <Button type="button" className="midnight-save-button mt-4 w-full" onClick={() => sendSurprise()}>
          <Sparkles className="size-4" /> Send a little surprise ✨
        </Button>
        {latestSurprises.length > 0 && (
          <div className="mt-4 space-y-2">
            {latestSurprises.map((item) => (
              <div key={item.id} className="flex items-start gap-2 rounded-xl bg-black/15 p-3">
                <Heart className="mt-0.5 size-4 shrink-0 text-lavender" />
                <p className="text-sm leading-relaxed text-fg/80">{item.text}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="midnight-card luminous-challenge rounded-3xl p-5">
        <p className="midnight-card-label flex items-center gap-2"><Target className="size-4 text-gold" aria-hidden="true" /> Today's little challenge 🌷</p>
        <p className="mt-3 font-display text-2xl leading-snug text-fg">{challenge}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="text-xs text-fg/55">
            <p>{completed.length}/2 completed</p>
            <p className="mt-1">{profile.name}: {completed.includes(profile.id) ? "Done" : "Not yet"}{partner ? ` · ${partner.name}: ${completed.includes(partner.id) ? "Done" : "Not yet"}` : ""}</p>
            <progress className="luminous-progress" aria-label="Today's little challenge completion" max={2} value={Math.min(completed.length, 2)} />
          </div>
          <Button type="button" size="md" className="midnight-save-button" onClick={markChallengeDone} disabled={completed.includes(profile.id)}>
            <Check className="size-4" /> {completed.includes(profile.id) ? "Completed" : "I did it"}
          </Button>
        </div>
      </section>

      <section className="midnight-card luminous-question rounded-3xl p-5">
        <div className="flex items-center gap-2"><Compass className="size-5 text-gold" /><p className="midnight-card-label">A question for two 💭</p></div>
        <p className="mt-2 text-sm leading-relaxed text-fg/65">Pick a gentle question to make a little more room for each other. 🫶</p>
        {quizQuestion && <p className="mt-3 font-display text-xl leading-snug text-fg">“{quizQuestion}”</p>}
        <Button type="button" variant="ghost" className="mt-4 w-full border-line-strong text-fg" onClick={pickQuiz}><MessageCircle className="size-4" aria-hidden="true" /> Pick and send a question 💌</Button>
      </section>
    </>
  );
}

function MemoryGarden({ profile, send }: { profile: Profile; send: (data: Wire) => void }) {
  const memories = useCouple((s) => s.memories);
  const addMemory = useCouple((s) => s.addMemory);
  const [title, setTitle] = useState("");
  const [story, setStory] = useState("");
  const [photo, setPhoto] = useState<string | undefined>();
  const [photoName, setPhotoName] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState("");

  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setError("");
    try {
      const compressed = await compressMemoryPhoto(file);
      setPhoto(compressed);
      setPhotoName(file.name);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The photo could not be prepared.");
    } finally {
      setPhotoBusy(false);
      event.target.value = "";
    }
  }

  function saveMemory(event: FormEvent) {
    event.preventDefault();
    const heading = title.trim();
    const words = story.trim();
    if (!heading || !words || photoBusy) return;
    const memory: MemoryEntry = {
      id: newId(), from: profile.id, title: heading, story: words,
      day: todayKey(), at: Date.now(), ...(photo ? { photoDataUrl: photo } : {}),
    };
    addMemory(memory);
    send({ kind: "memory", memory });
    setTitle("");
    setStory("");
    setPhoto(undefined);
    setPhotoName("");
  }

  return (
    <>
      <section className="midnight-card interior-memory-form interior-form-card rounded-3xl p-5">
        <div className="flex items-center gap-2"><Camera className="size-5 text-gold" /><p className="midnight-card-label">Plant a memory 🌱</p></div>
        <form onSubmit={saveMemory} className="mt-3 space-y-3">
          <label className="block text-xs font-semibold text-fg/70">Memory title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={64} placeholder="Our rainy afternoon…" className={INPUT_CLASS} />
          </label>
          <label className="block text-xs font-semibold text-fg/70">What do you want to remember?
            <textarea value={story} onChange={(e) => setStory(e.target.value)} maxLength={700} rows={4} placeholder="Save the little details before they fade…" className={TEXTAREA_CLASS} />
          </label>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-lavender/40 bg-lavender/5 p-3 text-sm text-fg/75 hover:bg-lavender/10">
            <Camera className="size-5 text-lavender" />
            <span className="min-w-0 flex-1 truncate">{photoName || "Add a photo (optional)"}</span>
            <input type="file" accept="image/*" onChange={choosePhoto} className="sr-only" />
          </label>
          {photo && <img src={photo} alt="Memory preview" className="max-h-48 w-full rounded-xl object-cover" />}
          {photoBusy && <p className="text-xs text-fg/60">Preparing a small private photo…</p>}
          {error && <p role="alert" className="text-xs text-rose-200">{error}</p>}
          <p className="text-xs leading-relaxed text-fg/45">Photos are compressed before sharing and saved with this room on both devices when your partner is connected.</p>
          <Button type="submit" className="midnight-save-button w-full" disabled={!title.trim() || !story.trim() || photoBusy}><Plus className="size-4" /> Save memory</Button>
        </form>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between"><p className="midnight-card-label">Your memory garden 🌷</p><span className="text-xs text-fg/45">{memories.length}/30</span></div>
        {memories.length === 0 ? (
          <div className="interior-empty-state midnight-card rounded-3xl p-6 text-center">
            <Heart className="mx-auto size-7 text-lavender" />
            <p className="mt-3 font-display text-xl text-fg">A garden waiting to grow</p>
            <p className="mt-1 text-sm text-fg/55">Save your first small moment together.</p>
          </div>
        ) : memories.map((memory) => (
          <article key={memory.id} className="midnight-card overflow-hidden rounded-3xl">
            {memory.photoDataUrl && <img src={memory.photoDataUrl} alt={memory.title} className="max-h-64 w-full object-cover" loading="lazy" />}
            <div className="p-4">
              <p className="text-xs font-semibold tracking-[0.12em] text-gold uppercase">{dateLabel(memory.day)} · {memory.from === profile.id ? "You saved" : "Your person saved"}</p>
              <h3 className="mt-2 font-display text-2xl text-fg">{memory.title}</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-fg/75">{memory.story}</p>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}

function OpenWhenLetters({ profile, partner, send }: { profile: Profile; partner: Profile | null; send: (data: Wire) => void }) {
  const letters = useCouple((s) => s.letters);
  const addLetter = useCouple((s) => s.addLetter);
  const openLetter = useCouple((s) => s.openLetter);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [trigger, setTrigger] = useState<OpenWhenTrigger>("miss-you");
  const [openId, setOpenId] = useState<string | null>(null);

  function createLetter(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !body.trim()) return;
    const letter: OpenWhenLetter = {
      id: newId(), from: profile.id, title: title.trim(), body: body.trim(),
      trigger, createdAt: Date.now(), openedBy: [],
    };
    addLetter(letter);
    send({ kind: "letter", letter });
    setTitle("");
    setBody("");
  }

  function revealLetter(letter: OpenWhenLetter) {
    openLetter(letter.id, profile.id);
    send({ kind: "letter-open", id: letter.id, from: profile.id });
    setOpenId(openId === letter.id ? null : letter.id);
  }

  return (
    <>
      <section className="midnight-card interior-letter-form interior-form-card rounded-3xl p-5">
        <div className="flex items-center gap-2"><Mail className="size-5 text-gold" /><p className="midnight-card-label">Write an “Open When” letter 💌</p></div>
        <p className="mt-2 text-sm leading-relaxed text-fg/60">Leave words for a moment when your person might need them.</p>
        <form onSubmit={createLetter} className="mt-4 space-y-3">
          <label className="block text-xs font-semibold text-fg/70">Open when…
            <select value={trigger} onChange={(e) => setTrigger(e.target.value as OpenWhenTrigger)} className={INPUT_CLASS}>
              {Object.entries(OPEN_WHEN_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-fg/70">Letter title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={70} placeholder="A little note for your heart" className={INPUT_CLASS} />
          </label>
          <label className="block text-xs font-semibold text-fg/70">Your letter
            <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1800} rows={5} placeholder="Write as if you were right beside them…" className={TEXTAREA_CLASS} />
          </label>
          <Button type="submit" className="midnight-save-button w-full" disabled={!title.trim() || !body.trim()}><Mail className="size-4" /> Seal this letter</Button>
        </form>
      </section>

      <section className="space-y-3">
        <p className="midnight-card-label">Letters waiting for you 💗</p>
        {letters.length === 0 ? (
          <div className="interior-empty-state midnight-card rounded-3xl p-5 text-center">
            <Mail className="mx-auto size-7 text-lavender" />
            <p className="mt-2 font-display text-xl text-fg">No letters sealed yet</p>
            <p className="mt-1 text-sm text-fg/55">Write the first one for a future moment.</p>
          </div>
        ) : letters.map((letter) => {
          const mine = letter.from === profile.id;
          const opened = letter.openedBy.includes(profile.id);
          const openedByPartner = partner ? letter.openedBy.includes(partner.id) : false;
          const revealed = openId === letter.id && opened;
          return (
            <article key={letter.id} className="midnight-card rounded-3xl p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-lavender/40 bg-lavender/10 text-lavender"><Mail className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold tracking-[0.1em] text-lavender uppercase">{OPEN_WHEN_LABELS[letter.trigger]}</p>
                  <h3 className="mt-1 font-display text-xl text-fg">{letter.title}</h3>
                  <p className="mt-1 text-xs text-fg/45">{mine ? (openedByPartner ? "Your person has opened it" : "Sealed for your person") : (opened ? "Opened by you" : "A letter from your person")}</p>
                </div>
              </div>
              {mine ? (
                <p className="mt-3 text-xs text-fg/45">The letter stays sealed on your side until your person opens it.</p>
              ) : opened ? (
                <>
                  <Button type="button" variant="ghost" className="mt-3 w-full border-line-strong text-fg" onClick={() => setOpenId(revealed ? null : letter.id)}>
                    {revealed ? "Close letter" : "Read your letter"}
                  </Button>
                  {revealed && <div className="midnight-answer-box mt-3"><p className="whitespace-pre-wrap text-sm leading-relaxed text-fg">{letter.body}</p></div>}
                </>
              ) : (
                <Button type="button" className="midnight-save-button mt-3 w-full" onClick={() => revealLetter(letter)}>
                  <Heart className="size-4" /> Open this letter
                </Button>
              )}
            </article>
          );
        })}
      </section>
    </>
  );
}

function SharedPlans({ profile, partner, send }: { profile: Profile; partner: Profile | null; send: (data: Wire) => void }) {
  const quizQuestions = useMemo(() => questionPoolForProfiles([profile, ...(partner ? [partner] : [])]), [profile, partner]);
  const countdowns = useCouple((s) => s.countdowns);
  const bucketList = useCouple((s) => s.bucketList);
  const addCountdown = useCouple((s) => s.addCountdown);
  const addBucketItem = useCouple((s) => s.addBucketItem);
  const toggleBucketItem = useCouple((s) => s.toggleBucketItem);
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [bucketText, setBucketText] = useState("");
  const [dateIdea, setDateIdea] = useState("");
  const [quiz, setQuiz] = useState("");

  function saveCountdown(event: FormEvent) {
    event.preventDefault();
    if (!eventTitle.trim() || !eventDate) return;
    const item: CountdownEvent = { id: newId(), from: profile.id, title: eventTitle.trim(), date: eventDate, at: Date.now() };
    addCountdown(item);
    send({ kind: "countdown", event: item });
    setEventTitle("");
    setEventDate("");
  }

  function saveBucketItem(event: FormEvent) {
    event.preventDefault();
    if (!bucketText.trim()) return;
    const item: BucketListItem = { id: newId(), from: profile.id, text: bucketText.trim(), at: Date.now(), doneBy: [] };
    addBucketItem(item);
    send({ kind: "bucket", item });
    setBucketText("");
  }

  function chooseDateNight() {
    const idea = DATE_NIGHT_IDEAS[Math.floor(Math.random() * DATE_NIGHT_IDEAS.length)]!;
    setDateIdea(idea);
  }

  function shareDateNight() {
    if (!dateIdea) return;
    const surprise: Surprise = { id: newId(), from: profile.id, at: Date.now(), category: "tiny-date", text: `Our next date-night idea: ${dateIdea}` };
    useCouple.getState().addSurprise(surprise);
    send({ kind: "surprise", msg: surprise });
  }

  function pickQuiz() {
    const question = quizQuestions[Math.floor(Math.random() * quizQuestions.length)]!;
    setQuiz(question);
    const surprise: Surprise = { id: newId(), from: profile.id, at: Date.now(), category: "playful", text: `A little question for us: ${question}` };
    useCouple.getState().addSurprise(surprise);
    send({ kind: "surprise", msg: surprise });
  }

  const upcoming = [...countdowns].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      <section className="midnight-card interior-countdown-form interior-form-card rounded-3xl p-5">
        <div className="flex items-center gap-2"><CalendarDays className="size-5 text-gold" /><p className="midnight-card-label">Our special countdowns ⏳</p></div>
        <form onSubmit={saveCountdown} className="mt-4 grid grid-cols-1 gap-3">
          <label className="block text-xs font-semibold text-fg/70">What are we looking forward to?
            <input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} maxLength={60} placeholder="Our anniversary, next visit…" className={INPUT_CLASS} />
          </label>
          <label className="block text-xs font-semibold text-fg/70">The date
            <input type="date" value={eventDate} min={todayKey()} onChange={(e) => setEventDate(e.target.value)} className={INPUT_CLASS} />
          </label>
          <Button type="submit" className="midnight-save-button w-full" disabled={!eventTitle.trim() || !eventDate}><Plus className="size-4" /> Add countdown</Button>
        </form>
        <div className="mt-4 space-y-2">
          {upcoming.length === 0 ? <p className="text-sm text-fg/50">Add a date that gives you something lovely to look forward to.</p> : upcoming.map((item) => {
            const remaining = daysUntil(item.date);
            return (
              <div key={item.id} className="flex items-center gap-3 rounded-2xl border border-line bg-black/15 p-3">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-gold/30 bg-gold/10">
                  <span className="font-display text-xl text-gold">{Math.max(0, remaining)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-fg">{item.title}</p>
                  <p className="text-xs text-fg/50">{remaining < 0 ? "This date has passed" : remaining === 0 ? "Today is the day" : `${dateLabel(item.date)} · days to go`}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="midnight-card interior-date-card interior-small-card rounded-3xl p-5">
        <div className="flex items-center gap-2"><Compass className="size-5 text-gold" /><p className="midnight-card-label">Date night generator 🕯️</p></div>
        <p className="mt-2 text-sm leading-relaxed text-fg/60">A fresh idea for a call, a quiet evening or your next day together.</p>
        {dateIdea && <p className="mt-4 rounded-2xl border border-lavender/30 bg-lavender/10 p-4 font-display text-xl leading-snug text-fg">“{dateIdea}”</p>}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button type="button" variant="ghost" className="border-line-strong text-fg" onClick={chooseDateNight}>Surprise us</Button>
          <Button type="button" className="midnight-save-button" onClick={shareDateNight} disabled={!dateIdea}><Send className="size-4" /> Send idea</Button>
        </div>
      </section>

      <section className="midnight-card interior-bucket-card interior-small-card rounded-3xl p-5">
        <p className="midnight-card-label">Our little bucket list 🌠</p>
        <form onSubmit={saveBucketItem} className="mt-3 flex gap-2">
          <input value={bucketText} onChange={(e) => setBucketText(e.target.value)} maxLength={120} placeholder="One day, let's…" className="min-w-0 flex-1 rounded-xl border border-line-strong bg-[#031d1b]/75 px-3 py-3 text-sm text-fg placeholder:text-fg/40 outline-none focus:border-lavender/70" />
          <Button type="submit" size="icon" className="midnight-save-button shrink-0" disabled={!bucketText.trim()} aria-label="Add bucket list item"><Plus className="size-4" /></Button>
        </form>
        <div className="mt-4 space-y-2">
          {bucketList.length === 0 ? <p className="text-sm text-fg/50">Add dreams, tiny adventures and places to go together.</p> : bucketList.map((item) => (
            <button key={item.id} type="button" onClick={() => { toggleBucketItem(item.id, profile.id); send({ kind: "bucket-toggle", id: item.id, from: profile.id }); }} className="flex w-full items-start gap-3 rounded-xl bg-black/15 p-3 text-left">
              <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border", item.doneBy.length > 0 ? "border-lavender bg-lavender text-[#20152b]" : "border-fg/35 text-transparent")}><Check className="size-3" /></span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm", item.doneBy.length > 0 ? "text-fg/50 line-through" : "text-fg")}>{item.text}</span>
                <span className="mt-1 block text-[0.68rem] text-fg/40">{item.doneBy.length ? `Started by ${item.doneBy.length} of you` : "A dream waiting to happen"}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="midnight-card interior-quiz-card interior-small-card rounded-3xl p-5">
        <div className="flex items-center gap-2"><Sparkles className="size-5 text-gold" /><p className="midnight-card-label">Two-person quiz 💬</p></div>
        <p className="mt-2 text-sm text-fg/60">Choose a question and take turns answering it in chat.</p>
        {quiz && <p className="mt-3 font-display text-xl leading-snug text-fg">“{quiz}”</p>}
        <Button type="button" variant="ghost" className="mt-4 w-full border-line-strong text-fg" onClick={pickQuiz}>Pick and send a quiz question</Button>
      </section>
    </>
  );
}
