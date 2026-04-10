# RupeeReady Workspace

## Overview

pnpm workspace monorepo using TypeScript. RupeeReady is a personal finance OS for Indian college students and fresh graduates.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Frontend**: React + Vite (Tailwind CSS, Recharts, Framer Motion, Wouter)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

- **RupeeReady** (`artifacts/rupeeready/`) — React/Vite web app at `/` (previewPath: `/`)
- **API Server** (`artifacts/api-server/`) — Express 5 backend at `/api`
- **RupeeReady Mobile** (`artifacts/mobile/`) — Expo React Native app, accessed via Expo Go QR code

## Mobile App

Expo Router app with 4 tabs:
1. **Dashboard** (`(tabs)/index.tsx`) — Health score, income/expense snapshot, AI nudge, add income/expense quick-entry. Uses `getGetDashboardSummaryQueryOptions` + `useCreateExpense`/`useCreateIncome` from `@workspace/api-client-react`.
2. **Salary Decoder** (`(tabs)/salary.tsx`) — Local CTC → in-hand calculator, old vs new regime.
3. **SubRadar** (`(tabs)/subRadar.tsx`) — Subscription tracker. Reads/writes via `customFetch` to `/api/subscriptions`. Detects zombie subs (usageFrequency === "never" or last-active > 30 days).
4. **Tax Calculator** (`(tabs)/tax.tsx`) — Local FY2025-26 new regime calculator.

### Mobile Auth
- Provider: `@clerk/expo` v3.x with `tokenCache` from `@clerk/expo/token-cache`
- `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY` set in dev script
- Auth screens: `(auth)/sign-in.tsx` and `(auth)/sign-up.tsx` (email + password + email verification)
- AuthGuard in `(tabs)/_layout.tsx` redirects unauthenticated users to sign-in
- `setAuthTokenGetter(() => getToken())` wired in tab layout via Clerk's `useAuth`
- API base URL: `setBaseUrl(\`https://${process.env.EXPO_PUBLIC_DOMAIN}\`)` in root layout

### Mobile Theme
- Dark-indigo glassmorphic: `#0a0015` background, `#7c3aed` primary
- `GlassCard`, `ScreenWrapper` shared primitives
- `useColors()` hook for color tokens (auto dark/light via `useColorScheme`)

## Pages

1. `/` — Dashboard (health score, income/expenses/savings snapshot, AI nudge)
2. `/expenses` — Expense Tracker (add/delete expenses, category pie chart, transactions list)
3. `/income` — Income Manager (add/delete income, 6-month trend, fixed vs variable split)
4. `/budget` — Budget Planner (50/30/20 rule, category budgets with progress bars)
5. `/salary-decoder` — Salary Decoder (CTC → in-hand calculator, old vs new tax regime)
6. `/tax` — Tax Calculator (FY 2024-25, old vs new regime comparison)
7. `/goals` — Savings Goals (create/track goals, monthly saving calculator)
8. `/investments` — Investments 101 (SIP calculator, asset class education)
9. `/credit` — Credit Score 101 (CIBIL score guide, improvement tips)
10. `/learn` — Learning Hub (finance topic articles)

## Authentication

Clerk auth is integrated with Google OAuth + email sign-in.
- Frontend: `@clerk/react` with `ClerkProvider` wrapping the app
- Backend: `@clerk/express` middleware on all API routes (`requireAuth`)
- Token: Clerk session token sent as Bearer header via `setAuthTokenGetter`
- Landing page at `/` is public; all `/dashboard`, `/expenses`, etc. require auth
- Sign-in page: `/sign-in`, Sign-up: `/sign-up`

## Database Tables

All tables have a `user_id` column for per-user data scoping:
- `expenses` — expense entries
- `income` — income entries
- `budgets` — monthly budgets per category
- `goals` — savings goals
- `conversations` — Gemini AI conversation records
- `messages` — Gemini AI conversation messages

## AI Finance Buddy

- Floating chat widget (bottom-right, z-50) powered by Gemini 2.5 Flash
- Backend: `POST /api/gemini/chat` SSE streaming endpoint (auth required)
- Rate limiting: 20 messages/hour per user (in-memory with TTL cleanup)
- System prompt injects user's current month financial snapshot (income, expenses, top category, active goals)
- Frontend: `AIChatBuddy.tsx` mounted in Layout - visible on all authenticated pages
- Chat history: last 20 messages saved to localStorage (`rr_ai_chat_history`)
- Suggested prompts: tax regime, savings, investments, TDS, CIBIL
- Uses Replit AI Integrations for Gemini (no user API key needed)
- AI Integration: `lib/integrations-gemini-ai/` (provisioned via `setupReplitAIIntegrations`)

## API Endpoints

- `GET /api/dashboard/summary` — full dashboard stats
- `GET /api/dashboard/spending-trend` — 30-day spending trend
- `GET/POST /api/expenses` — list/create expenses
- `DELETE /api/expenses/:id` — delete expense
- `GET /api/expenses/summary` — expense summary by category
- `GET/POST /api/income` — list/create income
- `DELETE /api/income/:id` — delete income
- `GET /api/income/summary` — income summary with 6-month breakdown
- `GET/POST /api/budgets` — list/upsert budgets
- `DELETE /api/budgets/:id` — delete budget
- `GET/POST /api/goals` — list/create goals
- `PUT /api/goals/:id` — update goal (add funds, mark complete)
- `DELETE /api/goals/:id` — delete goal
- `POST /api/gemini/chat` — AI Finance Buddy SSE streaming chat (auth required)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/rupeeready run dev` — run frontend locally

## Design

- Glassmorphic dark theme (deep navy/indigo background)
- Purple/indigo primary accent colors
- Emerald green for savings/positive indicators
- Rose red for overspend alerts
- Indian number format (₹1,23,456)

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
