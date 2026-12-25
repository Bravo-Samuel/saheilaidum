import { createFileRoute } from "@tanstack/react-router";
import { createRoomMembershipHandler } from "@/lib/multiplayer/room-membership.server";

const local = createRoomMembershipHandler(async () => (await import("@/lib/db")).getSql());
const shared = createRoomMembershipHandler(async () => (await import("@/lib/multiplayer/room-db.server")).getRoomSql(), false);
const handle = async ({ request }: { request: Request }) => {
  // Separate server-only credentials; never silently substitute per-instance memory.
  if (process.env.SAHEI_ROOM_DATABASE_URL?.trim() && process.env.SAHEI_ROOM_DATABASE_CA?.trim()) return shared(request);
  // Embedded DB is permitted for isolated local synthetic testing only.
  if (process.env.VERCEL !== "1" && process.env.SAHEI_ROOM_LOCAL_TEST === "1" && !process.env.DATABASE_URL?.trim()) return local(request);
  return new Response(JSON.stringify({ error: "Shared room service is not configured" }), {
    status: 503, headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
};

export const Route = createFileRoute("/api/rtc")({
  server: { handlers: { GET: handle, POST: handle } },
});
