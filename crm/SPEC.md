# SPEC — launchback (Shadow Op internal CRM)

Rebuild of Nenbase's functions and screen layout (see RESEARCH.md), adapted to Shadow Op:
- Find Instagram creators and close them by DM only.
- Build their digital products.
- The creator sells on **Whop** and collects the money. Shadow Op is owed **20–30% of net**.

## Decisions (user, 2026-12-15)
| Topic | Decision |
|---|---|
| Name / look | **launchback**, generic Material 3 Expressive UI (own seed colour, not Nenbase's indigo) |
| Money flow | **A** — the creator collects. Shadow Op's share is owed by the creator |
| Share base | **Net** = gross − Whop fees − tax − refunds. Closer commissions and other % payouts are **not** deducted; Shadow Op pays them from its own card (tracked as Expenses) |
| Payments | Whop (webhooks + manual entry). No Stripe |
| Currency / TZ | USD, America/New_York, editable in Settings |
| Users | Owner login only. *Later:* team roles; creator logins showing their own sales and payouts |
| Airtable | Import from base "LaunchBack CRM" (3 tables) |
| Make.com | Kept. The CRM exposes webhooks Make can call (later) |
| Database / hosting | Supabase (local for dev), Vercel |
| Ask AI | OpenRouter key entered **in the app** (Settings), stored encrypted. Mock-free: without a key it shows a setup state |
| Non-DM features | Calls/dialer, VSL, ads/ROAS, webinars, setter/closer: researched and specced, built later |
| Check-in | Stop after Phase 1. Before handover, every screen gets 10 verification passes |

## Stack
- Next.js 15 (App Router, TS, server actions), Tailwind v4, shadcn/ui-style components re-themed to M3 tokens.
- Supabase: Postgres, Auth (email + password, sign-up disabled), RLS on every table.
- OpenRouter (OpenAI-compatible) for Ask AI. Whop Standard-Webhooks signature check, no SDK.
- Tests: Vitest (unit + DB integration against local Supabase); Playwright (e2e, desktop + 390px mobile).

## Data model (all tables: `id uuid pk`, `owner_id uuid default auth.uid()`, `created_at`; RLS `owner_id = auth.uid()`)
| Table | Key fields |
|---|---|
| settings (pk owner_id) | business_name, currency, timezone, default_share_pct (25), followup_days (3), ai_model, airtable_base_id (API keys live in `secrets`, below) |
| stages | name, position, kind (`open`/`won`/`lost`), color, auto_followup (entering the stage creates a follow-up). Defaults: Manual Check, Lead Found, Outreach Sent, Interested, Qualified, Closed (won), Not Interested, Disqualified, Rejected (lost) |
| creators (= leads) | name, handle (unique per owner, lower), instagram_pk, platform, followers, engagement_rate, niche, email, lead_score, stage_id, stage_changed_at, source_tool, preferred_contact text[], notes, additional_info, last_contacted_at, closed_at, lost_reason, airtable_id (unique), airtable_table |
| deals | creator_id, name (product), product_type, share_pct (0–100, default from settings), status (`building`/`live`/`paused`/`ended`), started_on, whop_product_ids text[], notes |
| secrets | owner_id, name (`openrouter`, `airtable`, `whop:{endpoint}`), value_enc (AES-256-GCM, key `APP_ENCRYPTION_KEY`), hint. RLS on with no policies: only the server (service role) reads it; the UI only ever sees the hint |
| whop_endpoints | creator_id, label, has_secret, last_event_at (signing secret lives in `secrets` as `whop:{id}`) — one per creator Whop account. URL `/api/webhooks/whop/{id}` |
| sales | creator_id, deal_id (nullable = needs assignment), source (`whop`/`manual`), external_id (unique with source), occurred_at, currency, gross_cents, fees_cents, tax_cents, refunded_cents, status (`paid`/`refunded`/`partially_refunded`/`disputed`), share_pct (snapshot), customer_email, raw jsonb. Generated: net_cents, share_cents |
| refunds | sale_id, external_id unique, amount_cents, status |
| creator_payments (money received from a creator) | creator_id, deal_id?, amount_cents, received_on, method, note |
| expenses (paid from Shadow Op's card) | creator_id?, deal_id?, payee, category (`closer`/`percentage`/`tools`/`other`), amount_cents, paid_on, note |
| tasks (follow-ups) | creator_id?, title, due_at, done_at, auto (bool) |
| activities (live feed) | type, creator_id?, title, detail, amount_cents?, created_at |
| webhook_events | provider, external_id unique, type, payload, signature_ok, processed_at, error |
| ai_threads / ai_messages | title / thread_id, role, content, tool_calls jsonb |

### Money rules (single source: `src/lib/money.ts` + SQL generated columns)
- **Net** = max(0, gross − fees − tax − refunded).
- **Share** = round-half-up(net × share_pct / 100), in integer cents. `share_pct` is snapshotted on the sale, so editing a deal never rewrites history.
- Disputed sales are excluded from *owed* until resolved and shown as "on hold".
- **Owed** (per creator) = Σ share of paid/partially_refunded sales − Σ creator_payments. A negative value means overpaid; it is shown as credit.
- **Profit** (cash) = Σ creator_payments − Σ expenses. **Earned** (accrual) = Σ share.

## Screens (shell = left navigation drawer on desktop ≥1024px, bottom navigation bar on mobile; right "Live activity" rail on Dashboard ≥1280px)
Sidebar: Dashboard · Today · Leads (open count) · Pipeline · Deals · Payments · Conversations (unread count) · Follow-ups (due count) · DM screenshot · Calls & events · Automations · Forms · Ask AI · Settings. "Coming later": Ads, shown disabled.

| Screen | Contents | Acceptance criteria |
|---|---|---|
| Login | email + password | wrong password shows an error; protected routes redirect to /login; signed-out users can't read any table (RLS test) |
| Dashboard | header + range (7/30/90 days / all) · KPI tiles with delta vs previous period: Creator sales (net), Earned, Received, Owed now, Close rate (of the creators DM'd in the period, the share that closed in it; never above 100%), Follow-ups due · bar chart earned vs received by week · recent creators table (name, stage chip, deal %, owed, source) · Live activity rail (polls 15s) · Ask-AI card | numbers equal SQL fixtures; empty state with no data; deltas show "—" when the previous period is 0 |
| Leads | search, stage filter, sort (score, followers, added, last contacted), table with paging (50) · New lead dialog | create validates handle (no @, no spaces) and dedupes; empty state; mobile shows cards |
| Lead detail | header (avatar, name, stage chip, platform · source · added) + actions (Log DM, Move stage, Add follow-up, Open profile) · cards: Stats (followers, ER, score), Notes, Additional info · deals list · sales summary · Messages (latest Instagram DMs, link to the conversation) · timeline (activities) · right "Lead details" key–value panel | stage change writes an activity and, entering a stage with auto_followup (default: Outreach Sent, Interested, Qualified) auto-creates a follow-up in N days if none is open; Log DM sets last_contacted_at |
| Pipeline | kanban columns from stages (open first, then won/lost collapsed), cards (name, handle, followers, score, next follow-up) · move via drag or menu | moving persists; counts update; keyboard/menu fallback works on mobile |
| Deals | list (creator, product, %, status, net sales, earned, received on the deal) + the creator's owed from `creator_balances` (owed is per creator: payments don't have to name a deal) · deal dialog | % must be 0–100 (warning outside 20–30); Whop product ids comma list; a deal's creator can't change; a sale/payment/expense can only be tagged to its own creator's deal (DB trigger) |
| Payments | tabs **Sales** (filters; manual add; "Needs assignment" queue) · **Received** (record creator payment) · **Expenses** · **Owed** (per creator: earned, received, owed, on hold) | owed math equals money rules; refund updates share; duplicate webhook doesn't double-count |
| Follow-ups | Overdue / Today / Upcoming / Done · complete, snooze (+1d/+3d/+1w), edit | due count in sidebar matches; timezone respected |
| Ask AI | thread list + chat · tools: get_summary, search_creators, get_creator, list_owed, list_sales, list_followups (read-only, RLS) | without a key: setup card linking Settings; with a mock server in tests: tool call → answer rendered |
| Settings | Business (name, currency — a real ISO code, locked once money is recorded because amounts aren't converted — TZ, default %, follow-up days) · Pipeline stages (add/rename/reorder/kind; delete only if empty) · AI (OpenRouter key: set/replace/remove, never shown back; model picker) · Whop (endpoints per creator: copy URL, paste `ws_` secret) · Import (Airtable PAT + base → import 3 tables; CSV upload) | secrets are never returned to the browser; import is idempotent (re-run updates, doesn't duplicate) |

| Today | late money (owed, oldest first), follow-ups due, calls today, leads gone quiet | sections empty-state on their own |
| Calls & events | KPI: booked, 90-day show rate (happened ÷ happened + no-show), no-shows · "Did these happen?" (past booked calls) · coming up · recent · events with guest list (invite a lead, mark came / didn't / remove) | lead must exist; time required; minutes 0–600; event link https only |
| Automations | rules: trigger (stage, reply, quiet N days, deal, sale) → action (follow-up in N days, move stage, note) · on/off, run count | rules never send DMs; an automation's own changes don't fire other rules |
| Forms | list, edit (name, up to 10 questions, stage, on/off), copy link, responses (finished and partial) · public `/f/{id}` | partial saves per visitor token; finishing upserts the lead by handle; one finish per token; honeypot |
| DM screenshot | upload or share-target image → AI reads lead, last message, suggested stage → confirm | nothing changes before Confirm; no duplicate follow-up |
| Creator page | public `/c/{token}`, read-only | token stored as a hash, revocable; no buyer emails; 404 when revoked |
| Settings additions | Account (change password, audit log link) · Openers · Launch and onboarding plans · Whop API key per endpoint · MCP key | |

## Automations (Phase 1 = built-in rules; Phase 3 = builder, built 2026-12-16)
1. Stage with auto_followup on (default: Outreach Sent, Interested, Qualified): create a follow-up in `followup_days` if none is open.
2. Stage → won: set closed_at, activity "Closed".
3. Whop `payment.succeeded`: upsert sale (match deal by product id; else the creator's single live deal; else needs assignment), activity "Sale". `refund.*` adds to refunded_cents; `dispute.*` sets status disputed / back.
4. Logging a DM touch completes today's auto follow-up for that creator.
5. Builder (`/automations`, `lib/automations.ts`): runs after every logged activity and nightly for "quiet". Actions write directly (not through `logActivity`), so rules can't chain or loop.
6. Nightly cron `/api/cron/nightly` (08:41 UTC): quiet rules, Whop checks, last month's statements on the owner's local 1st.

## Integrations
| Integration | Phase | Notes |
|---|---|---|
| Whop | 1 | per-creator webhook endpoint, HMAC verify (Standard Webhooks, `ws_` key raw), 5-min tolerance, idempotent by event id |
| Airtable | 1 | PAT import + CSV. Maps Qualified Leads / Manual Check / Disqualified & Rejected; dedupe by airtable id → Instagram PK → handle. New rows take the Airtable stage (Lead Stage; Manual Check: Accepted → Lead Found, Rejected → Rejected, else Manual Check; D&R: Disqualified/Rejected); **Airtable is the source of truth (user, 2026-12-16):** sync makes every field and the stage match Airtable (unknown stage names become new open stages); quick pull of changed records on lead-screen loads (≤1/min), full pull daily (Vercel Cron) and via Settings > Sync now, which also removes leads deleted in Airtable unless they have deals/money. CRM creates/edits/moves/deletes are written back (typecast; unwritable fields dropped); a Manual Check / D&R lead moved to a stage its table can't hold is recreated in Qualified Leads and the old record deleted. CSV and Make imports still keep the launchback stage. Lists read every page (the API caps a request at 1000 rows) |
| OpenRouter | 1 | key in Settings, `POST /api/v1/chat/completions` with tools |
| Make.com | 2 | inbound `/api/hooks/make` (token) to create leads / log DMs; outbound webhook on stage change |
| Instagram DM inbox (Meta) | 3 (built 2026-12-16) | Instagram API with Instagram Login; needs a Meta app + Instagram Business/Creator account (a parent may need to own the Meta app). Webhook `/api/webhooks/instagram/{ownerId}`: GET verify token, POST signed `X-Hub-Signature-256`, idempotent on message id; links thread → lead by Instagram PK, then handle. Every DM logs on the lead and sets Last contacted; optional stage move on reply (Settings, off by default). Conversations screen + lead Messages card; replies via `POST /me/messages` only within 24h of their last message (7-day human-agent tag needs Meta app review; cold first DMs stay in the Instagram app) |
| Calendly/Cal, Kit, Slack/Discord, Typeform/Tally, Meta CAPI, Sendblue/Twilio, Skool, WebinarJam etc. | 3+ | parity list from RESEARCH.md |

## Phased plan
- **Phase 1 (this build):** shell + auth → pipeline/leads → deals → sales/payouts owed (+Whop) → dashboard → follow-ups → Ask AI → Airtable import. Then the check-in.
- **Phase 2:** ~~Make.com hooks~~ (done: events out to a Make custom webhook, leads in via `POST /api/hooks/make/{owner}` with `x-launchback-key`), ~~PWA install~~ (done), ~~CSV export~~ (done: leads, sales, received, expenses), ~~audit log~~, ~~MCP server~~, ~~creator portal~~ (done as a private read-only link, not a login), team roles (not built: needs RLS rewritten on every table).
- **Phase 3 (parity):** Conversations (~~IG DM~~; email, SMS), ~~Automations builder~~, ~~Forms (partial saves)~~, ~~Events~~ (webinar hosting not built), Students (~~onboarding checklist~~; renewals), Ads/website tracking (only form `?src` tags built; ad accounts need paid/Meta setup), Calls (~~log + show rate~~; dialer, recording, transcripts need paid accounts), Agency multi-workspace (not built: owner's call).

## Accounts needing an adult (user is 16)
Whop payouts (assumed 18+), OpenRouter (paid key; ToS adult), Supabase / Vercel (ToS: legal age to contract), Meta Business (Phase 3), Twilio/Sendblue (Phase 3). Airtable and Make are already in use.
