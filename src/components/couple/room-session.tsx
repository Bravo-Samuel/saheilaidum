import { useEffect, useRef, useState, type ReactNode } from "react";
import type { RoomAccess } from "@/lib/multiplayer/room-code";
import { useRoomRelay } from "@/lib/multiplayer/use-room-relay";
import { chatEnvelope, validateChat } from "@/lib/multiplayer/chat-delivery";
import { todayKey } from "@/lib/couple/prompts";
import {
  useCouple,
  type BucketListItem,
  type ChatMsg,
  type CountdownEvent,
  type LoveNote,
  type MemoryEntry,
  type OpenWhenLetter,
  type Profile,
  type Surprise,
} from "@/lib/couple/store";

export type Wire =
  | { kind: "hello"; id: string; profile: Profile; day?: string; receivedFrom?: string }
  | { kind: "chat"; msg: ChatMsg }
  | { kind:"chat-ack"; from:string; id:string }
  | { kind: "note"; msg: ChatMsg }
  | { kind: "checkin"; day: string; from: string }
  | { kind: "answer"; day: string; from: string; text: string; question?: string }
  | { kind: "love-note"; msg: LoveNote }
  | { kind: "surprise"; msg: Surprise }
  | { kind: "letter"; letter: OpenWhenLetter }
  | { kind: "letter-open"; id: string; from: string }
  | { kind: "memory"; memory: MemoryEntry }
  | { kind: "countdown"; event: CountdownEvent }
  | { kind: "bucket"; item: BucketListItem }
  | { kind: "bucket-toggle"; id: string; from: string }
  | { kind: "challenge"; day: string; from: string };


function isWire(v: unknown): v is Wire {
  if (!v || typeof v !== "object") return false;
  const k = (v as { kind?: unknown }).kind;
  return (
    k === "hello" || k === "chat" || k === "chat-ack" || k === "note" || k === "checkin" || k === "answer" ||
    k === "love-note" || k === "surprise" || k === "letter" || k === "letter-open" ||
    k === "memory" || k === "countdown" || k === "bucket" || k === "bucket-toggle" ||
    k === "challenge"
  );
}

export function applyWire(data: unknown) {
  if (!isWire(data)) return;
  const s = useCouple.getState();
  if (data.kind === "hello") {
    if (!data.profile || data.profile.id !== data.id || data.id === s.profile?.id) return;
    if (s.partner && s.partner.id !== data.id) return;
    if (!s.partner || JSON.stringify(s.partner) !== JSON.stringify(data.profile)) s.setPartner(data.profile);
  }
  else if (data.kind === "chat") s.addMessage(data.msg);
  else if (data.kind === "chat-ack") s.acknowledgeChat(data.id);
  else if (data.kind === "note") s.addNote(data.msg);
  else if (data.kind === "checkin") s.addCheckin(data.day, data.from);
  else if (data.kind === "answer") s.addAnswer(data.day, data.from, data.text, data.question);
  else if (data.kind === "love-note") s.addLoveNote(data.msg);
  else if (data.kind === "surprise") s.addSurprise(data.msg);
  else if (data.kind === "letter") s.addLetter(data.letter);
  else if (data.kind === "letter-open") s.openLetter(data.id, data.from);
  else if (data.kind === "memory") s.addMemory(data.memory);
  else if (data.kind === "countdown") s.addCountdown(data.event);
  else if (data.kind === "bucket") s.addBucketItem(data.item);
  else if (data.kind === "bucket-toggle") s.toggleBucketItem(data.id, data.from);
  else if (data.kind === "challenge") s.completeChallenge(data.day, data.from);
}

export type RoomConnection = "connecting" | "waiting" | "verifying" | "finding" | "connected" | "unavailable" | "denied" | "legacy";

function senderId(data: Wire): string | undefined {
  switch (data.kind) {
    case "hello": return data.id;
    case "chat": case "note": case "love-note": case "surprise": return data.msg?.from;
    case "letter": return data.letter?.from;
    case "memory": return data.memory?.from;
    case "countdown": return data.event?.from;
    case "bucket": return data.item?.from;
    default: return data.from;
  }
}

