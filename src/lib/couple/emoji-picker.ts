export const COUPLE_EMOJI_GROUPS = [
  { id: "sweet", label: "Sweet", icon: "💗", emojis: [
    ["💗","Growing heart"],["💕","Two hearts"],["🥰","Feeling loved"],["😘","Kiss"],["🫶","Heart hands"],["🌹","Rose"],["💌","Love letter"],["💋","Kiss mark"],
    ["❤️","Red heart"],["🤍","White heart"],["🥹","Touched"],["🤗","Hug"],
  ] },
  { id: "flirt", label: "Flirty", icon: "😉", emojis: [
    ["😉","Wink"],["😏","Playful smile"],["❤️‍🔥","Heart on fire"],["🔥","Spark"],["🫦","Playful lips"],["🫠","Melting"],["🙈","Shy"],["😚","Sweet kiss"],
    ["🤭","Giggling"],["😍","Adoring"],["💘","Cupid heart"],["🖤","Black heart"],
  ] },
  { id: "night", label: "Date night", icon: "🌙", emojis: [
    ["🌙","Moonlight"],["✨","Sparkles"],["🕯️","Candlelight"],["🥂","Toast"],["🍫","Chocolate"],["💃","Dance"],["🎶","Music"],["🪩","Disco ball"],
    ["🍓","Strawberry"],["🌌","Night sky"],["🎀","Ribbon"],["🌺","Flower"],
  ] },
  { id: "mood", label: "Moods", icon: "🥹", emojis: [
    ["😂","Laugh"],["😌","Peaceful"],["😴","Sleepy"],["🥺","Pleading"],["😇","Angel"],["🤩","Excited"],["💭","Thinking of you"],["🫂","Embrace"],
    ["🥳","Celebrate"],["🙃","Silly"],["😮‍💨","Relieved"],["☀️","Good morning"],
  ] },
] as const;
export const COUPLE_EMOJI_SIGNATURES = [
  ["🌙💞✨","Moonlight together"],["💋❤️‍🔥","Spark and a kiss"],["🥂🌹","Date night"],["🫶♾️","Always together"],
] as const;
/** DOM input indices are UTF-16 offsets; do not split a surrogate pair or grapheme. */
export function insertEmojiAtSelection(text: string, start: number, end: number, emoji: string) {
  const clamp = (n:number) => Number.isFinite(n) ? Math.max(0, Math.min(text.length, Math.trunc(n))) : text.length;
  let first = clamp(Math.min(start,end)), last = clamp(Math.max(start,end));
  const boundaries = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(text), s=>s.index).concat(text.length)
    : Array.from(text).reduce<number[]>((a,c)=>{a.push(a[a.length-1]+c.length);return a},[0]);
  if (first===last) {
    first = last = boundaries.find(n=>n>=first) ?? text.length;
  } else {
    first = [...boundaries].reverse().find(n=>n<=first) ?? 0;
    last = boundaries.find(n=>n>=last) ?? text.length;
  }
  return { text: text.slice(0,first)+emoji+text.slice(last), caret: first+emoji.length };
}
