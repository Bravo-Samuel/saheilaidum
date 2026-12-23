import { DAILY_PROMPTS } from "@/lib/couple/prompts";

export const LOVE_NOTE_PROMPTS = [
  "A tiny thing you did that stayed with me…",
  "One reason I feel lucky to have you…",
  "A moment with you I would replay…",
  "Something I want us to do again…",
  "The way you make an ordinary day feel special…",
  "One thing I admire about the person you are…",
  "A little promise I want to keep…",
  "Something I wish I could tell you face to face…",
  "A detail about you I never want to forget…",
  "What I am looking forward to sharing with you…",
];

export const DAILY_CHALLENGES = [
  "Send a voice note saying one thing you appreciate about them.",
  "Share a photo of something that reminded you of them today.",
  "Tell each other about a tiny win from today.",
  "Make a two-song playlist: one song for each of you.",
  "Describe your perfect slow morning together.",
  "Send a compliment that has nothing to do with appearance.",
  "Choose one small thing you want to try together this month.",
  "Share a childhood memory you have not told before.",
  "Plan a five-minute phone-free moment together.",
  "Tell them one way they make your life lighter.",
  "Pick a meal you would love to cook together.",
  "Send a picture of the view where you are right now.",
  "Ask one curious question and listen to the whole answer.",
  "Write a one-sentence postcard from your day.",
];

export const SURPRISE_IDEAS = [
  { category: "compliment" as const, text: "A little reminder: you make my world gentler just by being in it. 💜" },
  { category: "comfort" as const, text: "Consider this a pocket-sized hug. Take a breath; I am cheering for you. 🤍" },
  { category: "playful" as const, text: "Tiny challenge: send me your most dramatic happy face. No explanation needed. ✨" },
  { category: "tiny-date" as const, text: "Surprise plan: let's each make a warm drink and share ten quiet minutes together. ☕" },
  { category: "compliment" as const, text: "I hope you know how much I admire the way you keep showing up. 🌙" },
  { category: "playful" as const, text: "Pick a number from 1 to 5. I have a compliment waiting for that number. 💌" },
  { category: "tiny-date" as const, text: "Let's have a tiny date: same song, same time, and a little thought for each other. 🎧" },
  { category: "comfort" as const, text: "You do not have to make today perfect. I am glad you are here. 🌿" },
];

export const DATE_NIGHT_IDEAS = [
  "Cook the same simple recipe together on a video call.",
  "Choose a film neither of you has seen and press play together.",
  "Take a virtual museum or city walk and choose your favourite stop.",
  "Make a two-person playlist and explain one song each.",
  "Order or prepare dessert and have a slow, no-rush catch-up.",
  "Play 20 questions, but keep every answer kind and curious.",
  "Plan a dream weekend with a pretend budget and real details.",
  "Have a stargazing call and find the same constellation.",
  "Draw each other in two minutes and reveal the results.",
  "Recreate your first conversation or favourite shared memory.",
  "Try a short online game and celebrate the funniest moment.",
  "Make a shared list of places to visit on your next day together.",
];

export const OPEN_WHEN_LABELS = {
  "miss-you": "Open when you miss me",
  "need-comfort": "Open when you need comfort",
  birthday: "Open on your birthday",
  "before-we-meet": "Open before we meet",
  custom: "Open when the moment feels right",
} as const;

export function loveNotePromptForDay(day: string): string {
  let n = 0;
  for (let i = 0; i < day.length; i++) n = (n * 31 + day.charCodeAt(i)) >>> 0;
  return LOVE_NOTE_PROMPTS[n % LOVE_NOTE_PROMPTS.length] ?? DAILY_PROMPTS[n % DAILY_PROMPTS.length] ?? "What do you love about us today?";
}

export function challengeForDay(day: string): string {
  let n = 0;
  for (let i = 0; i < day.length; i++) n = (n * 37 + day.charCodeAt(i)) >>> 0;
  return DAILY_CHALLENGES[n % DAILY_CHALLENGES.length] ?? "Share one kind thought with each other today.";
}
