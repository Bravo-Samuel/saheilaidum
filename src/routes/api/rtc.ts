import { createFileRoute } from "@tanstack/react-router";
import { handleMemorySignaling } from "@/lib/multiplayer/signaling-memory";

const handle = async ({ request }: { request: Request }) => {
  if (process.env.DATABASE_URL) {
    const { handleSignaling } = await import("@/lib/multiplayer/signaling.server");
    return handleSignaling(request);
  }
  return handleMemorySignaling(request);
};

export const Route = createFileRoute("/api/rtc")({
  server: { handlers: { GET: handle, POST: handle } },
});
