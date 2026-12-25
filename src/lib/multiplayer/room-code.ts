/** Six-symbol invite codes are displayed and entered the same way on both phones. */
export const ROOM_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[\s-]/g, "");
}
export function isRoomCode(input: string): boolean {
  const code = normalizeRoomCode(input);
  return code.length === 6 && [...code].every(c => ROOM_CODE_ALPHABET.includes(c));
}
export type RoomAccess = { code: string; memberId: string; token: string; privateKey: JsonWebKey };
export type RoomOperation = "create" | "join";
export function roomError(status: number): string {
  if (status === 404 || status === 410) return "Room code not found or expired. Ask your partner to create a new room.";
  if (status === 409) return "This room is already paired. Ask your partner for a new room code.";
  if (status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (status === 503) return "Room connection service is unavailable. Your saved memories are unchanged.";
  return "Could not connect to the room. Check your internet and try again.";
}
