import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { createRoomMembershipHandler } from "./room-membership.server.ts";
import { makeRoomKeys, deriveRoomKey, encryptPacket, decryptPacket } from "./room-crypto.ts";
import { isRoomCode, normalizeRoomCode } from "./room-code.ts";

test("two independent workers use one durable SQL store, not shared process memory", async () => {
  const pg=new PGlite(); await pg.waitReady;
  const sql={query:async (t:string,p?:unknown[])=>(await pg.query(t,p)).rows} as Sql;
  const a=createRoomMembershipHandler(async()=>sql), b=createRoomMembershipHandler(async()=>sql);
  type Handler=typeof a;
  const base="https://synthetic.invalid/api/rtc";
  async function post(h:Handler,body:unknown,token?:string) {
    const r=await h(new Request(base,{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)}));
    return {status:r.status,body:await r.json()};
  }
  async function poll(h:Handler,code:string,peer:string,token?:string,since=0) {
    const r=await h(new Request(base+"?"+new URLSearchParams({room:code,peer,since:String(since)}),{headers:token?{authorization:`Bearer ${token}`}:{}}));
    return {status:r.status,body:await r.json()};
  }
  try {
    const ownerKeys=await makeRoomKeys(), partnerKeys=await makeRoomKeys();
    const created=await post(a,{op:"create",memberId:"owner",name:"Synthetic owner",publicKey:ownerKeys.publicKey});
    assert.equal(created.status,201);const c=created.body.code,ta=created.body.token;
    assert.ok(isRoomCode(c)); assert.match(ta,/^[a-f0-9]{64}$/);
    assert.equal(normalizeRoomCode(c.slice(0,3)+"-"+c.slice(3).toLowerCase()),c);
    assert.equal((await post(b,{op:"join",code:"000000",memberId:"partner",name:"Synthetic partner",publicKey:partnerKeys.publicKey})).status,400);
    const [jan,jon]=await Promise.all([
      post(b,{op:"join",code:c.toLowerCase(),memberId:"partner",name:"Synthetic partner",publicKey:partnerKeys.publicKey}),
      post(a,{op:"join",code:c,memberId:"third",name:"Synthetic third",publicKey:partnerKeys.publicKey}),
    ]);
    assert.deepEqual([jan.status,jon.status].sort(),[200,409]);
    const winner=jan.status===200?{id:"partner",token:jan.body.token}:{id:"third",token:jon.body.token};
    const loser=jan.status===200?"third":"partner";
    assert.equal((await poll(a,c,"owner")).status,401);
    assert.equal((await poll(b,c,winner.id,ta)).status,403);
    assert.equal((await poll(b,c,loser,winner.token)).status,403);
    for(let i=0;i<4;i++){
      const first=await poll(i%2?a:b,c,"owner",ta),second=await poll(i%2?b:a,c,winner.id,winner.token);
      assert.equal(first.status,200);assert.equal(second.status,200);
      assert.deepEqual(first.body.peers.map((p:{id:string})=>p.id).sort(),["owner",winner.id].sort());
      assert.deepEqual(second.body.peers.map((p:{id:string})=>p.id).sort(),["owner",winner.id].sort());
    }
    const ak=await deriveRoomKey(ownerKeys.privateKey,partnerKeys.publicKey,c,"owner",winner.id);
    const bk=await deriveRoomKey(partnerKeys.privateKey,ownerKeys.publicKey,c,winner.id,"owner");
    const packet=await encryptPacket(ak,c,"owner",winner.id,{text:"synthetic secret"});
    const s={op:"signal",room:c,from:"owner",to:winner.id,kind:"packet",payload:packet};
    assert.equal((await post(a,s,winner.token)).status,403);
    assert.equal((await post(a,{...s,to:loser},ta)).status,403);
    assert.equal((await post(a,s,ta)).status,200);
    assert.equal((await post(a,s,ta)).status,200); // retry is deduplicated
    const received=await poll(b,c,winner.id,winner.token);
    assert.equal(received.body.signals.length,1);
    assert.deepEqual(await decryptPacket(bk,c,"owner",winner.id,received.body.signals[0].payload),{text:"synthetic secret"});
    assert.ok(!JSON.stringify((await pg.query("SELECT payload FROM sahei_room_private.sahei_signal_v2")).rows).includes("synthetic secret"));
    await assert.rejects(()=>decryptPacket(bk,c,winner.id,"owner",packet)); // wrong direction AAD
    await assert.rejects(()=>decryptPacket(bk,c,"owner",winner.id,{...packet,ciphertext:packet.ciphertext.replace(/^./,packet.ciphertext[0]==="A"?"B":"A")}));
    assert.equal((await poll(a,c,winner.id,winner.token,received.body.signals[0].id)).body.signals.length,0);
    assert.equal((await poll(b,c,"owner",ta)).body.signals.length,0);
    const reverse=await encryptPacket(bk,c,winner.id,"owner",{text:"reverse"});
    assert.equal((await post(b,{...s,from:winner.id,to:"owner",payload:reverse},winner.token)).status,200);
    assert.deepEqual(await decryptPacket(ak,c,winner.id,"owner",(await poll(a,c,"owner",ta)).body.signals[0].payload),{text:"reverse"});
    // Limits are durable and enforce across different workers.
    const signalBucket=createHash("sha256").update("signal:"+c+":owner").digest("hex");
    await pg.query("UPDATE sahei_room_private.sahei_invite_rate_v2 SET hits=120 WHERE bucket=$1",[signalBucket]);
    assert.equal((await post(b,s,ta)).status,429);
    await pg.query("UPDATE sahei_room_private.sahei_invite_rate_v2 SET window_start=now()-interval '2 minutes' WHERE bucket=$1",[signalBucket]);
    assert.equal((await post(a,s,ta)).status,200);
    const oversized=await a(new Request(base,{method:"POST",body:"x".repeat(120001)}));
    assert.equal(oversized.status,413);
    // Simulate stale peer without changing membership: roster recovers on authenticated poll.
    await pg.query("UPDATE sahei_room_private.sahei_room_v2 SET partner_seen=now()-interval '40 seconds' WHERE code=$1",[c]);
    assert.equal((await poll(a,c,"owner",ta)).body.peers.length,1);
    assert.equal((await poll(b,c,winner.id,winner.token)).body.peers.length,2);
    const recreated=createRoomMembershipHandler(async()=>sql);
    assert.equal((await poll(recreated,c,"owner",ta)).body.peers.length,2);
    assert.equal((await post(a,{op:"leave",room:c,peer:"owner"},winner.token)).status,403);
    assert.equal((await post(a,{op:"leave",room:c,peer:"owner"},ta)).status,200);
    assert.equal((await poll(b,c,winner.id,winner.token)).status,403);
    assert.equal((await pg.query("SELECT * FROM sahei_room_private.sahei_signal_v2 WHERE code=$1",[c])).rows.length,0);
    const expired=await post(a,{op:"create",name:"Expiry owner",memberId:"expiryowner",publicKey:ownerKeys.publicKey});
    assert.equal(expired.status,201);
    await pg.query("UPDATE sahei_room_private.sahei_room_v2 SET invite_until=now()-interval '1 minute' WHERE code=$1",[expired.body.code]);
    assert.equal((await post(b,{op:"join",code:expired.body.code,name:"Expiry joiner",memberId:"expiryjoiner",publicKey:partnerKeys.publicKey})).status,404);
    assert.equal((await post(b,{op:"join",code:"ZZZZZZ",name:"Wrong",memberId:"wrong",publicKey:partnerKeys.publicKey})).status,404);
    let capped=false;for(let i=0;i<10;i++){const r=await post(b,{op:"join",code:"ZZZZZZ",name:"Wrong",memberId:"wrong",publicKey:partnerKeys.publicKey});if(r.status===429){capped=true;break;}}
    assert.ok(capped);
  } finally {await pg.close();}
});

