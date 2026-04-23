# Saphira - Voice-First Dating Energy Coach

## Overview

pnpm workspace monorepo using TypeScript. Saphira is a voice-first flirting and dating energy coach that helps users build confidence, discover their flirting archetype, complete daily challenges, find events, and get personalized coaching. No "AI" branding — Saphira is presented as a personal coach by name.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: Replit Auth (OpenID Connect with PKCE)
- **Voice/AI**: OpenAI via Replit AI Integrations proxy (gpt-audio speech-to-speech, gpt-4o-mini text, SSE streaming), Agora Conversational AI Engine (real-time voice)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle for API), Vite (frontend)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server
│   └── saphira/            # React + Vite frontend (previewPath: "/")
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   ├── replit-auth-web/    # Replit Auth React hook (useAuth)
│   ├── integrations-openai-ai-server/  # OpenAI server integration (voice, TTS, text chat)
│   └── integrations-openai-ai-react/   # OpenAI React integration (audio playback, voice recorder)
├── scripts/
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Key Features

- **Voice-First Coach**: Speak to Saphira via mic, hear her voice back via PCM16 streaming, see live transcripts
- **5 Flirting Archetypes**: Playful Tease, Magnetic Listener, Bold Initiator, Romantic Adventurer, Charismatic Storyteller
- **5 Coach Modes**: Prep, Roleplay, Reflect, Date Idea, Text Help (voice or text, SSE streaming)
- **Daily Challenges**: Confidence-building exercises with points, leveling, and voice congratulations on completion
- **Dating Energy Score**: Gamified progress tracking (score, streak, level)
- **City-based Events**: Social practice events filtered by city
- **TTS Voice Touches**: Dashboard greeting, archetype reveal, challenge completion congrats
- **City Scavenger Hunts**: Curated multi-step IRL micro-missions per launch city (Coffee Shop Confidence, Bookstore Banter, Park Presence, Weekend Market Mingle). Users start a hunt, complete ordered steps with optional notes/photo URL, then earn Dating Energy + a badge + a Saphira voice congrats (TTS via `/api/openai/tts` SSE). 4 hunts × 8 cities seeded.
- **Coming Soon**: Community, Leaderboards, Store, Match Insight
- **Admin Dashboard**: Stats, CRUD for challenges/events, user management

## Voice Architecture

- **Coach page (Agora)**: Real-time voice conversation via Agora Conversational AI Engine. User speaks naturally, Agora handles turn-taking. Animated orb visual reacts to agent volume. Text fallback toggle. Session transcript persisted on end. Backend generates server-side channel names tied to conversation ownership.
- **Coach page (legacy)**: Voice-first with large mic button, audio recording via `useVoiceRecorder`, PCM16 playback via AudioWorklet (`audio-playback-processor`), live transcript display
- **Dashboard**: Auto-play TTS greeting on load via `useTTS` hook
- **Assessment**: Archetype result read aloud via TTS
- **Challenges**: Congratulatory voice line on challenge completion
- **Audio worklet**: `public/audio-playback-worklet.js` — registers `audio-playback-processor`, expects messages `{ type: "audio", samples: Float32Array }` at 24kHz sample rate
- **Voice endpoint**: `POST /api/openai/conversations/:id/voice-messages` — includes full Saphira system prompt, mode prompt, archetype context, and conversation history
- **TTS endpoint**: `POST /api/openai/tts` — converts text to PCM16 audio stream (max 2000 chars)
- **Audio size limit**: Voice messages capped at 5MB base64

## Database Schema

- `users` - Auth + profile data (varchar ID from Replit Auth, name, city, archetype, onboarding status)
- `sessions` - Replit Auth sessions
- `archetypes` - 5 flirting archetype definitions
- `challenges` - Daily challenge definitions with category, difficulty, points
- `user_challenges` - User challenge completions
- `events` - City-based social events
- `user_progress` - Dating energy score, streak, level, total points
- `conversations` - Coach conversation sessions (with mode column)
- `messages` - Individual messages in conversations
- `feature_interest` - Coming Soon feature interest registrations
- `admin_logs` - Admin action audit logs
- `coach_reports` - User-submitted reports about coach sessions

## API Routes (all under /api)

