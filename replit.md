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
- **Coming Soon**: Community, Hunts, Leaderboards, Store, Match Insight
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

## API Routes (all under /api)

- Auth: GET /auth/user, GET /login, GET /callback, GET /logout
- Users: GET/PATCH /users/me, POST /users/onboarding, POST /users/archetype-assessment
- Archetypes: GET /archetypes, GET /archetypes/:id
- Challenges: GET /challenges, GET /challenges/:id, GET /user-challenges, POST /user-challenges/:challengeId/complete
- Events: GET /events, GET /events/:id, POST /events/:id/log
- Progress: GET /progress
- Feature Interest: POST /feature-interest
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
