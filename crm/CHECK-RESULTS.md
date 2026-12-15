# launchback CRM: check results

Tester and fixer: Claude (cloud session), following `crm/CHECKLIST.md`. Started from `main` at `b18a102` (Dec 15, 2026). All fixes are on branch `crm-check-results`; `main` is untouched.

## Summary

| Pass | Angle | Round 1 (before fixes) | Now |
|---|---|---|---|
| 1 | Desktop happy path | 1 high, 7 medium, 9 low | Clean |
| 2 | Phone width | Blocked: no browser | Blocked: no browser |
| 3 | Empty account | No issues | No issues |
| 4 | Bad input | 6 medium, 6 low | Clean |
| 5 | Money maths | 2 low (plus pass 1's high and one medium) | Clean, every total matches by hand |
| 6 | Keyboard + screen reader | Blocked: no browser | Blocked: no browser |
| 7 | Dark mode + 200% zoom | Blocked: no browser | Blocked: no browser |
| 8 | Timezone | 1 high, 1 medium | Clean |
| 9 | Two tabs, back/refresh, double-click | 2 medium, 4 low | Clean (the double-click guard itself needs a browser to see) |
| 10 | Fresh eyes | 2 low | Clean, no "Nenbase" text anywhere |

Automated checks on the branch: `npx tsc --noEmit -p .` and `npx eslint src` show 0 errors (the same 4 warnings as `main`). `npx vitest run`: **92 passed** (53 on `main`, 39 new). A final sweep of 35 checks across passes 1, 3, 4, 5, 8, 9 and 10 against the running app: **35 passed, 0 failed**. `npx playwright test` **could not run**: this cloud machine has no browser and browser downloads are switched off, so nothing that only happens in a browser was tested (list at the end).

## How this was tested

Setup was exactly section 1 of the checklist (Node 22.23, Docker, `supabase start`, `.env.local`, `db:reset`, both mocks, `npm run dev` with the three mock env vars). With no browser, every action was run through the app's own server actions (the same POST a button makes), every screen was read as server-rendered HTML, and every number was checked in SQL against hand maths. A second, brand-new owner login was used for the empty-account pass and to confirm one owner never sees the other's data.

## Commits on `crm-check-results`

| Commit | What |
|---|---|
| `769ccd8` | Deals show what the creator owes; payments, sales and expenses stay with their deal's creator; a deal can't change creator (new migration) |
| `588eea5` | Close rate, Make "follow-up done", paging, currency, impossible dates, form messages, CSV engagement % |
| `e74e503` | Low fixes: sort, search, stage names, Make test message, not-found pages, initials, credit note, `deleteRow` |
| `d7735f4` | Hand-added sales and dialog dates follow the workspace timezone |
| `349009e` | Clear messages when another tab already deleted the item |
| `3f33257` | Deals header wording, this file, CHANGELOG, SPEC, README |
| `3945f40` | The 5 items left open: sign-in return path, failed AI chats, double submit, stage race (new migration), edge inputs |
| last | This file and CHANGELOG for that round |

## Round 1 findings and what happened to each

Format: `[severity] screen — what I did → what happened (expected) → status, with after-evidence`.

### Pass 1 — Desktop (1440 px), happy path

- [high] Deals — recorded a $20.00 payment from Maya with no deal, then opened Deals → Fit Course said **Unpaid $32** while Payments said Maya owes **$7.04** (expected: one owed figure). → **Fixed** (`769ccd8`). The per-deal Unpaid was removed, as the CRM backend session advised (no splitting of untagged payments across deals). Cards now show net sales, earned, received on the deal, and "Maya Fitness owes you $12.04 across all deals" from `creator_balances`, the same figure as Payments → Owed. The lead page adds "Received, no deal $20.00". Record payment preselects the deal when the creator has only one. Integration test `tests/integration/deal-balances.test.ts`.
- [medium] Dashboard — 1 lead DM'd, 2 closed → **Close rate 200%**. → **Fixed** (`588eea5`): `closeRate()` in `src/lib/dashboard.ts` counts only closes of leads DM'd in the period. Same data now shows 100%. Unit tests added.
- [medium] Settings → Make — completing a follow-up sent nothing to Make. → **Fixed** (`588eea5`): `completeTask` goes through `logActivity`. The mock now receives `task.done Follow-up done Ping Zed`.
- [medium] Payments — a payment could be tagged to another creator's deal. → **Fixed** (`769ccd8`): the action refuses it ("That deal belongs to another creator."), and a new trigger refuses it in the database for sales, payments and expenses.
- [medium] Deals — editing a deal could move it to another creator, leaving its sales behind. → **Fixed** (`769ccd8`): "A deal can't move to another creator. Create a new deal instead.", plus a database trigger.
- [medium] Leads — `/leads?page=999` showed "0 creators" and "No leads yet". → **Fixed** (`588eea5`): redirects to the last real page (307 to `/leads?stage=open&sort=added` with 3 leads).
- [medium] Settings → Business — currency `XYZ` was accepted, and changing currency relabelled recorded USD without converting. → **Fixed** (`588eea5`): only real ISO codes ("Not a currency code. Use one like USD, EUR or GBP"), and once money is recorded: "You already have money recorded in USD. Changing the currency would relabel it, not convert it." An account with no money can still change it (checked: EUR saved).
- [medium] Follow-ups — due `2026-13-45T99:99` was saved as Feb 18, 2027. → **Fixed** (`588eea5`): "Pick a valid date and time."
- [low] Leads — "Least recently contacted" put never-contacted leads last. → **Fixed** (`e74e503`): they come first.
- [low] Login — after signing in you always land on Dashboard, not the page you asked for. → **Left open** (sign-in code; see "Left open").
- [low] Lead page — a deleted or bad lead id showed Next.js's bare 404. → **Fixed** (`e74e503`): "This page doesn't exist" inside the app with the menu and "Go to Leads"; unknown URLs get a root page with "Go to the dashboard".
- [low] Settings — tab title was just "launchback". → **Fixed** (`e74e503`): "Settings · launchback".
- [low] Pipeline stages — "call booked" was accepted next to "Call Booked". → **Fixed** (`e74e503`): "A stage with that name already exists." (`50%_off` and `50x_off` are still told apart).
- [low] Make — "Send test event" with no address said "Couldn't reach Make". → **Fixed** (`e74e503`): "Save your Make webhook address first."
- [low] Follow-ups — completing twice logged two "Follow-up done". → **Fixed** (`588eea5`): logged once.
- [low] Ask AI — a failed question still leaves a chat holding only the question. → **Left open** (the UI uses that chat to keep the question after an error).
- [low] Payments — "The amount must be a positive amount". → **Fixed** (`588eea5`): "Use a positive amount, like 97.00".

### Pass 3 — Empty account

Pass 3: no issues (before and after the fixes). Every screen's empty state reads sensibly and nothing errors.

### Pass 4 — Bad input

- [medium] Leads, Deals, Expenses, Follow-ups — 201-character name, product name, payee or title said "Name is required" / "Name the product" / "Who did you pay?" / "Write what to do". → **Fixed** (`588eea5`): "Keep it under 120 characters" (or the field's own limit). Notes and method now say "Keep it under 500 / 40 characters" instead of zod's English.
- [medium] Leads — followers `12.7` showed the database error `invalid input syntax for type integer`. → **Fixed**: "Followers must be a whole number".
- [medium] Deals, Payments — dates like `2026-02-31` showed `date/time field value out of range`, and a sale dated `2026-02-31` was saved as March 3. → **Fixed**: "Pick a real date" everywhere.
- [medium] Leads — profile URL `javascript:alert(1)` was saved (React blocked it on the page, but the Profile button was dead). → **Fixed**: "Enter a full URL (https://…)".
- [medium] Settings → Import — CSV engagement `5` showed as **500.0%**. → **Fixed**: a plain number above 1 is a percent (5 → 5%, 2.44 → 2.44%). This changes one test the builder wrote (`pct(2.44)` was expected to stay 2.44, i.e. 244%). Settled Dec 16: "Engagement Rate" is a percent-type field in all three Airtable tables, so values come through as fractions and read correctly (see below).
- [medium] Payments — an amount like `99999999999999999` said "must be a positive amount". → **Fixed**: "That's too large for the amount".
- [low] Search — an emoji search ignored the emoji and listed everyone. → **Fixed** (`e74e503`).
- [low] Avatars — "Zoë 💪🔥" showed a broken character. → **Fixed** (`e74e503`): initials keep whole characters.
- [low] Deals — share `1e1` is read as 10%. → Left open (harmless).
- [low] Payments — a sale dated 2099 is accepted. → Left open (could be a typo, but nothing breaks).
- [low] Settings → Import — a CSV lead with a bad handle is imported without a handle and no warning; huge followers are capped at 2,000,000,000 silently. → Left open.
- Fine as is: `<script>` and `=1+1` are shown as text and escaped in exports; emoji names, niches and stage names save; negative followers, engagement over 100, bad emails, 31-character handles, unknown deal statuses and tables, Make-in bodies that aren't objects, unknown tables and over 100 records are all refused with clear messages.

### Pass 5 — Money maths

Every figure was worked out by hand first, then compared with the database, Payments, Deals, Dashboard and the exports. All match, before and after the fixes.

| Sale | Gross | Fees | Tax | Refunded | Net (hand) | Share % | Share (hand) | App |
|---|---|---|---|---|---|---|---|---|
| S1 | 100.00 | 3.20 | 7.00 | 0 | 89.80 | 25 | 22.45 | match |
| S2 | 49.99 | 1.75 | 0 | 10.00 | 38.24 | 25 | 9.56 | match, "Part refund" |
| S3 | 10.00 | 0 | 0 | 10.00 | 0.00 | 25 | 0.00 | match, "Refunded" |
| S4 | 33.33 | 0 | 0 | 0 | 33.33 | 22.56 | 7.52 | match |
| S5 | 20.01 | 0 | 0 | 0 | 20.01 | 25 → 22.56 after assigning a deal | 5.00 → 4.51 | match |
| S6 | 0.10 | 0 | 0 | 0 | 0.10 | 25 | 0.03 (2.5¢ rounds up) | match |
| Whop | 59.00 | 3.50 | 4.00 | 0 → 10.00 | 51.50 → 41.50 | 25 | 12.88 → 10.38, then on hold | match |

- Owed = earned − received: Maya $32.04 − $20.00 = **$12.04**; Leo $12.03 − $15.00 = **$2.97 overpaid**. Same on Payments, Dashboard, Deals and Ask AI.
- Disputed sale: on hold, not earned. $50 closer expense: owed unchanged. Editing a deal's %: old sales keep theirs. Duplicate Whop delivery: counted once.
- Dashboard 7d: net $148.15, earned $36.55, received $35.00. 30d: earned $44.07. All match by hand.
- [low] Payments — Owed now left out overpaid credit without saying so. → **Fixed** (`e74e503`): "Not counting $2.97 overpaid" under Owed now.
- [low] Payments / Deals — credit was "-$2.97" on phone but "$2.97 overpaid" on desktop; Deals rounded to whole dollars. → **Fixed**: "overpaid" on both, cents on Deals.

### Pass 8 — Timezone

- [high] Payments / Dashboard — in Pacific/Kiritimati (UTC+14), added a sale for today (Dec 16) → saved at 12:00 UTC, which is Dec 17 there, so it was missing from today's chart and from "You earned" (expected: on the day picked). → **Fixed** (`d7735f4`): saved at noon on that day in the workspace timezone. After: the Dec 16 sale shows on Dec 16 (chart Dec 16 earned $41.99, which includes it). Unit test added.
- [medium] Payments — sale, payment and expense dialogs defaulted the date to today in UTC, so in Kiritimati in the morning they offered yesterday. → **Fixed** (`d7735f4`): the server passes the workspace's today.
- Checked and right in both Kiritimati and Pago_Pago: follow-ups land in Overdue / Today / Upcoming by local day, "Last DM" and due times show local time, chart days line up with the local calendar, payments stay on the date entered.
- Known, not changed: sales added by hand before this fix were stored at 12:00 UTC. In UTC+12..+14 they show one day later. Nothing was migrated.

### Pass 9 — Two tabs, back/forward/refresh, double-click

- [medium] Leads — logging a DM on a lead deleted in another tab showed `Cannot coerce the result to a single JSON object`. → **Fixed** (`349009e`): "This lead no longer exists. It may have been deleted in another tab."
- [medium] Leads / Follow-ups / Stages — editing something deleted in another tab said "saved" and did nothing. → **Fixed**: the same kind of message for leads, follow-ups and stages.
- [low] Payments — a sale for a deleted creator said "creator not found"; assigning a deleted deal said "Deal doesn't belong to this sale's creator". → **Fixed**: "That creator no longer exists." / "That sale or deal no longer exists."
- [low] Payments, Deals — two identical saves sent at the same moment both go through (two sales, two payments, two deals). The Save button disables while saving, which should stop a normal double-click, but that can't be confirmed without a browser. → Left open.
- [low] Settings → Pipeline stages — moving two stages at the same time from two tabs keeps only one of the moves (no broken order). → Left open.
- Fine as is: a duplicate new-lead save gives one lead and one "already exists"; completing, snoozing or deleting a deleted follow-up is handled; deleting twice is harmless.

### Pass 10 — Fresh eyes

- [low] Deals — the header said "$44.07 earned" while Payments said $49.57, because sales with no deal aren't on any deal. → **Fixed**: "…net sales on deals (sales not yet tied to a deal are under Payments)".
- [low] `crm/README.md` was the create-next-app template. → **Fixed**: real quick start, and a note that `npx vitest run` wipes the test owner's local data.
- No "Nenbase" text in `src/`, `public/` or any screen. All other wording read cleanly.

### Also seen in round 1

- [low] Payments — `deleteRow("constructor", id)` crashed with a 500. → **Fixed** (`e74e503`): "bad kind".
- [low] Settings → Import — the first Airtable run reports 5 records as "3 new, 0 updated, 1 skipped" (Ava's second record is merged but not counted), and the second run stops listing "Warm Lead" as unknown. → Left open.

## Round 3: the items left open, now fixed (`3945f40`)

1. **Sign-in return path.** Signed out, opening `/payments?tab=sales` now goes to `/login?next=%2Fpayments%3Ftab%3Dsales`, and signing in lands on `/payments?tab=sales`. `//evil.example`, `https://evil.example`, `/\…`, control characters and `/login` all fall back to `/` (`safeNext` in `src/lib/utils.ts`, unit tests). Change to sign-in code: the middleware adds `next`, the login page passes it in a hidden field, `signIn` checks it. Nothing else in auth changed.
2. **Failed Ask AI question.** With the out-of-credit key, a first question now leaves **0** chats (was 1 holding only the question), and a failed follow-up in an existing chat leaves only the earlier question and answer. The box keeps the question for a retry.
3. **Double submit.** Forms ignore a second click or Enter until the first save finishes (`ActionForm` remembers the submit, with a 4-second safety release). Needs a browser to see; no automated test possible here.
4. **Two tabs moving stages.** Moving is now one locked database call (new migration `20261216000100_move_stage.sql`, function `move_stage`). Two moves sent at the same moment both apply (Lead Found down and Qualified up → positions 2 and 3, all distinct). Integration test `tests/integration/move-stage.test.ts`.
5. **Edge inputs.** `1e1`, `0x10`, `Infinity` are refused as numbers. Sales, payments and expenses can't be dated after today in the workspace timezone ("A sale can't be in the future"); today still works. Imports now warn: `Huge Csv: followers over 2,000,000,000, saved as 2,000,000,000`, `<script>x</script>: handle "bad handle!" isn't a valid Instagram handle, saved without one`, and on Airtable `1 row was the same person as another row in this import and was merged`.

## Engagement Rate (settled Dec 16)

- Checked in the LaunchBack CRM base: "Engagement Rate" is a **percent-type field** in Qualified Leads, Manual Check and Disqualified & Rejected. The API sends fractions (0.042 = 4.2%), and the import reads them that way. No code change needed.
- 8 of the stored values are above 1 (5 in Qualified Leads, 1 in Manual Check, 2 in Disqualified & Rejected, for example 2.44 on an 80,949-follower account). In a percent field that means 244%, which doesn't fit those accounts, so they were most likely written as "2.44 meaning 2.44%". The import's rule (above 1 → divide by 100) reads them as 2.44%, which matches.
- A few older rows from the Datalikers MCP source hold values like 0.99 and 0.53, which read as 99% and 53%. If those were meant as under 1%, they need fixing in Airtable; the CRM can't tell them apart.

## Left open

Nothing from the checklist that I can run here. Only the browser list below.

## Still needs a browser (passes 2, 6, 7 and the browser parts of 1 and 9)

- Phone width 390 px on every screen: no sideways scroll, buttons reachable, dialogs fit.
- Keyboard only and screen-reader labels: Tab order, Enter/Escape on dialogs, focus after closing.
- Dark mode and 200% zoom.
- Drag and drop on Pipeline; every dialog opening, closing and showing its errors; client-side checks such as the 20–30% warning.
- Live activity updating within 15 s; the chart and "Show table"; opening an export in a spreadsheet app; Chrome "Install".
- That the Save buttons really block a fast double-click.
- The new Deals card and "No specific deal" default in Record payment: read in the HTML and code, not seen.
- `npx playwright test` (27 e2e tests in `tests/e2e`). Some may need small updates for the new Deals wording, which I couldn't run.

## Ideas to improve the code (not done)

- One `formatMoney`-based component for money cells, so cents and the "overpaid" wording can't drift between phone and desktop again.
- Turn the leads filter code into one helper used by both the list and its count (it's duplicated now for the page-past-the-end redirect).
- Write activities only through `logActivity`, with a lint rule, so no event can skip Make again.
- Give the sale form an idempotency key, with a unique column in a new migration.
- Allow a saved `next` path after sign-in.
