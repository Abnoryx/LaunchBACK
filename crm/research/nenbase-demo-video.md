# Nenbase demo video vs launchback (2026-12-22)

Source: public "Nenbase Demo" video on nenbase.ai (Wistia `8pnajdj6g7`, 23:13, 1080p).
Method: every frame scanned; 697 frames (1 per 2 s) read by 8 agents with the full caption transcript, plus 1 agent cataloguing our code.
Clean-room: features described in our own words; no copy, assets or customer data taken.

## What the video shows (in order)
| Time | Area |
|---|---|
| 0:00–2:27 | Dashboard: cash vs revenue chart, team leaderboard, booked/show/close tiles, Today + Upcoming meetings |
| 2:28–4:21 | CRM kanban: card quick actions, call forms (book/cancel/confirm/end-of-call), lead drawer with **AI brief** |
| 4:22–5:41 | Contacts table, huge filter panel, smart views, lead statuses, AI **Drafts** queue, floating assistant, inbox |
| 5:42–7:02 | Sales calls log + calendar + call drawer (recording/transcript from Fathom) |
| 7:03–8:20 | Events (tracked actions as a typed table), Payments ledger, per-role commission split, Payouts |
| 8:21–9:22 | Dashboard sub-tabs: sales funnel, team & attribution, dialer stats, speed-to-lead, AI dashboard builder |
| 9:28–10:39 | Agency accounts, Instagram / YouTube / Meta Ads analytics, website funnel tracking, Students board |
| 10:42–11:09 | Payment links, expenses, payout formula per line, pre-payout checklist, upcoming instalments calendar |
| 11:11–14:15 | Automations ("Nengine"): folders, branching canvas, iOS push, desktop overlay assistant, live activity |
| 14:16–15:27 | Blueprint import (whole account template) with auto-mapping and a dry review |
| 15:28–18:29 | Automation step config, Dialing Center (live rep presence, per-rep action log) |
| 18:30–20:45 | Tasks, Forms (one question per screen), Email (domains, stats, campaigns), 66 integrations, Settings |
| 20:46–23:13 | Webcam outro: done-for-you migration, 1:1 support channel, CTAs |

## Where we already match or lead
- Rev-share money model: deal terms, share snapshotted per sale, buyout, non-compete, frozen monthly statements, creator read-only page. Nenbase has nothing creator-deal shaped.
- Instagram DM first: DM inbox, Log DM, reply rate by opener and niche, gone-quiet buckets, screenshot-to-lead AI.
- Airtable two-way sync, Whop webhook + nightly check, Make, MCP.
- Dashboard deltas vs previous period, live activity feed, Today page, audit log, PWA with share target.

## Gaps worth building (ranked for a solo owner doing creator deals)
1. **Cmd+K search / command palette.** They have it everywhere; we have none (sidebar "Search" only opens /leads).
2. **AI lead brief on the lead page.** Score /100 with a one-line reason, a "next step" with a deadline, who they are / what they want, activity counts. Our score is a typed number.
3. **Lead drawer over the board/list** with prev/next stepping (1 / 210), instead of leaving the page. Plus hover quick actions on pipeline cards (Log DM, follow-up, book call).
4. **AI drafts queue.** AI proposes actions (stage move, follow-up, note, DM text); you accept or dismiss in one list. We only have confirm buttons inside AI chat.
5. **Saved views + richer filters** (stage, niche, followers, engagement, last reply, has deal, owed money, quiet days). Ours: search + stage filter + 5 sorts.
6. **Lost reason / status separate from stage.** `lost_reason` exists in the DB but no screen shows or edits it.
7. **Statement/payout transparency.** Show the formula per line, e.g. `(net sales − refunds) × 30% = owed`, in plain English, and add a short checklist gate before marking a statement Sent/Paid.
8. **Dashboard additions:** info tooltip on every metric, a monthly goal ring (target, pace, days left), and a stage-conversion funnel (DM sent → replied → call → deal → launched).
9. **Speed-to-reply metric:** time from form submit / new DM to your first reply, median and % within 1 h.
10. **Automations v2:** multi-step with branches, wait periods, a "test step" dry run, per-run log, and a banner saying why a rule can't go live. Ours: one action per rule.
11. **Auto-link late Whop sales:** suggest the creator/deal for sales in "Needs a deal" (their "match later payments").
12. **Web push notifications** (PWA) for new DM reply, form submission, sale.
13. **Onboarding status checklist in Settings** (Airtable, Whop, Instagram, AI key connected?).
14. **Forms:** one-question-per-screen public form and a completion % column.
15. **Polish patterns:** illustrated empty states with one sentence + one button, skeleton loaders, consequence text under each setting, explain-why notes on disabled buttons.

## Not worth copying for us
Dialer / power dialer, rep presence tracking, team commission splits, agency sub-accounts, email campaigns, Meta Ads, website funnel tracking, student fulfilment board, blueprint templates. These serve multi-rep call-sales teams, not one owner running creator deals.

## Their weak spots to avoid
- Filter panel is a very long chip wall; search is the only practical way in.
- Tiny low-contrast grey text; wide tables scroll sideways with no frozen first column.
- Raw activity labels ("Interaction · Button").
- Several headline claims not shown working: AI drafts (empty), AI form auto-fill, "set up in 3 seconds" (automations import as drafts), call takeover.
