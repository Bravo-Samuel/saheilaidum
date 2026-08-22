# Saheilaidum

A private room for two. No feed, no ads — a shared streak, a daily question, and a thread that stays on your devices.

## Use it

1. Open the site on both phones.
2. Enter the name they know you by.
3. One person creates a room; the other joins with the six-character code.
4. Check in, answer the daily question, chat, pin notes.

## Add to Home Screen

This is a web app, not a Play Store listing.

- **iPhone:** open in Safari → Share → Add to Home Screen
- **Android:** open in Chrome → menu → Install app

The in-chat preview cannot pin the icon. Use the published site in Safari or Chrome.

## Develop

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview
```

Requires Node 22+. Pairing uses WebRTC with a memory/BroadcastChannel fallback in preview.

## Privacy

Profiles, messages, notes, and streaks live in the browser on each device. There is no public feed and no ad SDK.
