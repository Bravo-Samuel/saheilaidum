import { useEffect, useRef, type ReactNode } from "react";
import { useP2PRoom } from "@/lib/multiplayer/use-p2p-room";
import { roomIdFromCode, todayKey } from "@/lib/couple/prompts";
import { useCouple, type ChatMsg, type Profile } from "@/lib/couple/store";

export type Wire =
  | { kind: "hello"; id: string; profile: Profile; day?: string; receivedFrom?: string }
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
  if (data.kind === "hello") {
    if (!data.profile || data.profile.id !== data.id || data.id === s.profile?.id) return;
    if (s.partner && s.partner.id !== data.id) return;
    if (!s.partner || s.partner.name !== data.profile.name) s.setPartner(data.profile);
  }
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
  const { send: sendPeer, onMessage } = p2p;
  const sendRef = useRef<(data: Wire) => void>(() => {});

  useEffect(() => {
    const ch = new BroadcastChannel(`saheil-${room}`);
    const onLocal = (ev: MessageEvent) => applyWire(ev.data);
    ch.addEventListener("message", onLocal);

    const send = (data: Wire) => {
      try {
        ch.postMessage(data);
      } catch {
        /* ignore */
      }
      sendPeer(data);
    };
    sendRef.current = send;

    const unsub = onMessage((peer, data) => {
      if (useCouple.getState().pairCode !== code) return;
      applyWire(data);
      if (!isWire(data) || data.kind !== "hello") return;
      // Only repair today's missing answer, directly to the paired peer.
      const state = useCouple.getState();
      const day = todayKey();
      if (data.day !== day || data.receivedFrom === profile.id ||
          !data.profile || data.profile.id !== data.id || data.id === profile.id ||
          state.partner?.id !== data.id || state.profile?.id !== profile.id) return;
      const mine = state.answers[day]?.find((a) => a.from === profile.id);
      if (mine) sendPeer({ kind: "answer", day, from: profile.id, text: mine.text }, peer);
    });

    return () => {
      ch.removeEventListener("message", onLocal);
      ch.close();
      unsub();
    };
  }, [sendPeer, onMessage, room, code, profile.id]);

  useEffect(() => {
    const announce = () => {
      const state = useCouple.getState();
      if (state.pairCode !== code) return;
      const day = todayKey();
      const receivedFrom = state.answers[day]?.find((a) => a.from === state.partner?.id)?.from;
      sendRef.current({ kind: "hello", id: profile.id, profile, day, receivedFrom });
    };
    announce();
    const t = window.setInterval(announce, 4000);
    window.addEventListener("pageshow", announce);
    document.addEventListener("visibilitychange", announce);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("pageshow", announce);
      document.removeEventListener("visibilitychange", announce);
    };
  }, [profile, code, p2p.peers.length]);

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
