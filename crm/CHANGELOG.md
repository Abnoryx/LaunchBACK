# Changelog

Every build round, newest first. "Checks" = what was run and passed in that round.

## 2026-12-16 — UI polish and motion (UIZZE anti-ui-slop, polish playbook)
Guided by UIZZE's free MIT skill `anti-ui-slop` (reference/polish.md): keep the existing look and tokens, fix missing feedback and states, add quiet motion. The paid UIZZE MCP was not used. No new packages: all motion is CSS, so pages load the same.
- **Motion:** screens settle in with a short rise (`app/(app)/template.tsx`); dialogs pop in on desktop and slide up as a sheet on phones, and leave faster than they came; menus grow from their button; the undo bar and the phone More sheet rise in; lists and KPI tiles arrive in quick order (`.stagger`).
- **Pipeline drag:** cards lift on hover, tilt and fade while dragged, and pop into the new column; the drop column's outline fades in.
- **Loading:** the skeleton waits 150ms before showing, so fast screen changes don't flash grey.
- **Errors:** a screen that fails to load now shows "This screen didn't load" with Try again inside the app (menu kept), instead of the browser's blank error page (`app/(app)/error.tsx`).
- **Leads:** the whole row opens the lead (not only the name); changing Stage or Sort applies at once, so the Apply button is gone (search still applies on Enter).
- Reduced motion: every animation and delay is off when the device asks for less motion.
- Not done: before/after screenshots (sign-in not available).