test("production schema is an explicit closed choice and isolated from stage", async()=>{
  const {roomSchemaForRuntime}=await import("./room-membership.server.ts");
  assert.equal(roomSchemaForRuntime(undefined,"production"),null);
  assert.equal(roomSchemaForRuntime("sahei_room_private","production"),null);
  assert.equal(roomSchemaForRuntime("sahei_room_prod_private","production"),"sahei_room_prod_private");
  assert.equal(roomSchemaForRuntime("sahei_room_prod_private","preview"),"sahei_room_prod_private");
  assert.equal(roomSchemaForRuntime(undefined,"preview"),"sahei_room_private");
  assert.equal(roomSchemaForRuntime("public","preview"),null);
  const pg=new PGlite();await pg.waitReady;
  const sql={query:async (t:string,p?:unknown[])=>(await pg.query(t,p)).rows} as Sql;
  try{
    const stage=createRoomMembershipHandler(async()=>sql,true,"sahei_room_private");
    const prod=createRoomMembershipHandler(async()=>sql,true,"sahei_room_prod_private");
    const keys=await makeRoomKeys();
    const createRequest=()=>new Request("https://synthetic.invalid/api/rtc",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({op:"create",memberId:"test-id",name:"Synthetic",publicKey:keys.publicKey})});
    const a=await stage(createRequest()),b=await prod(createRequest());assert.equal(a.status,201);assert.equal(b.status,201);
    const sa=await a.json(),sb=await b.json();
    const req=(code:string,token:string)=>new Request("https://synthetic.invalid/api/rtc?"+new URLSearchParams({room:code,peer:"test-id",since:"0"}),{headers:{authorization:"Bearer "+token}});
    assert.equal((await prod(req(sa.code,sa.token))).status,403);
    assert.equal((await stage(req(sb.code,sb.token))).status,403);
    assert.equal((await prod(req(sb.code,sb.token))).status,200);
    assert.equal((await stage(req(sa.code,sa.token))).status,200);
  }finally{await pg.close();}
});
