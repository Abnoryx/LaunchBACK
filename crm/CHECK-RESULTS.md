# launchback CRM: check results

Tester: Claude (cloud session), following `crm/CHECKLIST.md`. Only tested, no code changed.
Code tested: `main` at `b18a102` (Dec 15, 2026). Round 1 of the fix loop.

## Summary

| Pass | Angle | Status | Findings (high / medium / low) |
|---|---|---|---|
| 1 | Desktop happy path | Done (no browser, see "How this was tested") | 1 / 7 / 9 |
| 2 | Phone width | Blocked: needs a browser | – |
| 3 | Empty account | Done | 0 / 0 / 0 |
| 4 | Bad input | Not started (round 2) | 1 medium found early, listed under pass 1 |
| 5 | Money maths | Done | 0 / 0 / 2 new (the deal-owed high and the cross-creator payment are listed under pass 1) |
| 6 | Keyboard + screen reader | Blocked: needs a browser | – |
| 7 | Dark mode + 200% zoom | Blocked: needs a browser | – |
| 8 | Timezone | Not started (round 2) | – |
| 9 | Two tabs, back/refresh, double-click | Not started (round 3) | 1 low found early, listed under pass 1 |
| 10 | Fresh eyes | Not started (round 3) | – |

Automated tests: `npx vitest run` **53/53 passed** (9 files). `npx playwright test` **could not run**: this cloud machine has no browser and browser downloads are switched off (`PLAYWRIGHT_DOWNLOAD_HOST` points nowhere, `/opt/pw-browsers` is empty).

## How this was tested

Setup was exactly section 1 of the checklist: Node 22.23, `npm install`, `npx supabase start` (Docker), `.env.local` from `supabase status`, `npm run db:reset`, both mocks, `npm run dev` with the three mock env vars.

There is no browser here, so instead of clicking, every action was run through the app's own server actions (the same POST a button makes, using the action ids in `.next/server/server-reference-manifest.json`), every screen was read as the server-rendered HTML, and every number was checked in SQL against hand maths. This tests the real server code, validation and database, but **not** anything that only happens in the browser: layout, drag and drop, dialogs opening and closing, client-side validation, the 15 s live-activity poll, the chart drawing, "Show table", copy buttons, the install prompt. Those parts are listed as not tested under each pass.

## Pass 1 — Desktop (1440 px), happy path

