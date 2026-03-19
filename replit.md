# Workspace

## APK Build Status (MysticChat)
All blockers resolved as of March 2026:
- TypeScript: 0 errors (fixed NotificationBehavior, COLORS.textMuted, deleted (tabs) boilerplate)
- expo-notifications: 0.32.16 (SDK 54 compatible, was 55.0.13)
- react-native-keyboard-controller: 1.18.5 (SDK 54 compatible, was 1.21.0)
- app.json: Android package `com.mysticchat.app`, versionCode 1, adaptiveIcon configured
- eas.json: created with development/preview/production build profiles

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /health` (full path: `/api/health`)
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — barrel re-export of all models
- `src/schema/<modelname>.ts` — table definitions with `drizzle-zod` insert schemas (no models definitions exist right now)
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

### `artifacts/mysticchat` (`@workspace/mysticchat`)

**MysticChat** — Dark-themed dual-portal psychic services mobile app.

- **Stack**: Expo SDK 54 + expo-router + Supabase (Auth/Postgres/RLS/Realtime) + Stripe PaymentSheet (stub) + Express API
- **Theme**: Deep purple `#0F0A1E` background, violet/gold accents
- **Port**: 21207

**Client Portal** (`app/(client)/`):
- `services/index.tsx` — Browse services, advisor FAAST status, free-reading banner
- `services/[id].tsx` — Service detail: question, express toggle, live pricing picker, booking
- `orders/index.tsx` — Order history list
- `orders/[id].tsx` — Order detail with realtime status + video delivery
- `messages/[orderId].tsx` — Threaded order messaging (realtime, inverted FlatList)
- `live-chat/connecting.tsx` — Waiting room with pulse animation + 2-min timeout
- `live-chat/[sessionId].tsx` — Live chat session with countdown timer (realtime)
- `checkout.tsx` — Stripe PaymentIntent creation stub
- `profile/index.tsx` — Client profile + free reading status

**Advisor Portal** (`app/(legacy)/`):
- `dashboard.tsx` — Order queue with filter tabs + realtime
- `orders/[id].tsx` — Order management (status transitions, video URL delivery, cancel)
- `messages/[orderId].tsx` — Re-exports client messages screen (role-aware)
- `live-chat/index.tsx` — Live session queue (accept/decline), FAAST-gated
- `live-chat/[sessionId].tsx` — Advisor chat session with end-session control
- `profile.tsx` — Advisor profile + FAAST availability toggle

**Shared infrastructure**:
- `context/AuthContext.tsx` — Supabase auth + profile fetch + role-based routing
- `lib/supabase.ts` — Typed Supabase client
- `lib/api.ts` — Payment intent + notify-live-chat API helpers
- `components/ui/` — ThemedText, MysticButton, MysticInput, ServiceCard, OrderCard, MessageBubble
- `assets/` — service-live.png, service-video.png, service-reading.png, service-tarot.png, service-cleansing.png
- `supabase-schema.sql` — Full schema (run in Supabase SQL editor to set up DB)

**API Server routes** (`artifacts/api-server/src/routes/`):
- `payments.ts` — `POST /api/create-payment-intent`, `POST /api/webhook` (Stripe)
- `notifications.ts` — `POST /api/notify-live-chat`

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.
