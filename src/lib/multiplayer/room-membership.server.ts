import { createHash, randomBytes, randomInt, createPublicKey } from "node:crypto";
import { z } from "zod";
import type { Sql } from "../db";
import { ROOM_CODE_ALPHABET, normalizeRoomCode, isRoomCode } from "./room-code.ts";

const ID = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const publicKey = z.object({kty:z.literal("EC"),crv:z.literal("P-256"),x:z.string().regex(/^[A-Za-z0-9_-]{43}$/),y:z.string().regex(/^[A-Za-z0-9_-]{43}$/)}).strict().refine(k=>{try{createPublicKey({key:k,format:"jwk"});return true;}catch{return false;}});
const create = z.object({ op: z.literal("create"), memberId: ID, name: z.string().trim().min(1).max(32), publicKey });
const join = z.object({ op: z.literal("join"), code: z.string().max(20), memberId: ID, name: z.string().trim().min(1).max(32), publicKey });
const signal = z.object({ op: z.literal("signal"), room: ID, from: ID, to: ID, kind: z.literal("packet"), payload: z.object({nonce:z.string().regex(/^[A-Za-z0-9+/]{16}$/),ciphertext:z.string().min(24).max(110000).regex(/^[A-Za-z0-9+/]+={0,2}$/)}).strict() });
const leave = z.object({ op: z.literal("leave"), room: ID, peer: ID });
const post = z.discriminatedUnion("op", [create, join, signal, leave]);
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const token = () => randomBytes(32).toString("hex");
const code = () => Array.from({length:6}, () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)]).join("");
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {status, headers:{"content-type":"application/json","cache-control":"no-store"}});
export const ROOM_SCHEMA_SQL = [
  "CREATE SCHEMA IF NOT EXISTS sahei_room_private",
  "REVOKE ALL ON SCHEMA sahei_room_private FROM PUBLIC",
  `CREATE TABLE IF NOT EXISTS sahei_room_private.sahei_room_v2 (
    code TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL, owner_name TEXT NOT NULL, owner_hash TEXT NOT NULL, owner_key JSONB NOT NULL,
    owner_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
    partner_id TEXT, partner_name TEXT, partner_hash TEXT, partner_key JSONB, partner_seen TIMESTAMPTZ,
    invite_until TIMESTAMPTZ NOT NULL DEFAULT now() + interval '10 minutes',
    closed BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS sahei_room_private.sahei_signal_v2 (
    id BIGSERIAL PRIMARY KEY, code TEXT NOT NULL REFERENCES sahei_room_private.sahei_room_v2(code) ON DELETE CASCADE,
    from_member TEXT NOT NULL, to_member TEXT NOT NULL, kind TEXT NOT NULL,
    payload JSONB NOT NULL, packet_nonce TEXT NOT NULL, UNIQUE(code,from_member,packet_nonce), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS sahei_signal_v2_inbox ON sahei_room_private.sahei_signal_v2(code,to_member,id)`,
  `CREATE TABLE IF NOT EXISTS sahei_room_private.sahei_invite_rate_v2 (
    bucket TEXT PRIMARY KEY, window_start TIMESTAMPTZ NOT NULL DEFAULT now(), hits INTEGER NOT NULL
  )`,
];

export type RoomSchema = "sahei_room_private" | "sahei_room_prod_private";
type RoomSql = Pick<Sql,"query">;

export function roomSchemaForRuntime(schema:string|undefined,vercelEnv:string|undefined):RoomSchema|null {
  const selected=schema?.trim();
  if(vercelEnv==="production")return selected==="sahei_room_prod_private"?selected:null;
  if(!selected || selected==="sahei_room_private")return "sahei_room_private";
  return selected==="sahei_room_prod_private"?selected:null;
}

