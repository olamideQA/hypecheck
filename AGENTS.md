<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project Constitution & Strict Engineering Guardrails

This repository implements the **Fan Competition Platform** (Web App + Capacitor Android APK) strictly according to the consolidated PRD and `docs/DECISION_LOCK.md`. Every AI coding agent and developer must obey these rules without exception.

## 1. Zero Demo Data, Zero Mock Fallbacks
- **NEVER** create mock data modules (`mockData`, `MOCK_*`, `DUMMY_*`, `fakeLeaderboard`, `sampleBattles`, etc.) inside `src/`.
- **NEVER** fall back to fake/stub data inside `catch` blocks or when environment variables are missing. Missing required env vars must fail loudly.
- Empty database tables must render honest empty UI states.
- Launch battle questions (`>= 40` per side, `>= 80` total) live in validated, source-cited files under `content/` and enter the database via the real editorial/import pipeline—never hardcoded inside React components.
- Automated tests must isolate their fixtures inside test files or `profiles.is_test_account = true` rows cleaned up after runs.

## 2. Zero Useless Scope (PRD §3 Hard Wall)
Do **NOT** add:
- AI judges, AI-generated live scoring, voice/video rooms, or livestreaming
- Direct messages, fan clubs, social feeds, or user-created battles
- Multi-battle empty catalogues at launch (homepage spotlights published battle(s) cleanly)
- Cryptocurrency, betting, cash prizes, paid votes, or purchases affecting scores
- Subscriptions, ads, or political/religious rivalries at launch
- Claims that quiz scores objectively prove a player, artist, or team is universally superior

## 3. Security & Competitive Integrity Invariants
- **No Answer Key Leakage:** `correct_option` and `explanation` must NEVER be queried by `anon` clients, serialized into initial Server Component props, or returned in `GET` attempt/battle payloads before an answer is submitted or the attempt is completed.
- **No Client-Side Scoring or Limits:** Scoring (`10` pts correct, `0` pts incorrect, max `50`), daily 3-attempt limits (UTC stored, business-timezone bucketed), immutable side locking, and winner eligibility (`>= 30` eligible non-admin/non-test users per side) must execute inside PostgreSQL RPCs / verified server route handlers.
- **No Secret Leakage:** `SUPABASE_SERVICE_ROLE_KEY` must never enter `NEXT_PUBLIC_*`, `'use client'` files, or Capacitor APK bundles.
- **Verified Share Cards Only:** `/b/[slug]/result/[attemptId]` and `/api/og/result/[attemptId]` must read scores and sides strictly from PostgreSQL by `attemptId`, ignoring query-string score/side parameters.

## 4. Configurable Brand & Next.js 16 Rules
- Never hardcode the working brand name (`HypeCheck`) in `src/` outside `src/config/brand.ts`.
- Next.js `16.4.6` uses `src/proxy.ts` (not `middleware.ts`) and has `cacheComponents: true` enabled: request-time reads (`cookies()`, `headers()`, uncached DB reads) must sit inside `<Suspense>` or explicit `use cache` boundaries per `node_modules/next/dist/docs/`.

## 5. Mandatory Phase Gate
Before marking any task or phase complete, run and verify passing output for:
```bash
pnpm verify:strict && pnpm typecheck && pnpm lint
```
plus the current phase's unit/integration/E2E/APK tests. Never claim a check passed without running it after your final edit.