- Auth: GET /auth/user, GET /login, GET /callback, GET /logout
- Users: GET/PATCH /users/me, POST /users/onboarding, POST /users/archetype-assessment
- Archetypes: GET /archetypes, GET /archetypes/:id
- Challenges: GET /challenges, GET /challenges/:id, GET /user-challenges, POST /user-challenges/:challengeId/complete
- Events: GET /events, GET /events/:id, POST /events/:id/log
- Progress: GET /progress
- Feature Interest: POST /feature-interest
- Account: GET /account/export, POST /account/delete
- Reports: POST /reports/coach
- OpenAI Chat: GET/POST /openai/conversations, GET/DELETE /openai/conversations/:id, GET/POST /openai/conversations/:id/messages
- Voice: POST /openai/conversations/:id/voice-messages, POST /openai/tts
- Agora: POST /agora/token, POST /agora/agent/start, POST /agora/agent/stop
- Admin: GET /admin/stats, CRUD /admin/challenges, CRUD /admin/events, GET /admin/users

## Design

- Dark, mystical, feminine aesthetic with warm gradients (pink/purple/gold)
- Luxurious feel with sparkle effects and smooth animations
- PG-13 tone throughout - playful, warm, encouraging, never vulgar
- No "AI" branding anywhere — Saphira is referenced by name

## Dev Commands

- `pnpm --filter @workspace/db run push` — push schema to DB
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API client/Zod from OpenAPI
- `pnpm run typecheck` — typecheck all packages
- `pnpm test` — run every package's `test` script: api-server vitest, saphira vitest **and** Playwright E2E
- `pnpm --filter @workspace/saphira run test:unit` — saphira vitest only (skip Playwright)
- `pnpm --filter @workspace/saphira run test:e2e` — saphira Playwright only (boots Vite dev server)

## Testing

Phase 1b baseline test suite:

- **Backend** (`artifacts/api-server/tests/`, vitest + supertest):
  - `setup.ts` mocks the OpenAI integration (chat completions stream, moderation, audio) and seeds the DB once.
  - `helpers.ts` exposes `authedUser()` (creates a unique `test-…` user + a session row keyed by `sid` cookie) and `cleanupAll()` (cascades deletes by user id) — every test isolates its own data so suites can run in any order.
  - Coverage: auth/me 401 + 200, archetype assessment (most-frequent answer wins), challenge completion math (points/streak/level/score + idempotent re-completion), conversation create + SSE message append + cross-user 403, admin guard 401/403/200, account `DELETE` confirmation cascade, events listing (active/inactive/past filters, city filter, single by id, 404).
  - Vitest runs in a single fork so DB writes don't race.
- **Frontend** (`artifacts/saphira/src/__tests__/`, vitest + jsdom + Testing Library + MSW):
  - Assessment walks through five questions and calls the mutation with 1-indexed answers; renders the result screen on success.
  - Onboarding step-1/step-2 validation (Continue is gated on name+city, then on age verification).
  - Dashboard mounts against an MSW server (`handlers.ts` + `setupServer`) that intercepts `/api/auth/user`, `/api/users/me`, `/api/progress`, `/api/challenges`, and `/api/archetypes/:id` — verifies the rendered name/score/level/archetype as well as the empty-challenges fallback.
  - `use-chat-stream` parses SSE `data:` chunks, ignores malformed JSON, surfaces fetch errors, and is a no-op for null conversation ids.
