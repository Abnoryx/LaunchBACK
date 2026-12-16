# launchback — handover for the next builder

Internal CRM for Shadow Op (finds Instagram creators, closes them by DM, builds their digital products, takes 20–30% of each product's **net** sales). Feature and layout match Nenbase; **clean-room**: never copy Nenbase code, text, logo, name, images or brand colours. Product spec: `SPEC.md`. History: `CHANGELOG.md`. Test script: `CHECKLIST.md`.

## Owner's rules (keep them)
- Ask the owner (an adult must own paid accounts) before spending money, creating accounts or adding paid services. Mocks and free tiers only.
- Real Airtable data stays local; never commit it. Tests use invented data.
- Minimal, surgical changes (root `CLAUDE.md`). Short replies with a status block.

## Stack and layout (`crm/`)
Next.js 15 App Router + React 19 server actions, TypeScript, Tailwind v4, zod v4, Supabase (Postgres + Auth), Vitest, Playwright.
```
src/app/(app)/<screen>/page.tsx      screens (dashboard = (app)/page.tsx), actions.ts = server actions
src/app/api/                         activity feed, export/[kind], webhooks/whop/[id], webhooks/instagram/[owner], hooks/make/[owner], cron/airtable
src/app/login, middleware.ts         auth; PUBLIC list in middleware = routes reachable signed out
src/components/ui/                   M3 primitives (Button, Field, Dialog, Card, ActionForm…)
src/components/<feature>/            feature components
src/lib/                             money, dates, dashboard, airtable (mapper), import, airtable-sync, csv, whop, make,
                                     secrets + crypto, activity (logActivity), ai/ (openrouter, tools)
src/lib/supabase/                    server (requireUser), admin (service role), paging (selectAll)
supabase/migrations/                 schema, RLS, views, triggers
tests/integration, src/lib/*.test.ts Vitest;  tests/e2e Playwright;  tests/mock-*.mjs fake services
```

## Money rules (invariants)
- All money is integer **cents** (`bigint`). Never floats.
- `net = max(0, gross − fees − tax − refunded)`; `share = floor(net × share_pct / 100 + 0.5)`, **per sale**. Both are generated columns in `sales`.
- `share_pct` is snapshotted on the sale (from the deal, else the default %). Changing a deal's % never rewrites old sales.
- Counted statuses: `paid`, `partially_refunded`. `disputed` = **on hold** (not owed). `refunded` = 0.
- **Owed = earned − received**, per creator: the source of truth is the `creator_balances` view.
- Expenses (closer and % payouts the owner pays from their own card) **never** reduce the share or what's owed.
- Option A: the creator collects the money and owes Shadow Op.
- Dashboard maths run in the workspace timezone (`zonedDayBounds`, `localDay`).

## Do not change without the owner
- **Migrations:** never edit `20261215000000_core.sql`; add a new migration file.
- **RLS:** every table has `owner_id = auth.uid()` policies. The `assert_same_owner` trigger stops linking rows across owners. Views use `security_invoker`.
- **Admin client:** code using the service-role client (Whop webhook and check, Make hook, secrets, Airtable push, crons, automations, MCP, public form API, creator page) must filter by `owner_id` itself.
- **Public routes** (no login, listed in `middleware.ts` PUBLIC): `/c/{token}` creator page (token hashed in `creators.portal_token_hash`), `/f/{id}` and `/api/forms/{id}`, `/api/mcp/{owner}` (bearer key, compared in constant time), `/share-target`, `/sw.js`. Keep buyer emails and other creators' data off them.
- **Audit log:** written by the `write_audit()` trigger, not app code. Add the trigger to any new money or lead table.
- **Secrets:** the `secrets` table is AES-256-GCM with `APP_ENCRYPTION_KEY`, readable only through the service role (`lib/secrets.ts`). Never send a key or secret back to the browser; show only `hint` (last 4).
- **Auth:** owner-only login, sign-up disabled. Creator logins and team roles are planned for later (SPEC).
- **Whop webhook:**
  - signature: Standard Webhooks, raw `ws_` secret, 5-minute window;
  - idempotent via `webhook_events`;
  - a refund that arrives before its payment returns 503, so Whop retries it.
- **Make:** only `https://hook.*.make.com/…` URLs are accepted (blocks requests to arbitrary hosts). `MAKE_TEST_HOOK_PREFIX` is for tests only; never set it in production.
- **The API's 1000-row cap:** any list that can grow past 1000 rows must use `selectAll` (`lib/supabase/paging.ts`).

## Decisions and shortcuts made on purpose
- `ActionForm` submits through `startTransition` so React 19 doesn't wipe form fields after a validation error.
- Mobile shows card lists instead of wide tables (`md:hidden` / `hidden md:block`). Tests use `filter({ visible: true })` for duplicated controls.
- Airtable sync (owner, 2026-12-16: "Airtable always wins", two-way; `lib/airtable-sync.ts`):
  - matches by Airtable id → Instagram PK → handle; fields and stage come from Airtable; unknown stage names become new open stages;
  - pull on lead-screen loads (≤1/min, 8s cap), full daily via Vercel Cron (`/api/cron/airtable`, `CRON_SECRET`) and Settings > Sync now; full sync removes leads deleted in Airtable unless they have deals/money;
  - CRM writes go back to Airtable (`pushLead`, `deleteInAirtable`); a Manual Check / D&R lead moved to a stage its table can't hold is recreated in Qualified Leads and the old record deleted;
  - CSV and Make imports still keep the launchback stage;
  - Manual Check "Accepted" → Lead Found (the owner hasn't confirmed this yet).
- Leads that come in from Make are not forwarded back to Make (`logActivity(..., { forward: false })`), so a scenario can't loop.
- Ask AI is read-only: 6 tools, running as the signed-in user, so RLS applies. Default model `anthropic/claude-sonnet-5.5` via OpenRouter; the key is entered in the app.
- Chart colours were checked with the dataviz palette validator; light-mode orange has a contrast warning, which is why the chart has a "Show table" view.

## Run and test
See `CHECKLIST.md` §1 for setup (Docker, `npx supabase start`, `.env.local`, `npm run db:reset`).
- `npx tsc --noEmit -p .` and `npx eslint src`: no errors allowed (`next build` fails on lint errors).
- `npx vitest run`: unit + integration. Integration tests hit the local DB and use `resetData()` from `tests/e2e/helpers.ts`.
- `npx playwright test --trace off`: starts both mocks and `next dev` on port 3100. Projects: setup → desktop, mobile.
  - `E2E_PROD=1` runs against `next start`.
  - `SHOTS=settings,leads npx playwright test shots` writes review screenshots.
- New e2e spec: call `resetData()` first, seed with `admin()`, assert by role/label. Add any new page to `tests/e2e/mobile.spec.ts` (checks for sideways scroll).
- Every round: add a CHANGELOG entry; update SPEC if behaviour changes.

## Known gaps
- Not built (owner's call or paid accounts): team roles and multiple workspaces (every RLS policy is `owner_id = auth.uid()`), creator logins (a private link is used instead), Whop revenue split (would flip money flow A), dialer/SMS/call recording, ad-account tracking, webinar hosting, monetization watcher (needs Scrape Creators credits).
- Playwright couldn't run in the build session for the Nenbase phases (browser download blocked); those features were checked with vitest, signed-in page fetches and server-action calls. Run `npx playwright test` once locally.
- Instagram DMs (built 2026-12-16, tested against `tests/mock-instagram.mjs` only): no access-token refresh yet (Instagram long-lived tokens last 60 days: paste a new one in Settings), no 7-day human-agent tag (needs Meta app review), no attachments (shown as "[attachment]"). Meta webhooks get 401 while Vercel login protection is on.
- Lint warnings: unused `_o`/`_a` in `lib/ai/tools.ts`, `cur` in payments page.

## Deploy
- Crons (`vercel.json`): `/api/cron/airtable` daily and `/api/cron/nightly` at 08:41 UTC, both need `CRON_SECRET`.
- Live: https://launchback-crm.vercel.app (Vercel project `launchback-crm`, root `crm/`, auto-deploys from `main`; Vercel login protection on). The `launchback` Vercel project is the website (`site/`): don't touch.
- DB: hosted Supabase (project in ap-northeast-2), migrations applied through `20261216011000` (2026-12-16). `20261216012000_click_test_fixes.sql` still needs applying. Apply new ones in file-name order before deploying the code that needs them; sign-ups disabled. New migrations: apply them on the hosted project too.
- Airtable is the source of truth for leads (two-way sync, see SPEC Integrations).

## Fixed since the check
- Deals per-deal Unpaid vs untagged payments: fixed on main (lead page shows "Received, no deal"; `tests/integration/deal-balances.test.ts`).
