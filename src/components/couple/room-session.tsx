import { useEffect, useRef, type ReactNode } from "react";
import { useP2PRoom } from "@/lib/multiplayer/use-p2p-room";
import { roomIdFromCode } from "@/lib/couple/prompts";
import { useCouple, type ChatMsg, type Profile } from "@/lib/couple/store";

export type Wire =
  | { kind: "hello"; id: string; profile: Profile }
  | { kind: "chat"; msg: ChatMsg }
  | { kind: "note"; msg: ChatMsg }
  | { kind: "checkin"; day: string; from: string }
  | { kind: "answer"; day: string; from: string; text: string };


function isWire(v: unknown): v is Wire {
  if (!v || typeof v !== "object") return false;
  const k = (v as { kind?: unknown }).kind;
  return (
    k === "hello" || k === "chat" || k === "note" || k === "checkin" || k === "answer"
  );
}

export function applyWire(data: unknown) {
  if (!isWire(data)) return;
  const s = useCouple.getState();
  if (data.kind === "hello") s.setPartner(data.profile);
  else if (data.kind === "chat") s.addMessage(data.msg);
  else if (data.kind === "note") s.addNote(data.msg);
  else if (data.kind === "checkin") s.addCheckin(data.day, data.from);
  else if (data.kind === "answer") s.addAnswer(data.day, data.from, data.text);
}

export function RoomSession({
  code,
  profile,
  children,
}: {
  code: string;
  profile: Profile;
  children: (ctx: {
    connected: boolean;
    peerCount: number;
    send: (data: Wire) => void;
  }) => ReactNode;
}) {
  const room = roomIdFromCode(code);
  const p2p = useP2PRoom({ room, name: profile.name });
  const sendRef = useRef<(data: Wire) => void>(() => {});

  useEffect(() => {
    const ch = new BroadcastChannel(`saheil-${room}`);
    const onLocal = (ev: MessageEvent) => applyWire(ev.data);
    ch.addEventListener("message", onLocal);

    const send = (data: Wire) => {
      applyWire(data);
      try {
        ch.postMessage(data);
      } catch {
        /* ignore */
      }
      p2p.send(data);
    };
    sendRef.current = send;

    const unsub = p2p.onMessage((_from, data) => applyWire(data));

    return () => {
      ch.removeEventListener("message", onLocal);
      ch.close();
      unsub();
    };
  }, [p2p, room]);

  useEffect(() => {
    const hello: Wire = { kind: "hello", id: profile.id, profile };
    sendRef.current(hello);
    const t = window.setInterval(() => sendRef.current(hello), 4000);
    return () => window.clearInterval(t);
  }, [profile, p2p.peers.length]);

  const connected =
    p2p.peers.some((p) => p.connectionState === "connected") || p2p.peers.length > 0;

  return (
    <>
      {children({
        connected,
        peerCount: p2p.peers.length,
        send: (data) => sendRef.current(data),
      })}
    </>
  );
}