type Membership = { owner_id:string; owner_name:string; partner_id:string|null; partner_name:string|null; owner_online:boolean; partner_online:boolean; owner_key:unknown; partner_key:unknown };
/** All workers share the supplied SQL store. No process-local membership or signals. */
export function createRoomMembershipHandler(getSql: () => Promise<Sql>, initializeSchema = true, schema:RoomSchema="sahei_room_private") {
  if(schema!=="sahei_room_private"&&schema!=="sahei_room_prod_private")throw Error("invalid private room schema");
  let initialized: Promise<void> | undefined;
  async function db() {
    const underlying=await getSql();
    // Only application-authored SQL templates are rewritten; user values stay bound.
    const sql:RoomSql={query:<T>(statement:string,params?:unknown[])=>underlying.query<T>(statement.replaceAll("sahei_room_private",schema),params)};
    if (!initializeSchema) return sql;
    initialized ??= (async () => { for (const statement of ROOM_SCHEMA_SQL) await sql.query(statement); })().catch(e => { initialized = undefined; throw e; });
    await initialized;
    return sql;
  }
  async function allowRate(sql:RoomSql, source:string, limit:number) {
    const bucket=hash(source);
    const [row] = await sql.query<{hits:number}>(`INSERT INTO sahei_room_private.sahei_invite_rate_v2 AS rate(bucket,hits) VALUES($1,1)
      ON CONFLICT(bucket) DO UPDATE SET
      hits=CASE WHEN rate.window_start < now()-interval '1 minute' THEN 1 ELSE rate.hits+1 END,
      window_start=CASE WHEN rate.window_start < now()-interval '1 minute' THEN now() ELSE rate.window_start END RETURNING hits`,[bucket]);
    return !!row && row.hits <= limit;
  }
  async function membership(sql: RoomSql, room: string, id: string, secret: string, touch: boolean) {
    const h = hash(secret);
    const condition = "code=$1 AND NOT closed AND ((owner_id=$2 AND owner_hash=$3) OR (partner_id=$2 AND partner_hash=$3))";
    const fields = "owner_id,owner_name,owner_key,partner_id,partner_name,partner_key, owner_seen > now()-interval '35 seconds' AS owner_online, COALESCE(partner_seen > now()-interval '35 seconds',false) AS partner_online";
    const rows = await sql.query<Membership>(touch ? `UPDATE sahei_room_private.sahei_room_v2 SET owner_seen=CASE WHEN owner_id=$2 THEN now() ELSE owner_seen END, partner_seen=CASE WHEN partner_id=$2 THEN now() ELSE partner_seen END WHERE ${condition} RETURNING ${fields}` : `SELECT ${fields} FROM sahei_room_private.sahei_room_v2 WHERE ${condition}`,[room,id,h]);
    return rows[0];
  }
  return async function handle(request: Request): Promise<Response> {
    try {
      const url = new URL(request.url);
      if (request.method === "POST") {
        // Same-origin browser use; don't permit cross-origin authenticated mutations.
        const origin = request.headers.get("origin");
        if (origin && origin !== url.origin) return json({error:"invalid origin"},403);
        if(Number(request.headers.get("content-length")||0)>120000)return json({error:"request too large"},413);
        // Bound bytes even for requests that omit or falsify Content-Length.
        const reader=request.body?.getReader();
        const decoder=new TextDecoder();let raw="",bytes=0;
        if(reader){
          try{while(true){const {done,value}=await reader.read();if(done)break;
            bytes+=value.byteLength;if(bytes>120000){await reader.cancel().catch(()=>{});return json({error:"request too large"},413);}
            raw+=decoder.decode(value,{stream:true});
          }raw+=decoder.decode();}finally{reader.releaseLock();}
        }
        let body: unknown; try { body=JSON.parse(raw); } catch { return json({error:"invalid JSON"},400); }
        const parsed = post.safeParse(body);
        if (!parsed.success) return json({error:"invalid request"},400);
        const op=parsed.data;
        const sql=await db();
        if (op.op==="create" || op.op==="join") {
          // Per-source and global invite budgets are shared across all serverless workers.
          const source=process.env.VERCEL==="1"?(request.headers.get("x-vercel-forwarded-for")||"unknown").slice(0,128):"local";
          if(!await allowRate(sql,"invite:source:"+source,12) || !await allowRate(sql,"invite:global",120))return json({error:"rate limited"},429);
          // Cleanup only expired invitations and temporary signaling. Paired rooms are retained.
          await sql.query("DELETE FROM sahei_room_private.sahei_room_v2 WHERE partner_id IS NULL AND invite_until < now()-interval '1 day'");
          await sql.query("DELETE FROM sahei_room_private.sahei_signal_v2 WHERE created_at < now()-interval '2 minutes'");
          await sql.query("DELETE FROM sahei_room_private.sahei_invite_rate_v2 WHERE window_start < now()-interval '1 day'");
          const secret=token();
          if (op.op==="create") {
            for(let i=0;i<8;i++) {
              const c=code();
              const rows=await sql.query("INSERT INTO sahei_room_private.sahei_room_v2(code,owner_id,owner_name,owner_hash,owner_key) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING RETURNING code",[c,op.memberId,op.name,hash(secret),JSON.stringify(op.publicKey)]);
              if(rows.length) return json({code:c,memberId:op.memberId,token:secret},201);
            }
            return json({error:"could not allocate room"},503);
          }
          const c=normalizeRoomCode(op.code);
          if(!isRoomCode(c)) return json({error:"invalid code"},400);
          // One atomic update: only one invite recipient can ever claim the second seat.
          const claimed=await sql.query("UPDATE sahei_room_private.sahei_room_v2 SET partner_id=$2,partner_name=$3,partner_hash=$4,partner_key=$5::jsonb,partner_seen=now() WHERE code=$1 AND NOT closed AND partner_id IS NULL AND owner_id<>$2 AND invite_until>now() RETURNING code",[c,op.memberId,op.name,hash(secret),JSON.stringify(op.publicKey)]);
          if(claimed.length) return json({code:c,memberId:op.memberId,token:secret});
          const [existing]=await sql.query<{partner_id:string|null;available:boolean}>("SELECT partner_id, NOT closed AND invite_until>now() AS available FROM sahei_room_private.sahei_room_v2 WHERE code=$1",[c]);
          return existing?.partner_id ? json({error:"room full"},409) : json({error:"room not found or expired"},404);
        }
        const secret=request.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
        const id=op.op==="signal"?op.from:op.peer;
        if(!secret) return json({error:"room credentials required"},401);
        const member=await membership(sql,op.room,id,secret,false);
        if(!member) return json({error:"room access denied"},403);
        if(op.op==="leave") {
          // Explicit leave closes the pair; closing the browser only stops polling.
          await sql.query("UPDATE sahei_room_private.sahei_room_v2 SET closed=true WHERE code=$1 AND ((owner_id=$2 AND owner_hash=$3) OR (partner_id=$2 AND partner_hash=$3))",[op.room,id,hash(secret)]);
          await sql.query("DELETE FROM sahei_room_private.sahei_signal_v2 WHERE code=$1",[op.room]);
          return json({ok:true});
        }
        const peer=member.owner_id===id?member.partner_id:member.owner_id;
        if(!peer || peer!==op.to) return json({error:"recipient not authorized"},403);
        // The dedicated rate rows are shared and atomic. Bound sustained encrypted payload volume.
        if(!await allowRate(sql,"signal:"+op.room+":"+id,120) || !await allowRate(sql,"signal:global",1200))return json({error:"rate limited"},429);
        const inserted=await sql.query(`INSERT INTO sahei_room_private.sahei_signal_v2(code,from_member,to_member,kind,payload,packet_nonce)
          SELECT code,$2,$3,$4,$5::jsonb,$7 FROM sahei_room_private.sahei_room_v2 WHERE code=$1 AND NOT closed
          AND ((owner_id=$2 AND owner_hash=$6 AND partner_id=$3) OR (partner_id=$2 AND partner_hash=$6 AND owner_id=$3)) ON CONFLICT(code,from_member,packet_nonce) DO NOTHING RETURNING id`,[op.room,id,peer,op.kind,JSON.stringify(op.payload),hash(secret),op.payload.nonce]);
        if(inserted.length)return json({ok:true});
        // A retry of an existing packet is idempotent. A closed-room race is not success.
        const existing=await sql.query(`SELECT s.id FROM sahei_room_private.sahei_signal_v2 s JOIN sahei_room_private.sahei_room_v2 r ON r.code=s.code
          WHERE s.code=$1 AND s.from_member=$2 AND s.to_member=$3 AND s.packet_nonce=$4 AND NOT r.closed`,[op.room,id,peer,op.payload.nonce]);
        return existing.length?json({ok:true}):json({error:"room access denied"},403);
      }
      if(request.method!=="GET") return json({error:"method not allowed"},405);
      const query=z.object({room:ID,peer:ID,since:z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).default(0)}).safeParse({room:url.searchParams.get("room"),peer:url.searchParams.get("peer"),since:url.searchParams.get("since")??0});
      // A malformed request never touches the durable database.
      if(!query.success || !isRoomCode(query.data.room)) return json({error:"invalid query"},400);
      const secret=request.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      if(!secret) return json({error:"room credentials required"},401);
      const sql=await db(), {room,peer,since}=query.data;
      const member=await membership(sql,room,peer,secret,true);
      if(!member) return json({error:"room access denied"},403);
      if(!await allowRate(sql,"poll:"+room+":"+peer,90))return json({error:"rate limited"},429);
      const peers=[{id:peer,name:member.owner_id===peer?member.owner_name:member.partner_name??"",publicKey:member.owner_id===peer?member.owner_key:member.partner_key}];
      const other=member.owner_id===peer?member.partner_id:member.owner_id;
      const online=member.owner_id===peer?member.partner_online:member.owner_online;
      if(other && online) peers.push({id:other,name:member.owner_id===peer?member.partner_name??"":member.owner_name,publicKey:member.owner_id===peer?member.partner_key:member.owner_key});
      const rows=await sql.query<{id:number|string;from_member:string;kind:string;payload:unknown}>(`SELECT id,from_member,kind,payload FROM sahei_room_private.sahei_signal_v2 WHERE code=$1 AND to_member=$2 AND id>$3 AND created_at>now()-interval '2 minutes' ORDER BY id LIMIT 200`,[room,peer,since]);
      if(since===0 || Math.random()<0.01) await sql.query("DELETE FROM sahei_room_private.sahei_signal_v2 WHERE created_at < now()-interval '2 minutes'");
      return json({peers,signals:rows.map(r=>({id:Number(r.id),from:r.from_member,kind:r.kind,payload:r.payload}))});
    } catch {
      // Do not log credentials, room codes or SDP payloads.
      return json({error:"room connection service unavailable"},503);
    }
  };
}
