# Saphira - AI Flirting & Dating Energy Coach

## Overview

pnpm workspace monorepo using TypeScript. Saphira is an AI-powered flirting and dating energy coach that helps users build confidence, discover their flirting archetype, complete daily challenges, find events, and get personalized AI coaching.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: Replit Auth (OpenID Connect with PKCE)
- **AI**: OpenAI via Replit AI Integrations proxy (gpt-4o-mini, SSE streaming)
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
│   ├── integrations-openai-ai-server/  # OpenAI server integration
│   └── integrations-openai-ai-react/   # OpenAI React integration
├── scripts/
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Key Features

- **5 Flirting Archetypes**: Playful Tease, Magnetic Listener, Bold Initiator, Romantic Adventurer, Charismatic Storyteller
- **5 AI Coach Modes**: Prep, Roleplay, Reflect, Date Idea, Text Help (SSE streaming)
- **Daily Challenges**: Confidence-building exercises with points and leveling
- **Dating Energy Score**: Gamified progress tracking (score, streak, level)
- **City-based Events**: Social practice events filtered by city
- **Coming Soon**: Community, Hunts, Leaderboards, Store, Match Insight
- **Admin Dashboard**: Stats, CRUD for challenges/events, user management

## Database Schema

- `users` - Auth + profile data (varchar ID from Replit Auth, name, city, archetype, onboarding status)
- `sessions` - Replit Auth sessions
- `archetypes` - 5 flirting archetype definitions
- `challenges` - Daily challenge definitions with category, difficulty, points
- `user_challenges` - User challenge completions
- `events` - City-based social events
- `user_progress` - Dating energy score, streak, level, total points
- `conversations` - AI coach conversation sessions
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
- Admin: GET /admin/stats, CRUD /admin/challenges, CRUD /admin/events, GET /admin/users

## Design

- Dark, mystical, feminine aesthetic with warm gradients (pink/purple/gold)
- Luxurious feel with sparkle effects and smooth animations
- PG-13 tone throughout - playful, warm, encouraging, never vulgar

## Dev Commands

- `pnpm --filter @workspace/db run push` — push schema to DB
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API client/Zod from OpenAPI
- `pnpm run typecheck` — typecheck all packages
