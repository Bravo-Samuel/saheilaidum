# Saheilaidum — The Little Things

## Product goal

Make Saheilaidum feel like a warm shared place to return to, not a daily task list. The experience should work for both long-distance couples and couples who live near one another. Participation is optional; no feature should shame users for missing a day or losing a streak.

## Release approach

Ship the romantic experience as an additive feature set on a separate branch. Keep the existing room pairing, six-character room code, P2P session, profile, chat, pinned notes, check-ins, daily question, authentication and current privacy model unchanged.

### Phase 1 — Daily romance

- **Love Note of the Day:** a rotating prompt, short text message, and a shared daily note history.
- **Surprise Me:** send one small compliment, comfort message, playful challenge or tiny-date idea.
- **Today's Little Challenge:** a low-pressure daily activity with separate completion state for each partner.
- **Two-person questions:** choose a conversation starter and send it into the shared surprise stream.

### Phase 2 — Memories and affection

- **Memory Garden:** save a title, story, date and optional photo.
- **Open When letters:** seal a letter for a moment such as “when you miss me”, “when you need comfort”, a birthday or before the next meeting. The recipient explicitly opens it.
- Photos are resized and compressed in the browser before being stored or shared. The current implementation caps the JPEG payload at approximately 42 KB per memory image and retains up to 30 memories per device, keeping local storage and peer message size bounded.

### Phase 3 — Shared future

- **Special countdowns:** birthdays, anniversaries, next visits and other chosen dates.
- **Date Night Generator:** practical suggestions for a call, an evening together or the next in-person date.
- **Shared bucket list:** add small dreams and mark them as started/completed by either or both partners.

## Technical design

- Continue using the existing Zustand persist store and existing saheilaidum-v1 local-storage key. New fields are additive so old profiles can hydrate without a destructive migration.
- Keep feature records in the couple's local store; do not introduce a public feed, analytics tracker, third-party storage service or new backend database.
- Use the existing RoomSession wire channel for love notes, surprises, letters, letter-open receipts, memories, countdowns, bucket-list items, bucket-list toggles and daily challenge completions.
- All records have unique IDs so duplicate deliveries are ignored by the store.
- Bound collection sizes: love notes 60, surprises 40, letters 60, memories 30, countdowns 20, bucket-list items 100.
- Starting or joining a different room resets that room's romantic content, consistent with the existing behavior for chat and pinned notes. Leaving a room clears room-local data from that device, as before.
- Photo data is embedded only as a small compressed JPEG data URL in a memory record. A photo is transferred directly to the paired device when the P2P session can send it; no photo is uploaded to a public server.

## Important sync limitation

Saheilaidum is currently local-first and peer-to-peer. New items appear locally immediately and are sent to the other device when both devices are connected to the same room. This implementation does not add an offline message queue or cloud history service, so a message sent while the other device is offline is not guaranteed to arrive later. The existing chat and note behavior has the same limitation. A durable cross-device sync service would be a separately designed future project and would require an explicit privacy/security review.

## Acceptance checklist before production

- Existing profiles can open the new Together tab without re-entering their name or room code.
- Existing Home, Chat, Notes, pairing and daily answer flows remain available.
- New items are persisted across reloads on the same device.
- New items sync between two connected devices in one room.
- Photo uploads reject non-image files and oversized files, and compress before storage/send.
- Empty forms are disabled; text is length-limited; dates are constrained to today or later.
- Room leave and switching rooms clear new room-specific state.
- Production build succeeds, followed by a two-device smoke test for notes, letters, photo memories, countdowns and bucket-list toggles.

## Current implementation scope

The first feature release includes the Daily, Memories, Letters and Plans views under a new Together navigation item. The experience is additive and uses the existing Midnight Emerald Premium styling. A successful preview build and manual two-device smoke test are required before production release.
