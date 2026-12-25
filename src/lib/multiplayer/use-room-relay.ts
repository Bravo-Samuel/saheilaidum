import { useEffect, useRef, useState, useCallback } from "react";
import type { RoomAccess } from "./room-code";
import { deriveRoomKey, encryptPacket, decryptPacket, roomSafetyCode, type RoomPublicKey, type EncryptedPacket } from "./room-crypto";
type Peer={id:string;name:string;publicKey:RoomPublicKey};
type Status="connecting"|"online"|"unavailable"|"denied";
type Inbox={id:number;from:string;kind:"packet";payload:EncryptedPacket};
export function useRoomRelay(access:RoomAccess,onData:(peer:string,data:unknown)=>void,onError:(message:string)=>void){
  const [status,setStatus]=useState<Status>("connecting");
  const [peer,setPeer]=useState<Peer|null>(null);
  const ready=useRef<{peer:Peer;key:CryptoKey}|null>(null);
  const [keyReady,setKeyReady]=useState(false);
  const [safetyCode,setSafetyCode]=useState("");
  const [verified,setVerified]=useState(false);
  const verifyRef=useRef(false);
  const safetyRef=useRef("");
  const verificationKey=`sahei-room-verified:${access.code}:${access.memberId}`;
  const confirmPartner=useCallback(()=>{
    const fingerprint=safetyRef.current;
    if(stopped.current || !fingerprint || !ready.current)return;
    try { localStorage.setItem(verificationKey,fingerprint); verifyRef.current=true; setVerified(true); }
    catch { onErrorRef.current("Verification could not be saved. Check your device storage."); }
  },[verificationKey]);
  const listener=useRef(onData);listener.current=onData;
  const onErrorRef=useRef(onError);onErrorRef.current=onError;
  const stopped=useRef(false);
  const lastSignal=useRef(Date.now());
  const cursorKey=`sahei-room-cursor:${access.code}:${access.memberId}`;
  const headers=useRef({authorization:`Bearer ${access.token}`});
  useEffect(()=>{
    let closed=false, timer:ReturnType<typeof setTimeout>|undefined, abort:AbortController|undefined;
    stopped.current=false;
    verifyRef.current=false;setVerified(false);setSafetyCode("");safetyRef.current="";
    let cursor=Number(localStorage.getItem(cursorKey)??0)||0;
    async function poll(){
      if(closed)return;
      abort=new AbortController();
      try{
        const res=await fetch("/api/rtc?"+new URLSearchParams({room:access.code,peer:access.memberId,since:String(cursor)}),{headers:headers.current,cache:"no-store",signal:AbortSignal.any([abort.signal,AbortSignal.timeout(12000)])});
        if(closed)return;
        if(res.status===401||res.status===403){
          stopped.current=true;ready.current=null;setPeer(null);setKeyReady(false);setStatus("denied");return;
        }
        if(!res.ok)throw Error("room poll failed");
        const reply=await res.json() as {peers:Peer[];signals:Inbox[]};
        if(closed)return;
        const peers=reply.peers.filter(p=>p.id!==access.memberId);
        if(peers.length===1){
          const other=peers[0];
          if(ready.current && (ready.current.peer.id!==other.id || JSON.stringify(ready.current.peer.publicKey)!==JSON.stringify(other.publicKey))) {
            stopped.current=true;ready.current=null;setPeer(null);setKeyReady(false);setStatus("denied");return;
          }
          if(!ready.current){
            const pinKey=cursorKey+":peer-key", pin=JSON.stringify([other.id,other.publicKey.kty,other.publicKey.crv,other.publicKey.x,other.publicKey.y]);
            const saved=localStorage.getItem(pinKey);
            if(saved && saved!==pin){stopped.current=true;setStatus("denied");return;}
            localStorage.setItem(pinKey,pin);
            const key=await deriveRoomKey(access.privateKey,other.publicKey,access.code,access.memberId,other.id);
            if(closed)return;
            const mine=access.privateKey;
            if(!mine.x || !mine.y)throw Error("missing local public key");
            const fingerprint=await roomSafetyCode(access.code,{id:access.memberId,key:{kty:"EC",crv:"P-256",x:mine.x,y:mine.y}},{id:other.id,key:other.publicKey});
            if(closed)return;
            ready.current={peer:other,key};
            safetyRef.current=fingerprint;setSafetyCode(fingerprint);
            verifyRef.current=localStorage.getItem(verificationKey)===fingerprint;setVerified(verifyRef.current);
          }
          lastSignal.current=Date.now();setPeer(other);setKeyReady(true);
        }else{setPeer(null);setKeyReady(false);}
        setStatus("online");
        for(const packet of reply.signals){
          if(closed)return;
          if(!ready.current || !verifyRef.current || !peers.length || packet.from!==ready.current.peer.id) break;
          try{
            const data=await decryptPacket(ready.current.key,access.code,packet.from,access.memberId,packet.payload);
            if(closed)return;listener.current(packet.from,data);
          }catch{/* invalid authentication tag or malformed content: drop, do not apply */}
          cursor=Math.max(cursor,packet.id);localStorage.setItem(cursorKey,String(cursor));
        }
      }catch{if(!closed){setStatus("unavailable");setPeer(null);setKeyReady(false);}}
      finally{if(!closed&&!stopped.current)timer=setTimeout(poll,2500);}
    }
    void poll();
    return ()=>{closed=true;stopped.current=true;abort?.abort();if(timer)clearTimeout(timer);ready.current=null;};
  },[access.code,access.memberId,access.token,cursorKey,verificationKey]);
  const send=useCallback(async(data:unknown,peerId:string,quiet=false)=>{
    const current=ready.current;
    if(stopped.current || !verifyRef.current || !current || current.peer.id!==peerId || Date.now()-lastSignal.current>15000){if(!quiet)onErrorRef.current("Partner is not connected. This item was saved only on your device.");return false;}
    try {
      const payload=await encryptPacket(current.key,access.code,access.memberId,peerId,data);
      const body=JSON.stringify({op:"signal",room:access.code,from:access.memberId,to:peerId,kind:"packet",payload});
      if(body.length>120000)throw Error("Packet too large");
      for(let attempt=0;attempt<2;attempt++){
        if(stopped.current)return false;
        try{
          const res=await fetch("/api/rtc",{method:"POST",headers:{...headers.current,"content-type":"application/json"},body,signal:AbortSignal.timeout(12000)});
          if(res.ok)return true;
          if(res.status===401||res.status===403){stopped.current=true;ready.current=null;setPeer(null);setKeyReady(false);setStatus("denied");break;}
        }catch{/* retry the same encrypted packet, deduplicated by nonce */}
      }
    }catch{/* fail visibly rather than claiming delivery */}
    if(!quiet)onErrorRef.current("Could not relay this item. It was saved only on your device.");return false;
  },[access.code,access.memberId]);
  return {status,peer,keyReady,safetyCode,verified,confirmPartner,send};
}
