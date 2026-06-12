# EqTracker — Equipment Check-In/Out System

A PWA equipment tracking system with QR-code scan-based check-in/check-out, customizable per-equipment fields, and hierarchical org permissions.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000 → proxied at `/api`)
- `pnpm --filter @workspace/equipment-tracker run dev` — run the frontend (proxied at `/`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run typecheck:libs` — build composite lib packages (run before leaf typechecks)
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — session signing key

## Demo login

- Email: `admin@demo.com` / Password: `password123` (org_admin role)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + express-session + bcryptjs + qrcode
- DB: PostgreSQL + Drizzle ORM
- Frontend: React + Vite + Wouter + TanStack Query + shadcn/ui + Tailwind CSS
- PWA: manifest.json + installable
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/db/src/schema/` — Drizzle schema (organizations, users, teams, teamMemberships, equipment, equipmentFields, checkouts)
- `lib/db/src/index.ts` — DB pool + drizzle instance + re-exports all schema
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for API contract)
- `lib/api-client-react/src/generated/` — Generated React Query hooks + Zod schemas (from Orval)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/equipment-tracker/src/pages/` — Frontend pages
- `artifacts/equipment-tracker/src/context/AuthContext.tsx` — Auth state (useGetMe hook)
- `artifacts/equipment-tracker/public/manifest.json` — PWA manifest

## Architecture decisions

- **Contract-first API**: OpenAPI spec → Orval codegen → typed React Query hooks + Zod schemas. Server validates with Zod, client uses generated hooks.
- **QR scan flow**: Each equipment item gets a UUID `qrToken` on creation; `/equipment/:id/qr` returns an SVG QR pointing to `{host}/equipment/{id}/scan`. The scan page works for both authenticated and unauthenticated users.
- **Hierarchy permissions**: `org_admin` > `team_manager` > `member`. The `requireRole()` middleware enforces access. Members can check in/out their own items.
- **Custom fields**: Equipment items have optional per-item custom fields (text, number, date, select, checkbox, textarea) with `applyTo: checkout | checkin | both`. Fields are presented dynamically during check-in/out.
- **Express 5 note**: `req.params` is typed as `string | string[]` in `@types/express@5` — always wrap with `String(req.params.xxx)` before parsing.

## Product

- Register an org and invite team members with role-based access (admin, manager, member)
- Add equipment items with serial numbers, categories, and descriptions
- Generate QR codes for each item — print and stick on the physical equipment
- When someone scans the QR, they see a mobile-optimized page to check out or return the item
- Managers add custom fields per equipment (e.g. "Condition" select, "Project Name" text) shown during checkout
- Dashboard shows live summary counts and recent activity

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After changing `lib/db` or `lib/api-client-react`, run `pnpm run typecheck:libs` before typechecking leaf packages — stale lib declarations cause phantom import errors.
- `pnpm --filter @workspace/api-spec run codegen` must be run after any OpenAPI spec change to regenerate hooks.
- **Do not run `pnpm dev` at workspace root** — individual artifact workflows handle `PORT` and `BASE_PATH` env vars.
- Express 5 `@types/express@5`: `req.params[key]` is `string | string[]`, not `string`. Use `String(req.params.foo)`.
- Session uses in-memory store (dev only). For production, add `connect-pg-simple` or similar.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
