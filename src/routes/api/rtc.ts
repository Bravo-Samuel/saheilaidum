import { createFileRoute } from "@tanstack/react-router";
import { createRoomMembershipHandler, roomSchemaForRuntime } from "@/lib/multiplayer/room-membership.server";

const local = createRoomMembershipHandler(async () => (await import("@/lib/db")).getSql());
const sharedStage = createRoomMembershipHandler(async () => (await import("@/lib/multiplayer/room-db.server")).getRoomSql(), false,"sahei_room_private");
const sharedProd = createRoomMembershipHandler(async () => (await import("@/lib/multiplayer/room-db.server")).getRoomSql(), false,"sahei_room_prod_private");
const handle = async ({ request }: { request: Request }) => {
  // Separate server-only credentials; never silently substitute per-instance memory.
  if (process.env.SAHEI_ROOM_DATABASE_URL?.trim() && process.env.SAHEI_ROOM_DATABASE_CA?.trim()) {
    const selected=roomSchemaForRuntime(process.env.SAHEI_ROOM_SCHEMA,process.env.VERCEL_ENV);
    if(selected==="sahei_room_prod_private")return sharedProd(request);
    if(selected==="sahei_room_private")return sharedStage(request);
    return new Response(JSON.stringify({error:"Invalid private room service configuration"}),{status:503,headers:{"content-type":"application/json","cache-control":"no-store"}});
  }
  // Embedded DB is permitted for isolated local synthetic testing only.
  if (process.env.VERCEL !== "1" && process.env.SAHEI_ROOM_LOCAL_TEST === "1" && !process.env.DATABASE_URL?.trim()) return local(request);
  return new Response(JSON.stringify({ error: "Shared room service is not configured" }), {
    status: 503, headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
};

export const Route = createFileRoute("/api/rtc")({
  server: { handlers: { GET: handle, POST: handle } },
});
