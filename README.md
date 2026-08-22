# Saheilaidum

A private room for two. Profiles, a shared streak, a daily question, chat, and notes — stored on device.

## Features

- **Profile** — name you share with one person
- **Pair code** — create a room or join with a six-character code
- **Home** — streak, daily check-in, daily prompt
- **Chat** — simple thread on your device
- **Notes** — pinned notes for the room

No accounts, no ads, no backend required for the local experience.

## Stack

- React 19
- TypeScript
- Vite 8

## Scripts

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Design

Warm ink palette, Fraunces + Figtree, mobile-first column layout. Data persists in `localStorage` under `saheilaidum.v1`.

## Branch note

This `clean-spa` branch is a purified standalone SPA. The `main` branch may still contain the fuller Grok App Builder stack (P2P, auth scaffolding).
