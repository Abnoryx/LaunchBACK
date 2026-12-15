# Changelog

Every build round, newest first. "Checks" = what was run and passed in that round.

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
