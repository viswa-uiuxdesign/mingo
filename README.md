# MinGo

**Discover. Connect. Plan.**

MinGo is a mobile application for iOS and Android built with React Native (Expo) + TypeScript and backed by Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions).

## Monorepo Structure

- `apps/mobile` — Expo SDK 58 + Expo Router + TypeScript mobile app
- `packages/shared` — Shared domain constants, TypeScript types, and Zod schemas (reusable by a future `apps/admin` Next.js panel)
- `supabase/` — Database migrations (schema, RLS policies, atomic RPCs), storage buckets, realtime config, and seed data

## MVP Decisions Applied

- **Platforms:** iOS & Android
- **Auth:** Phone/Email 6-digit OTP + Google Sign-In (iOS & Android) + Sign in with Apple (iOS only)
- **Cities:** Global / multi-city (manual city picker fallback if location permission is denied)
- **Budget field:** Excluded from MVP
- **ID verification / global min age:** Not required
- **Nearby feed:** List-only in MVP (map view in Phase 2)
- **Persistent group chat:** `chat_groups` are decoupled from individual `plans` so chats stay open after a plan ends and can spawn new plans in the same group
- **Moderation:** Admin Panel `reports` queue schema included from day 1 (Admin Panel UI deferred until scoped)
- **Navigation (Apple HIG):** 4 tabs (`Explore`, `Community`, `My Plans`, `Profile`) + separate labeled `Create` button opening the Hangout/Trip sheet

## Commands

```bash
# Run shared package unit tests
npm run test:shared

# Typecheck all workspaces
npm run typecheck

# Start mobile dev server
npm run mobile

# Lint mobile app
npm run lint
```

## Setup

Copy `.env.example` to `apps/mobile/.env` and fill in your Supabase URL & anon key when ready to connect live Auth, feeds, and Realtime chat.
