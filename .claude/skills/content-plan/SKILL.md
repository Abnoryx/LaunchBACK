---
name: content-plan
description: Plan LaunchBack's Instagram content. Builds the monthly (4-week cycle) schedule (funnel stage + post type per slot) and the weekly idea brief researched with vidIQ. Use whenever the user asks what to post, for the monthly plan, the weekly plan, content ideas, or the next cycle, even if they don't say "content plan".
---
# /content-plan: monthly schedule, then weekly ideas

Strategy (approved 2026-12-06): `docs/superpowers/specs/2026-12-06-instagram-content-strategy-design.md`. Read it first. Detail lives in `reference/`; read the file for the step you're on.
- `reference/monthly.md`: building a cycle (stage + type per slot), mix rules, review.
- `reference/weekly.md`: the weekly vidIQ brief, credit budget, outputs.
- `reference/competitors.md`: competitor study, plain story and clarity test (required for ideas and scripts).
- `reference/research.md`: every rule's source and how far to trust it.

## Standing rules
- Slots: ONLY Mon 2:00 pm, Wed 12:30 pm, Thu 12:30 pm ET. Never other days or times.
- **At least 80% of posts are reels (user, 2026-12-06):** at most 20% carousels, rounded down per cycle (12 of 14 posts = 2 carousels max). Faceless. Funnel: TOFU / MOFU / BOFU. One CTA everywhere: **DM BUILD**. No rev share or money terms on posts.
- **Reel shape (account review, Fri 18 Dec):** 22-30 s; VO on frame 0 with no lead-in; line 1 = the creator's situation + a concrete image (9 words or fewer, no yes/no question); a reason to stay by 5-7 s; turn to the viewer before 12 s; one CTA with a reason, also on screen and as the caption's first line. Details and evidence grades: `reference/monthly.md` "Type rules", `reference/research.md` "Account data".
- Proof: real public comment (handle blurred, URL logged) or labelled "example". Never invent comments or results.
- **Only the user picks ideas (user, 2026-12-12):** you may only *suggest* (bank status `suggested (proposed <slot>)`). Never set `picked` yourself, not in the bank and not in a calendar row; the user picks in chat or in the Planner (`/planner`). Automations too.
- Every post: vidIQ caption, 3-5 niche hashtags, first comment, no title. Post only on the user's yes (metricool skill).
- Replies: short and structured, status block at the end.

## Flow
| # | Step | Output | Stop for user? |
|---|---|---|---|
| 1 | Cycle: copy last `content/calendar/cycle-NN_*.md`, apply `monthly.md`, use last cycle's review | `content/calendar/cycle-NN_<start>.md` | yes: approve cycle |
| 2 | Weekly brief (Fri, for next week + pre-brief next week's reel slots): `weekly.md` | `content/weeks/<ISO-week>.md` | yes: pick ideas |
| 3 | Build: reel via `/gen` (its step P reads this plan first); the rare carousel via `/gen` carousel mode | files in the run folder | per `/gen` |
| 4 | Post via the metricool skill | Metricool id in `posted.md` | yes before posting |
| 5 | Monday review: metrics into the cycle file | "Review" table | no |

## Automation
- **Friday scheduled task** `trig_012WRkFFPSZA7Bux4rjjWVUC` ("Friday content brief"): Fri 3:41 pm IST (next run Fri 1 Jan; **its pushes failed on 18 and 25 Dec** because abnoryx/launchback isn't in the task's sources, only the user can add it). Starts a fresh session, writes the brief + idea pool, pushes to `main`, sends a push notification, and stops. It never posts, schedules or builds.
- **Live research ON (user, 2026-12-07):** both tasks have the vidIQ connector attached (attached by `update_trigger` from a session that holds vidIQ; `create_trigger` couldn't). Weekly: up to 20 credits (one outlier search per stage). If credits are under 10 or vidIQ is unavailable, the run falls back to a bank-only brief and says so.
- **Monthly scheduled task** `trig_01WnBQeLRkgKsGevB97kvpKz` ("Monthly cycle draft"): the 4th of each month, 10:42 am IST (first run Mon 4 Jan 2027, about 6 h before the 5:00 pm cycle-review calendar event). Reads the ending cycle, reads post analytics from the Metricool connector (read-only) for the Review table, judges hypotheses (or says "not enough data"), drafts the next cycle (80% reels, capacity note), pushes to `main`, notifies, and stops. Live research: up to 30 vidIQ credits (max 6 outlier searches, never below 10 left) to refresh ideas. No posting, user approves the cycle. Cycles are 4 weeks, so the 4th can drift a few days from a cycle edge: the task picks the next cycle by file dates.
- Credit plan: 1 credit left on 25 Dec, renews 2 Jan 2027 (cap 150), so the 1 Jan run is bank-only; the monthly run on 4 Jan runs after the renewal. Manual vidIQ use in between can push a run into bank-only mode.
- The carousel question (Thu 17 Dec) is deferred by the user: automations leave carousel rows untouched.