export function RoomSession({
  code, profile, access, children,
}: {
  code: string;
  profile: Profile;
  access: RoomAccess;
  children: (ctx: { connected: boolean; peerCount: number; connection: RoomConnection; send: (data: Wire) => void; verification?:{code:string;confirm:()=>void}; }) => ReactNode;
}) {
  const partner = useCouple(s => s.partner);
  const [helloPeer,setHelloPeer]=useState<string|null>(null);
  const [deliveryError,setDeliveryError]=useState("");
  const relay = useRoomRelay(access,(peer,data)=>{
    const state=useCouple.getState();
    if(state.pairCode!==code || !isWire(data) || senderId(data)!==peer)return;
    if(data.kind==="hello"){
      if(!data.profile || data.profile.id!==peer || typeof data.profile.name!=="string" || typeof data.profile.mark!=="string")return;
      if(state.partner && state.partner.id!==peer)return;
    }else if(state.partner?.id!==peer)return;
    if(data.kind==="chat"){
      if(!validateChat(data.msg,peer))return;
      try {
        // Never persist an incoming delivery flag. Acknowledge only after local persistence.
        state.addMessage(chatEnvelope(data.msg));
        const saved=JSON.parse(localStorage.getItem("saheilaidum-v1")??"null");
        if(saved?.state?.pairCode===code && saved.state.messages?.some((m:ChatMsg)=>m.id===data.msg.id && m.from===peer && m.text===data.msg.text))
          void relayRef.current.send({kind:"chat-ack",id:data.msg.id,from:profile.id},peer,true);
      }catch{/* sender keeps the pending message and can retry */}
      return;
    }
    if(data.kind==="chat-ack"){
      if(typeof data.id!=="string")return;
      state.acknowledgeChat(data.id);return;
    }
    try{applyWire(data);}catch{return;}
    if(data.kind==="hello"){
      setHelloPeer(peer);
      const day=todayKey();
      if(data.day===day && data.receivedFrom!==profile.id){
        const mine=useCouple.getState().answers[day]?.find(a=>a.from===profile.id);
        if(mine)void relayRef.current.send({kind:"answer",day,from:profile.id,text:mine.text,question:mine.question},peer);
      }
    }
  },setDeliveryError);
  const relayRef=useRef(relay);relayRef.current=relay;
  const connected=relay.status==="online" && relay.keyReady && relay.verified && !!relay.peer && relay.peer.id===helloPeer && partner?.id===helloPeer;
  useEffect(()=>{if(!relay.peer || relay.status!=="online")setHelloPeer(null);},[relay.peer?.id,relay.status]);
  function send(data:Wire){
    const current=relayRef.current;
    const state=useCouple.getState();
    if(!current.peer || current.status!=="online" || !current.keyReady || !current.verified || state.pairCode!==code)return;
    if(data.kind!=="hello" && (!connected || state.partner?.id!==current.peer.id))return;
    // The persisted outbox owns chat retry; do not send another copy directly here.
    if(data.kind==="chat")return;
    void current.send(data,current.peer.id).then(ok=>{if(ok && data.kind!=="hello")setDeliveryError("");});
  }
  useEffect(()=>{
    function announce(){
      const state=useCouple.getState();
      if(state.pairCode!==code)return;
      const day=todayKey();
      const preferences=profile.questionPreferences;
      const sharedProfile:Profile=preferences?{...profile,questionPreferences:{...preferences,ageGroup:preferences.enabled&&preferences.ageAware?preferences.ageGroup:""}}:profile;
      const receivedFrom=state.answers[day]?.find(a=>a.from===state.partner?.id)?.from;
      send({kind:"hello",id:profile.id,profile:sharedProfile,day,receivedFrom});
    }
    announce();const t=window.setInterval(announce,4000);
    return ()=>window.clearInterval(t);
  },[profile,code,relay.peer?.id,relay.keyReady,relay.verified,relay.status]);
  useEffect(()=>{
    if(!connected)return;
    let active=true,busy=false;
    const pump=async()=>{
      if(!active||busy)return;
      const state=useCouple.getState(), current=relayRef.current;
      if(state.pairCode!==code||!current.peer||current.status!=="online"||!current.verified)return;
      busy=true;
      try{
        // Bound each batch. Pending messages survive a refresh and are retried until peer ACK.
        let saved;
        try{saved=JSON.parse(localStorage.getItem("saheilaidum-v1")??"null")?.state;}catch{return;}
        if(saved?.pairCode!==code || !Array.isArray(saved.messages))return;
        const pending=state.messages.filter(m=>m.from===profile.id&&m.delivery==="pending");
        const batch=pending.filter(m=>saved.messages.some((x:ChatMsg)=>x.id===m.id&&x.from===m.from&&x.text===m.text&&x.delivery==="pending")).slice(0,5);
        if(pending.length && !batch.length){setDeliveryError("Could not save pending chat on this device. Check available storage.");return;}
        for(const msg of batch){
          if(!active)break;
          await current.send({kind:"chat",msg:chatEnvelope(msg)},current.peer.id,true);
        }
      }finally{busy=false;}
    };
    void pump();const timer=window.setInterval(()=>void pump(),3000);
    return()=>{active=false;window.clearInterval(timer);};
  },[connected,code,profile.id]);
  const connection:RoomConnection=relay.status==="denied"?"denied":connected?"connected":relay.status==="unavailable"?"unavailable":relay.status==="connecting"?"connecting":relay.peer?(relay.verified?"finding":"verifying"):"waiting";
  return <>{deliveryError && <p role="alert" className="mx-auto max-w-[36ch] p-2 text-sm text-fg">{deliveryError}</p>}{children({connected,peerCount:relay.peer?1:0,connection,send,verification:connection==="verifying"&&relay.safetyCode?{code:relay.safetyCode,confirm:relay.confirmPartner}:undefined})}</>;
}
