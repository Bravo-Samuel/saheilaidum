import { z } from "zod";
import type { PeerRow, RtcPollResponse, SignalRow } from "./p2p";

const ID = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const signalSchema = z.object({
  op: z.literal("signal"),
  room: ID,
  from: ID,
  to: ID,
  kind: z.enum(["offer", "answer", "ice"]),
  payload: z.unknown(),
});
const leaveSchema = z.object({ op: z.literal("leave"), room: ID, peer: ID });
const postSchema = z.discriminatedUnion("op", [signalSchema, leaveSchema]);

type Peer = { id: string; name: string; lastSeen: number };
type Sig = { id: number; to: string; from: string; kind: SignalRow["kind"]; payload: unknown; at: number };

const peers = new Map<string, Map<string, Peer>>();
const signals = new Map<string, Sig[]>();
let seq = 1;

const PEER_TTL = 30_000;
const SIGNAL_TTL = 60_000;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function prune() {
  const now = Date.now();
  for (const [room, map] of peers) {
    for (const [id, p] of map) if (now - p.lastSeen > PEER_TTL) map.delete(id);
    if (map.size === 0) peers.delete(room);
  }
  for (const [room, list] of signals) {
    const next = list.filter((s) => now - s.at < SIGNAL_TTL);
    if (next.length) signals.set(room, next);
    else signals.delete(room);
  }
}

export async function handleMemorySignaling(request: Request): Promise<Response> {
  try {
    if (request.method === "GET") {
      const url = new URL(request.url);
      const parsed = z
        .object({
          room: ID,
          peer: ID,
          name: z.string().max(64).default(""),
          since: z.coerce.number().int().min(0).default(0),
        })
        .safeParse({
          room: url.searchParams.get("room"),
          peer: url.searchParams.get("peer"),
          name: url.searchParams.get("name") ?? "",
          since: url.searchParams.get("since") ?? 0,
        });
      if (!parsed.success) return json({ error: "invalid query" }, 400);
      const { room, peer, name, since } = parsed.data;
      prune();
      let map = peers.get(room);
      if (!map) {
        map = new Map();
        peers.set(room, map);
      }
      map.set(peer, { id: peer, name, lastSeen: Date.now() });
      const roster: PeerRow[] = [...map.values()].map((p) => ({ id: p.id, name: p.name }));
      const inbox = (signals.get(room) ?? []).filter((s) => s.to === peer && s.id > since);
      const body: RtcPollResponse = {
        peers: roster,
        signals: inbox.map((s) => ({ id: s.id, from: s.from, kind: s.kind, payload: s.payload })),
      };
      return json(body);
    }
    if (request.method === "POST") {
      const body = await request.json();
      const parsed = postSchema.safeParse(body);
      if (!parsed.success) return json({ error: "invalid request" }, 400);
      const msg = parsed.data;
      if (msg.op === "signal") {
        const list = signals.get(msg.room) ?? [];
        list.push({
          id: seq++,
          to: msg.to,
          from: msg.from,
          kind: msg.kind,
          payload: msg.payload,
          at: Date.now(),
        });
        signals.set(msg.room, list);
      } else {
        peers.get(msg.room)?.delete(msg.peer);
      }
      return json({ ok: true });
    }
    return json({ error: "method not allowed" }, 405);
  } catch (error) {
    console.error("[rtc] memory signaling error:", error);
    return json({ error: "signaling failed" }, 500);
  }
}