## 2026-12-16 — Fixes from the live click-test
Migration `20261216012000_click_test_fixes.sql` (timezone default + forms in the audit log) must be applied on the hosted database; the code works without it.
- **Times:** the workspace default timezone is now Asia/Kolkata (column default, and the code's fallbacks via `DEFAULT_TZ`); the migration moves a workspace still on the old America/New_York default.
- **Stale lists:** deleting a sale, payment or expense, saving or switching a form, and making or turning off a creator page link now refresh the page themselves (the creator page buttons no longer wait on a page reload).
- **Audit log:** stage, lead and deal ids show as names; timestamps show in the workspace timezone; Calls, Forms, Automations and Statements have names and filters; a creator page link's security code (any token/hash/secret field) is never shown.
- **Dialogs:** the title stays put and only the body scrolls, the button row sticks to the bottom (New lead on desktop and phone), and the cursor starts in the first field instead of on Close.
- **Leads:** when only closed or lost leads exist, the default view says "No open leads" with Show all stages, not "No leads yet".
- **Forms:** forms can be deleted (their answers go with them; leads stay).
- **Pipeline:** cards show the next follow-up date; on phones the board starts at the first stage with leads.
- **Form fields:** an error stops showing once you edit that field; text like "=1+1" in a number field says it must be a number.
- **Creator page:** "Message us" links to Instagram DMs.
- **Calls:** a call still to come can't be marked Happened or No-show (hidden in the list, refused by the server). Deletes of calls, events, form answers, automations and Whop webhooks use the app's dialog instead of the browser popup.
- **Settings:** the Airtable token hint asks for read and write scopes; copy buttons say what they copy (connector address, Make address, callback URL); the AI model list keeps the main providers only and shows no price where OpenRouter reports a negative one.
- **Layout:** New deal has no empty grid cells; pages use two widths (1400px lists, 960px single column); Sign out stays in view on short screens (only the links scroll); the current Payments tab scrolls into view on phones; every activity type has an icon; completing a follow-up shows Undo for 7 seconds.
- Checks: tsc 0 errors, eslint 0 errors (4 warnings, all old), vitest unit 128 passed (new: audit, forms, calls, openrouter), `next build` ok. Integration tests and Playwright not run here (no local Supabase: Docker images couldn't download).

## 2026-12-16 — Nenbase phases (branch `nenbase-phases`)
Built one at a time, each with its own tests and live checks against local Supabase. Migrations `20261216001000` through `20261216011000` (11 files) must be applied on the hosted database before this code deploys.
- **Change password** (Settings > Account): checks the current password first; 10+ characters, at most 72 bytes.
- **Deal terms:** rate tier (founding 20% / standard 30%, forces the %), buyout (3× trailing 90-day monthly share), end date, hours logged, launch date. Shown on Deals and the lead page.
- **Profit** tab on Payments: received minus expenses per creator and deal.
- **Audit log** (Settings > Audit log): a database trigger records every insert, change and delete on creators, deals, sales, payments, expenses, stages, follow-ups, Whop endpoints and calls, with before/after.
- **Monthly statements** (Payments > Statements): freeze last month per creator (earned, received, owed), mark sent/paid, printable page, ready-to-send DM text. Made automatically on the 1st by the nightly cron.
- **Whop check:** optional Whop API key per endpoint; the nightly cron (and Check now) pulls payments and refunds the webhook missed. Webhook and check share `lib/whop-sync.ts`.
- **Gone quiet + openers:** follow-ups `?view=quiet` lists leads you DM'd who didn't reply; Log DM can record which opener you used and whether they replied; reply rate per opener (Settings > Openers).
- **DM screenshot:** share a screenshot to the installed app (or upload on `/share`); the AI reads who it is, what they said and the stage, then you confirm before it updates the lead.
- **Launch and onboarding:** deal statuses add Pre-launch and Evergreen; scheduling a launch adds the launch-plan follow-ups once; each new deal gets the onboarding checklist. Both lists are editable in Settings.
- **Today** page (late money, due follow-ups, calls, quiet leads) and **Ask AI suggestions**: the AI can propose moving a stage, adding a follow-up or a note; nothing changes until you press Confirm.
- **MCP server** at `/api/mcp/{owner}` (bearer key from Settings > AI): read tools plus add follow-up and add note, scoped to the owner.
- **Creator page:** a private read-only link per creator (`/c/{token}`, stored hashed, revocable) with their sales, your share, sent statements and the onboarding checklist. No buyer emails. Instead of creator logins.
- **Automations builder:** when a lead enters a stage, replies, goes quiet N days, a deal is created or a sale comes in → add a follow-up, move the stage or add a note. Never sends DMs. Rules can't trigger each other.
- **Application forms:** public link `/f/{id}`, answers saved as they're typed, finishing adds or updates the lead (by handle) and pushes it to Airtable; honeypot for bots; `?src=` / `?utm_source=` tags where the link was shared.
- **Calls & events:** book or log calls (lead page or `/calls`), mark happened or no-show, 90-day show rate; events with a guest list from your leads and who came. No dialer, no recording.
- Fixed: the Automations page read its labels from a client component, which crashed on a "replies" rule.
- Checks: tsc 0 errors, eslint 0 errors (4 warnings, 3 old), vitest 170 passed; every page fetched signed in (200); every server action called over HTTP with good and bad input. Playwright not run here (browser download blocked); specs written for change password.

## 2026-12-16 — Instagram DM inbox (Conversations)
- New **Conversations** screen (sidebar, unread count): every Instagram DM thread, the messages, a link to the lead, and a reply box. A **Messages** card on the lead page shows the latest DMs.
- DMs arrive by Meta webhook at `/api/webhooks/instagram/{ownerId}` (GET verify token, POST checked with `X-Hub-Signature-256` HMAC of the app secret, idempotent on the message id). A thread links to a lead by Instagram PK, then by handle (username looked up with the access token); unlinked threads link later once the lead exists.
- DMs update the CRM: each incoming DM logs "DM received" on the lead and sets Last contacted (also written to Airtable). DMs you send from the Instagram app arrive as echoes, log "DM sent from Instagram" and work like Log DM (today's auto follow-up done, the next one scheduled). Optional: move the lead to a chosen stage when they reply (Settings > Instagram, off by default; only forward, only open stages).
- Replies go through the Graph API (`POST /me/messages`) and only inside Instagram's 24-hour window after their last message; outside it the reply box is replaced by a clear note. A reply counts as Log DM (follow-ups rescheduled).
- Settings > Instagram: callback URL, verify token (shown once), app secret and access token (token checked with Instagram on save); only the last 4 characters are ever shown.
- Migration `20261216000300_instagram_dms.sql`: `conversations`, `messages` (RLS, same-owner triggers), `settings.dm_reply_stage_id`.
- Tests: `lib/instagram.test.ts` (signature, 24h window, payload parsing), integration `instagram-webhook.test.ts` and `instagram-send.test.ts`, e2e `instagram.spec.ts`; mock Graph API `tests/mock-instagram.mjs` (port 4012).

- Leads always match Airtable: fields and stage come from Airtable (blanks too); new Airtable stage names become pipeline stages.
- Pull: changed records on every lead screen load (at most once a minute, never blocks over 8s), full sync daily at 09:17 UTC and with Settings > Sync now. A full sync removes leads deleted in Airtable, except leads with deals, sales or payments (kept, with a warning).
- Push: new leads, edits, stage moves, Log DM and deletes in launchback are written to Airtable. Fields a table doesn't have or can't take (formulas) are dropped automatically. Failures show in Live activity as "Airtable not updated".
- Needs the token to have `data.records:write` for write-back.
- Tests: integration (authoritative sync), e2e `airtable-sync.spec.ts` (pull on load, PATCH, move to Qualified Leads, create, delete). Mock records writes at `/__writes`.

## Round 10 — Last items from the check — 2026-12-15
- Sign-in returns you to the page you asked for (only paths on this site).
- Ask AI: a failed question no longer leaves an empty chat or an unanswered question in a chat.
- Forms ignore a second click or Enter while saving.
- Pipeline stages move in one locked database call (migration `20261216000100_move_stage.sql`), so two tabs can't undo each other.
- Numbers like `1e1` are refused; sales, payments and expenses can't be dated in the future; imports warn about bad handles, capped followers and merged rows.
- Checks: tsc and eslint 0 errors (4 old warnings), vitest 92 passed, final sweep 35/35. Playwright not run: no browser.

## Round 9 — Fixes from the 10-pass check — 2026-12-15
Found by running `crm/CHECKLIST.md` (results and evidence in `crm/CHECK-RESULTS.md`). Branch `crm-check-results`, not merged.
- Money: the Deals page no longer shows a per-deal "Unpaid" (it ignored payments with no deal and disagreed with Payments). Each card shows net sales, earned and received on the deal, plus what the creator owes from `creator_balances`. Lead page shows "Received, no deal".
- Money: a sale, payment or expense can only be tagged to its own creator's deal, and a deal can't move to another creator (new migration `20261216000000_deal_matches_creator.sql`, plus friendly checks in the actions).
- Money / timezone: a hand-added sale is saved at noon on its day in the workspace timezone (was 12:00 UTC, which is the next day in UTC+12..+14, so a sale for today vanished from today's totals). Sale, payment and expense dialogs default to the workspace's today.
- Dashboard: close rate counts only closes of leads DM'd in the period (could show 200%).
- Make: "follow-up done" is now sent (it skipped `logActivity`); completing a follow-up twice logs it once.
- Settings: currency must be a real ISO code and can't change once money is recorded; stage names that differ only in capitals are duplicates; "Send test event" without an address says so.
- Bad input: impossible dates (Feb 31, month 13, 24:00) are refused instead of rolled over; every text limit has its own message (was "Name is required" for a 201-character name); followers must be whole; profile URL must be http(s); too-large amounts say so.
- Import: a plain engagement number above 1 is a percent (2.44 → 2.44%), not 244%.
- Two tabs: editing, logging a DM on, or assigning something another tab deleted now says so instead of a database error or a silent "saved".
- Small: leads past the last page redirect to the last page; "Least recently contacted" puts never-contacted leads first; search keeps emoji; in-app and root not-found pages; Settings tab title; avatar initials keep emoji whole; phone shows credit as "overpaid"; Owed now notes credit it leaves out; `deleteRow` only accepts its own kinds.
- Checks: `npx tsc --noEmit -p .` and `npx eslint src` (0 errors, the 4 old warnings), `npx vitest run` 65 passed (12 new). Playwright not run: no browser on the test machine.

## Round 8 — Phone app, CSV export, Make.com — 2026-12-15
- Phone app (PWA): app icon, full-screen start, shortcuts (Leads, Payments, Follow-ups); Settings → Phone app shows an Install button, or the Safari "Add to Home Screen" steps on iPhone. Chrome reports it installable with no errors.
- CSV export: Leads, Creator sales, Received and Expenses (Payments tabs; "Export sales" on the Owed tab). Dates in your timezone, money as plain numbers, every row (not just the first 1000). Cells that a spreadsheet would run as a formula are made safe.
- Make.com, both ways: every launchback event (new lead, stage change, DM, close, sale, refund, payment, follow-up done) is sent to your Make webhook, with the creator's details; "Send test event" button. Make can add or update leads with the same field names as your Airtable tables, using a key shown once. Leads that came from Make are not sent back out (no loops). Only real `hook.*.make.com` addresses are accepted.
- Whop sales/refunds/disputes now go through the same activity path, so they reach Make too.
- Hardening: the import only ever reads your own stages and creators, even when run by the Make hook.
- Checks: 53 unit/integration (incl. CSV writer round-trip); 27 e2e incl. install check, export downloads + signed-out 401, Make out/in (bad URL, test event, real event, key once, wrong key 401, batch, no loop, turn off); screenshots reviewed.

## Round 7 — Settings + Airtable import — 2026-12-15
- Settings page: Business (name, currency, timezone, default %, follow-up days), Pipeline stages (add, rename, type, auto follow-up, move up/down, delete only when empty, always keep one open stage), AI (key + model), Whop (one webhook per creator: copy URL, paste `ws_` secret, status, delete), Import.
- Airtable import: token + base (paste the base URL or id) → "Import now" reads Qualified Leads, Manual Check, Disqualified & Rejected; summary of new / updated / skipped, unknown stages and missing tables. Safe to re-run: no duplicates, keeps stages changed in launchback.
- CSV import of an export of any of the 3 tables (max 5 MB; handles BOM, quotes, "1,200", "3.1%", "@handle").
- Fix: lists that could exceed 1000 rows now read every page (the API stops at 1000): import matching, dashboard money totals, pipeline board. Settings stage counts are exact.
- Checked the mapper on 5 real records from your base, imported them into the local database only and removed them; no real data is in the repo or tests.
- Checks: 52 unit/integration (incl. 7 mapper tests and a 1005-creator matching test that fails on the old code); 24 e2e incl. 3 new settings tests against a local Airtable mock (bad input, refused token, import, re-run, CSV edge cases, Whop secret never shown back) and mobile no-overflow on /settings; production build OK; desktop + mobile screenshots reviewed.

## Round 6 — Ask AI — 2026-12-15
- OpenRouter key pasted in the app (encrypted, only last 4 characters ever shown), model picker from OpenRouter's public list (tool-capable models, price per million tokens), default `anthropic/claude-sonnet-5.5`.
- Chat threads with history; the AI answers by calling 6 read-only tools (summary, search leads, one creator, money owed, sales, follow-ups) that run as the signed-in owner, so it only sees your data and cannot change anything.
- Friendly errors for bad key / no credit / rate limit / unknown model; the question stays in the box after an error. Dashboard box pre-fills the question (never auto-sends).
- Tests use a local mock of OpenRouter (no key, no cost).
- Checks: 19 e2e (setup, bad key, no-credit error, tool-backed answer, follow-up in same thread, prefill, delete) + mobile no-overflow; 44 unit/integration.

## Round 5 — Follow-up reminders — 2026-12-15
- Follow-ups page: Overdue / Today / Upcoming (workspace timezone) and a Done view; add (with lead), edit, snooze 1 day / 3 days / 1 week, complete / undo, delete; sidebar badge stays in step.
- Checks: 3 e2e (grouping, validation, edit, snooze, complete, badge, done view, empty state, timezone change) + mobile no-overflow.

## Round 4 — Dashboard — 2026-12-15
- KPI tiles: creator sales (net), you earned, received, owed now, close rate (creators closed ÷ creators DM'd), follow-ups due; % change vs the previous period ("—" when there is nothing to compare).
- Range switch 7d / 30d / 90d / All, all in the workspace timezone.
- Earned vs received bar chart (by day / week / month), hover tooltip, legend, "Show table" view; colours checked with the palette validator for light and dark.
- Recent creators table, Live activity rail (refreshes every 15 s, pause button), Ask-your-AI card.
- `/api/activity` (signed-in only).
- Checks: 44 unit + integration tests; 15 e2e incl. dashboard numbers against fixed fixtures, live refresh, signed-out API 401, and 6 mobile pages with no sideways scroll; desktop + mobile screenshots reviewed against the reference (fixed chart width and clipped axis label).

## Round 3 — Payments (creator sales, money received, expenses, owed) + Whop webhook — 2026-12-15
- Payments page with tabs: Owed to you · Creator sales · Received · Expenses; totals for earned / received / owed / on hold.
- Manual sale entry (fees, tax, refunds; share snapshotted from the deal or the default %), "Needs a deal" queue with inline assign.
- Record payment (pre-filled with what's owed), expenses (closer / % payouts / tools / other) that never reduce owed, delete with confirm.
- Whop webhook `/api/webhooks/whop/{endpoint}`: signature check (5-min window), idempotent per delivery and per payment, deal match by Whop product id → single live deal → queue; refunds (partial/full), disputes on hold → won restores / lost zeroes; 503 so Whop retries a refund that arrives before its payment.
- Mobile: card lists for owed and sales.
- Checks: 40 unit + integration tests (incl. 7 webhook cases, 3 row-level-security cases); 6 desktop e2e (leads, pipeline, deals, payments ×2, assign); desktop + mobile screenshots reviewed (fixed sideways-scrolling tables on mobile).

## Round 2 — Deals with 20/30% revenue share — 2026-12-15
- Deals grid, create/edit dialog (share warning outside 20–30%, Whop product ids, "move to Closed"), delete blocked once a deal has sales.
- Checks: typecheck clean; e2e added in round 3.

## Round 1 — Foundation + Leads + Pipeline — 2026-12-15
- Next.js + Supabase (local), owner-only login, M3 theme, app shell (drawer + mobile nav bar), DB with row-level security on every table, encrypted secrets table.
- Leads list (search, stage filter, sort), lead detail (stats, deals, follow-ups, timeline), pipeline board (drag + menu move), auto follow-ups, Log DM.
- Checks: money + Whop signature unit tests (official test vector), e2e for leads and pipeline.