- [severity: high] Deals — recorded a $20.00 payment from Maya Fitness with no deal picked (the deal is optional in Record payment), then opened Deals → the Fit Course card shows **Unpaid $32** while Payments → Owed to you shows Maya owes **$7.04** (expected: the same owed figure on both screens; payments without a deal must count somewhere on the deal, or the card should say it only counts payments tagged to this deal). Cause: view `deal_balances` in `supabase/migrations/20261215000000_core.sql` only sums `creator_payments where cp.deal_id = d.id`.
- [severity: medium] Dashboard — 1 lead DM'd (Maya), 2 leads moved to Closed (Leo moved straight to Closed, Maya closed by creating a deal with "mark closed") → **Close rate 200%** on 7d/30d/90d/All (expected: never above 100%; closes counted only among leads that were DM'd, or closes ÷ DMs capped). Cause: `rate()` in `src/app/(app)/page.tsx` divides distinct closed creators by distinct DM'd creators without intersecting the two sets.
- [severity: medium] Settings → Make.com — saved the mock Make address, completed a follow-up and logged a DM → the mock received `dm.sent` but **no follow-up-done event** (expected: "follow-up done" is sent, as the Make section's text promises). Cause: `completeTask` in `src/app/(app)/follow-ups/actions.ts` inserts into `activities` directly instead of calling `logActivity`, so it is never forwarded.
- [severity: medium] Payments — sent `recordPayment` for Maya with Leo's deal id → saved; Leo's Recipe Ebook deal then shows Received $20.00 (his $15 plus Maya's $5) (expected: refused with "That deal belongs to another creator", as `addSale` already does). The dialog filters deals by creator, so this needs a crafted request, but the server is the only real guard.
- [severity: medium] Deals — sent `saveDeal` to edit Fit Course with Leo's creator id → saved; the deal now belongs to Leo while its 5 sales are still Maya's (expected: creator can't change on edit). The dialog disables the field, but the server takes the hidden `creator_id` as given.
- [severity: medium] Leads — opened `/leads?page=999` with 4 leads → header says **"0 creators"** and the empty state says **"No leads yet. Add your first creator"** (expected: the real count, and "No more leads on this page" or the page clamped). Happens whenever the page is past the end, e.g. after deleting the last lead on page 2.
- [severity: medium] Settings → Business — saved currency `XYZ` → accepted, and every amount now shows as "XYZ 44.07"; switching USD → EUR also relabels every existing USD sale with no conversion (each sale stores its own `currency`, but screens format with the Settings one) (expected: only real ISO codes, and a warning that existing amounts aren't converted).
- [severity: medium] Follow-ups (found early, belongs to pass 4) — saved a follow-up with due `2026-13-45T99:99` → accepted and stored as **Feb 18, 2027, 4:39 AM** (expected: "Pick a valid date and time"). `localInputToIso` in `src/lib/dates.ts` checks the shape but not the ranges, and `Date.UTC` rolls the overflow forward.
- [severity: low] Leads — sort "Least recently contacted" → leads never contacted come **last** (expected: first, they're the least recently contacted). `nullsFirst: false` in `SORTS.contacted`.
- [severity: low] Login — signed out, opened `/payments` → sent to `/login`; after signing in you land on Dashboard, not Payments (expected: back to the page you asked for).
- [severity: low] Lead page — opened `/leads/not-a-uuid` and a deleted lead's id → plain Next.js "404 This page could not be found", no app menu, no link back, tab title "launchback" (expected: a not-found screen inside the app with a link to Leads).
- [severity: low] Settings — tab title is just "launchback" (every other screen is "Name · launchback").
- [severity: low] Settings → Pipeline stages — added "call booked" while "Call Booked" existed → accepted (expected: same-name-different-case refused like an exact duplicate).
- [severity: low] Settings → Make.com — pressed "Send test event" with no address saved → "Couldn't reach Make. Check the address." (expected: "Save your Make webhook address first.").
- [severity: low] Follow-ups (found early, belongs to pass 9) — completed the same follow-up twice → two "Follow-up done" entries in the activity feed; Undo leaves the "done" entry there (expected: one entry, removed or followed by "reopened" on Undo).
- [severity: low] Ask AI — asked with the out-of-credit key and with a rejected key → the error shows correctly, but each failed question still leaves a chat in "Past chats" holding only your question (expected: no empty chat, or the error kept inside it).
- [severity: low] Payments — sale amount `-5` → "The amount must be a positive amount" (expected wording like "Amount must be more than 0").

Checked and working in pass 1:
- Login: wrong password and unknown email both say "Wrong email or password."; bad email and blank password get their own messages; right password signs in. Signed out, every screen (incl. a lead page and an unknown URL) redirects to `/login`, and `/api/export/*` and `/api/activity` return 401.
- Leads: name required; `@Test.One` saved as `test.one`; `has space` refused; `@MAYA.FIT` refused as a duplicate of `maya.fit`; editing to another lead's handle refused. Search by name, `@handle`, niche; no-match empty state; stage filter; sort by followers / name / score; bogus `sort` and negative `page` fall back safely; lead page shows stats, follow-ups, deals, notes, timeline, details. Stage change writes an activity; Outreach Sent creates a follow-up in 3 days; Log DM sets "Last DM" and logs the note. Export CSV: BOM, CRLF, quoted commas, `=1+1` written as `'=1+1`.
- Pipeline: counts per stage, "Follow up in 3d" on the card, moving to Closed sets the closed date and closes open auto follow-ups.
- Deals: add/edit, 0–100% enforced, `30%` accepted, `prod_` ids de-duplicated, bad ids refused, "mark closed" moves the lead to Closed, delete refused while the deal has sales.
- Payments: all four tabs; add sale with fees/tax/refund; validation (fees + tax over the sale, refund over the sale, deal of another creator, 0 and negative); "Needs a deal (1)" queue and assign (wrong creator's deal refused); record payment; add expense (blank payee and bad category refused); delete; all four exports.
- Follow-ups: overdue / today / upcoming groups, add, edit, snooze +1d/+3d (other values refused), complete and undo, sidebar badge (2) and dashboard "Follow-ups due 2, 1 overdue" match.
- Ask AI: setup screen without a key, "Add your OpenRouter key first", malformed key refused, out-of-credit message, rejected-key message, valid key answers with real numbers ("Maya Fitness owed $7.04"), new chat, delete chat. The key never appears in the HTML of Ask AI or Settings.
- Settings: business validation (blank name, `US`, `Mars/Base`, 101%, 0 days, 2.5 days); stages add / rename / move up and down / delete (stage with 2 creators refused); Whop endpoint + secret (bad secret refused, secret not in the page); Make out test event arrives at the mock; Make in key shown once (only "…xDDj" afterwards), creates then updates a lead, wrong key 401; Airtable import twice (second run: 0 new, 4 updated); CSV import: no-lead-columns file, `.png`, a PNG renamed `.csv`, empty file, header-only file and no table picked are all refused with clear messages; good file imports 4, re-import 0 new.
- Whop webhook: signed payment creates the sale on the right deal by product id; same delivery id again → duplicate, not double-counted; re-sent payment updates; 10-minute-old timestamp, wrong secret and unknown endpoint refused; refund and dispute update the sale (see pass 5).
- Not tested here (browser only): drag and drop, dialogs, live activity updating within 15 s, chart and "Show table", opening the export in a spreadsheet app, Chrome install.

## Pass 2 — Phone width (390 px)

Blocked: needs a browser (see summary).

## Pass 3 — Empty account

Pass 3: no issues

Checked on a second, brand-new owner login: Dashboard (all KPIs $0.00 or "—", "No money in this period yet", "No creators yet. Add your first lead", live activity "Nothing yet"), Leads, Pipeline (9 empty columns), Deals, Payments (all four tabs have their own empty text), Follow-ups (To do and Done), Ask AI setup, Settings (Whop says to add a creator first). No errors, and none of the first owner's data is visible to the second (RLS). Not tested: how the empty states look.

## Pass 4 — Bad input

Not started (round 2).

## Pass 5 — Money maths

Every figure below was worked out by hand first, then compared with the database, Payments, Deals, Dashboard and the exports.

| Sale | Gross | Fees | Tax | Refunded | Net (hand) | Share % | Share (hand) | App |
|---|---|---|---|---|---|---|---|---|
| S1 | 100.00 | 3.20 | 7.00 | 0 | 89.80 | 25 | 22.45 | match |
| S2 | 49.99 | 1.75 | 0 | 10.00 | 38.24 | 25 | 9.56 | match, "Part refund" |
| S3 | 10.00 | 0 | 0 | 10.00 | 0.00 | 25 | 0.00 | match, "Refunded" |
| S4 | 33.33 | 0 | 0 | 0 | 33.33 | 22.56 | 7.52 | match |
| S5 | 20.01 | 0 | 0 | 0 | 20.01 | 25 → 22.56 after assigning a deal | 5.00 → 4.51 | match |
| S6 | 0.10 | 0 | 0 | 0 | 0.10 | 25 | 0.03 (2.5¢ rounds up) | match |
| Whop | 59.00 | 3.50 | 4.00 | 0 → 10.00 | 51.50 → 41.50 | 25 | 12.88 → 10.38, then on hold | match |

- Owed = earned − received: Maya $32.04 − $25.00 = **$7.04**; Leo $12.03 − $15.00 = **$2.97 in credit**. Both match on Payments, Dashboard ("Owed now $7.04, 1 creator") and Ask AI.
- Disputed Whop sale: $10.38 moves to "On hold", Maya's earned stays $32.04. Correct.
- A $50 closer expense linked to Maya left her owed at $7.04. Correct.
- Editing a deal's % does not change old sales (snapshot kept). Correct.
- Dashboard 7d: net $148.15, earned $36.55, received $40.00; 30d / 90d / All: net $181.48, earned $44.07. All match by hand.

Problems (already listed in pass 1): the Deals "Unpaid" figure (high) and payments against another creator's deal (medium). Two more:

- [severity: low] Payments — with Leo $2.97 in credit, the top cards read Earned $44.07, Received $40.00, **Owed now $7.04**, so Earned − Received ($4.07) ≠ Owed now with nothing on screen saying credits are left out (expected: a "Credit $2.97" card or a note under Owed now).
- [severity: low] Payments / Deals — the same credit shows as "$2.97 overpaid" on desktop and "-$2.97" in red on phone; Deals cards round to whole dollars ("Earned $12" for $12.03, "Unpaid -$8") while Payments shows cents (expected: one wording and cents everywhere money is compared).

## Pass 6 — Keyboard only + screen reader labels

Blocked: needs a browser.

## Pass 7 — Dark mode + 200% zoom

Blocked: needs a browser.

## Pass 8 — Timezone

Not started (round 2). Seen in the code, to confirm then: a hand-added sale is saved at 12:00 UTC on the chosen day (`addSale` in `src/app/(app)/payments/actions.ts`), which is already the next day in Pacific/Kiritimati (UTC+14).

## Pass 9 — Two tabs, back/forward/refresh, double-click

Not started (round 3).

## Pass 10 — Fresh eyes

Not started (round 3). So far no "Nenbase" text in `src/` or on any screen read in passes 1, 3 and 5.

## Also seen (not a checklist item)

- [severity: low] Payments — `deleteRow("constructor", id)` returns a 500 server error instead of "bad kind" (`kind in TABLES` also matches built-in object keys). Crafted request only.
- [severity: low] Settings → Import — the first Airtable run reports "3 new, 0 updated, 1 skipped" for 5 records (Ava's second record is merged but counted nowhere), and the second run no longer lists "Warm Lead" as an unknown stage although Ben Base still has it.
- [severity: low] `crm/README.md` is still the create-next-app template; the real setup steps live only in CHECKLIST.md.
