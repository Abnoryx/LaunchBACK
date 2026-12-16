# launchback — 10-pass check

For whoever runs the check (a person or another AI tool). **Only test and write down problems; don't change code.** Put findings in `crm/CHECK-RESULTS.md`, using the format at the bottom.

## 1. Run it locally
Needs Node 22+ and Docker.
```bash
cd crm
npm install
npx supabase start            # local database + login (Docker)
cp .env.example .env.local    # fill from `npx supabase status`; APP_ENCRYPTION_KEY = `openssl rand -hex 32`; APP_URL=http://localhost:3000
# add to .env.local: TEST_OWNER_EMAIL=owner@launchback.test and TEST_OWNER_PASSWORD=<any 10+ chars>
npm run db:reset              # fresh database + creates that owner login
node tests/mock-openrouter.mjs &   # fake AI (port 4010)
node tests/mock-airtable.mjs &     # fake Airtable + fake Make (port 4011)
OPENROUTER_BASE_URL=http://127.0.0.1:4010/api/v1 AIRTABLE_API_URL=http://127.0.0.1:4011/v0 \
MAKE_TEST_HOOK_PREFIX=http://127.0.0.1:4011/make-hook/ npm run dev
```
Open http://localhost:3000 and sign in with `TEST_OWNER_EMAIL` / `TEST_OWNER_PASSWORD` from `.env.local`.
The automated tests must stay green: `npx vitest run` and `npx playwright test`.

Fake keys for the mocks (never use real ones):
- AI key: `sk-or-v1-mock-valid-0000000000` (works), `sk-or-v1-mock-broke-0000000000` (out of credit)
- Airtable: token `patMockValid0000.mock0000000000000000000000`, base `appMockBase000001`
- Make webhook: `http://127.0.0.1:4011/make-hook/abcdefghij123`
- Instagram (mock Graph API, `node tests/mock-instagram.mjs &`, port 4012, run the app with `INSTAGRAM_GRAPH_URL=http://127.0.0.1:4012/v23.0`): access token `IGAAmockValid00000000000000000000`, any 32-character app secret; users `9900001` = @mia.mock, `9900002` = @noah.mock

## 2. The 10 passes
Each pass covers **every screen** below. Change the angle each time:

| Pass | Angle |
|---|---|
| 1 | Desktop (1440 px), happy path: do every action once |
| 2 | Phone width (390 px): nothing scrolls sideways, buttons reachable, dialogs fit |
| 3 | Empty account: every empty state makes sense, no errors |
| 4 | Bad input: blank, too long (200+ chars), negative and huge numbers, emoji, `<script>`, `=1+1` |
| 5 | Money maths: check every total by hand (see rules below) |
| 6 | Keyboard only + screen reader labels: Tab through, Enter/Escape on dialogs |
| 7 | Dark mode (OS setting) + 200% browser zoom |
| 8 | Timezone: Settings → Pacific/Kiritimati, then Pacific/Pago_Pago; check "today", follow-ups, chart days |
| 9 | Two tabs at once + back/forward/refresh mid-action + double-clicking save buttons |
| 10 | Fresh eyes: read every word on every screen; anything confusing, wrong or "Nenbase" text |

## 3. Screens and what to check
- **Login**: wrong password message; signed-out visits to any page go to login.
- **Dashboard**: 7d/30d/90d/All change the numbers; KPI % change; chart + "Show table"; Live activity updates within 15 s; Ask AI box pre-fills /ai.
- **Leads**: add (name required, handle cleaned of @, duplicate handle refused), edit, search, filter, sort, open a lead, stage change, log DM, Export CSV opens in a spreadsheet correctly.
- **Pipeline**: drag/move between stages, counts, follow-up dates on cards.
- **Deals**: add/edit, share %, status, Whop product ids.
- **Payments**: four tabs; add sale (fees/tax/refund), "Needs a deal" queue + assign, record payment, add expense, delete with confirm, the exports.
- **Follow-ups**: overdue/today/upcoming, add, edit, snooze, complete/undo, sidebar badge.
- **Ask AI**: setup screen, bad key, out-of-credit key, valid key answers with real numbers, new chat, delete chat. The key must never appear on the page.
- **Settings**: business form validation; stages add/rename/move/delete (in-use stage refused); phone app section; AI key; Whop webhook + secret; Make out (test event) and in (key shown once); Airtable import twice (second run: 0 new); CSV import with a bad file, a non-CSV file and a good file.
- **Phone app**: Chrome menu → Install; opens full screen.

Money rules (pass 5): net = gross − fees − tax − refunded (never below 0). Your share = net × share %, rounded to the cent, per sale. Disputed sales are "on hold" and not owed. Owed = earned − received. Expenses never reduce what a creator owes.

## 4. Results format (`crm/CHECK-RESULTS.md`)
```
## Pass N — <angle>
- [severity: high|medium|low] <screen> — <what you did> → <what happened> (expected: <what should happen>)
```
High = wrong money, data loss, a secret shown, page crash. Medium = broken action or confusing flow. Low = wording or layout.
If a pass finds nothing, write "Pass N: no issues".