- **E2E** (`artifacts/saphira/e2e/`, Playwright + Chromium): `smoke.spec.ts` mocks every `/api/**` endpoint with `page.route()` (auth, users, progress, challenges, archetypes, notifications, openai conversations + SSE messages stream) and walks the full happy path — sign-in (mocked `/api/auth/user`) → 5-step Onboarding (name+city, age check, goal+struggle, energy slider, voice) → 5-question Assessment → Dashboard (welcome, progress, mission card) → Coach (switch to Text Mode, start session, send a message, assert the SSE mock received the user's content) → Challenges → mark a challenge complete → assert `POST /api/user-challenges/:id/complete` was invoked. Saphira's `pnpm test` runs vitest then Playwright; Chromium system deps (`glib`, `nss`, `gtk3`, `libgbm`, `libxcb`, etc.) are installed via Nix.

## Important Notes

- orval config: `useDates: false` — all dates stay as strings; DB Date objects serialized with `.toISOString()` in route handlers
- Audio worklet processor name: `audio-playback-processor` (NOT `audio-playback-worklet`)
- AudioContext sample rate: 24000 for PCM16 from gpt-audio
- `decodePCM16ToFloat32()` expects base64 string input, not Uint8Array
- Agora secrets: AGORA_APP_ID, AGORA_APP_CERTIFICATE, AGORA_API_KEY, AGORA_API_SECRET
- Agora token package (`agora-token`) is CommonJS — must use `import agoraToken from "agora-token"` with destructuring
- Agora channel names are server-generated from `conversationId + userId` for access control
- Frontend uses `agora-rtc-sdk-ng` for RTC channel management
- `beforeunload` handler sends `navigator.sendBeacon` to stop Agora agent on page close

## Production Hardening (Phase 1)

- **Env validation**: `lib/env.ts` fails fast at boot if `DATABASE_URL`, `REPL_ID`, or `LLM_PROXY_SECRET` are missing.
- **LLM_PROXY_SECRET**: Stable shared secret used to authenticate Agora's LLM proxy callbacks. Set via Replit Secrets pane (auto-set in dev).
- **Rate limits** (`middlewares/rateLimits.ts`, express-rate-limit v8): auth (30/15min), voice (30/min/user), chat (60/min/user), Agora (20/min/user), feature-interest (30/h), reports (20/h), account ops (10/h). Custom keys use the `ipKeyGenerator` helper for IPv6 safety.
- **Centralized errors** (`middlewares/errorHandler.ts`): `requestIdMiddleware` adds `X-Request-Id`, `HttpError` for typed errors, `errorHandler` returns JSON `{ error, requestId }` and pipes 5xx to Sentry.
- **Sentry**: Initialized in API (`lib/sentry.ts`) and frontend (`lib/monitoring.ts`) when `SENTRY_DSN` / `VITE_SENTRY_DSN` are set; safely no-ops otherwise.
- **PostHog**: Server (`lib/analytics.ts`) and client analytics; tracks `voice_session_started`, `voice_session_ended`, `account_deleted`. Requires `POSTHOG_API_KEY` / `VITE_POSTHOG_KEY`.
- **Content moderation** (`lib/moderation.ts`): OpenAI `omni-moderation-latest` checks every inbound user chat message and voice transcript; flagged content is blocked with a 400 and logged.
- **Agora sweeper** (`lib/agoraSweeper.ts`): Background interval stops idle agents (>10 min lastActivity) so abandoned sessions don't burn Agora credits.
- **Account export/delete**: `GET /api/account/export` streams JSON; `POST /api/account/delete` (typed `DELETE` confirmation) cascades across users, conversations, messages, user_challenges, user_progress, feature_interest, coach_reports, and clears sessions.
- **18+ age gate**: Onboarding enforces `ageVerified` (already present); links to `/terms` and `/privacy`.
- **Legal pages**: `/privacy` and `/terms` are public routes; linked from footer, Settings, and Onboarding.
- **Coach Report flow**: `<ReportButton>` component in Coach header posts `/api/reports/coach`.

### Deployment

Configured as a Reserved-VM style service in `artifacts/api-server/.replit-artifact/artifact.toml`:
- Build: `pnpm --filter @workspace/api-server run build` (esbuild → `dist/index.cjs`)
- Run: `node artifacts/api-server/dist/index.cjs`
- Health: `GET /api/healthz`

**Required production secrets** (set under the Deployments → Secrets pane):
- `DATABASE_URL`, `REPL_ID`, `SESSION_SECRET`, `LLM_PROXY_SECRET`
- `AGORA_APP_ID`, `AGORA_APP_CERTIFICATE`, `AGORA_API_KEY`, `AGORA_API_SECRET`
- `AI_INTEGRATIONS_OPENAI_BASE_URL`, `AI_INTEGRATIONS_OPENAI_API_KEY`, `ELEVENLABS_API_KEY`

**Optional production secrets** (enable monitoring / analytics):
- `SENTRY_DSN`, `POSTHOG_API_KEY`, `POSTHOG_HOST`
- Frontend build-time: `VITE_SENTRY_DSN`, `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`

To publish: open the Deploy pane → confirm secrets above → Publish. The API server is deployed via the registered API artifact; the Saphira frontend is served as a static build through the same artifact tree (Vite output).
