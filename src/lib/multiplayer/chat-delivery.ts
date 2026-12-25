/** Only validated, authenticated partner chat envelopes are persisted and acknowledged. */
export type ChatEnvelope={id:string;from:string;text:string;at:number};
export const CHAT_MAX_LENGTH=2000;
export const CHAT_PENDING_LIMIT=50;
export function validateChat(value:unknown, expectedSender:string):value is ChatEnvelope{
  if(!value || typeof value!=="object")return false;
  const x=value as Partial<ChatEnvelope>;
  return typeof x.id==="string" && /^[A-Za-z0-9_-]{1,128}$/.test(x.id) &&
    x.from===expectedSender && typeof x.text==="string" && x.text.trim().length>0 &&
    x.text.length<=CHAT_MAX_LENGTH && typeof x.at==="number" && Number.isSafeInteger(x.at) && x.at>0;
}
export function chatEnvelope(m:ChatEnvelope):ChatEnvelope{
  return {id:m.id,from:m.from,text:m.text,at:m.at};
}
