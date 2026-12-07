---
name: content-plan
description: Plan LaunchBack's Instagram content. Builds the monthly (4-week cycle) schedule (funnel stage + post type per slot) and the weekly idea brief researched with vidIQ. Use whenever the user asks what to post, for the monthly plan, the weekly plan, content ideas, or the next cycle, even if they don't say "content plan".
---
# /content-plan: monthly schedule, then weekly ideas

Strategy (approved 2026-12-06): `docs/superpowers/specs/2026-12-06-instagram-content-strategy-design.md`. Read it first. Detail lives in `reference/`; read the file for the step you're on.
- `reference/monthly.md`: building a cycle (stage + type per slot), mix rules, review.
- `reference/weekly.md`: the weekly vidIQ brief, credit budget, outputs.
- `reference/research.md`: every rule's source and how far to trust it.

## Standing rules
- Slots: ONLY Mon 2:00 pm, Wed 12:30 pm, Thu 12:30 pm ET. Never other days or times.
- **At least 80% of posts are reels (user, 2026-12-06):** at most 20% carousels, rounded down per cycle (12 of 14 posts = 2 carousels max). Faceless. Funnel: TOFU / MOFU / BOFU. One CTA everywhere: **DM BUILD**. No rev share or money terms on posts.
- Proof: real public comment (handle blurred, URL logged) or labelled "example". Never invent comments or results.
- Every post: vidIQ caption, 3-5 niche hashtags, first comment, no title. Post only on the user's yes (postzen skill).
- Replies: short and structured, status block at the end.

## Flow
| # | Step | Output | Stop for user? |
|---|---|---|---|
| 1 | Cycle: copy last `content/calendar/cycle-NN_*.md`, apply `monthly.md`, use last cycle's review | `content/calendar/cycle-NN_<start>.md` | yes: approve cycle |
| 2 | Weekly brief (Fri, for next week + pre-brief next week's reel slots): `weekly.md` | `content/weeks/<ISO-week>.md` | yes: pick ideas |
| 3 | Build: reel via `/gen`; the rare carousel via Canva (see `monthly.md`) | files in the run folder | per `/gen` |
| 4 | Post via the postzen skill | PostZen id in `posted.md` | yes before posting |
| 5 | Monday review: metrics into the cycle file | "Review" table | no |

## Automation
- **Friday scheduled task** `trig_012WRkFFPSZA7Bux4rjjWVUC` ("Friday content brief"): Fri 3:41 pm IST (next run Fri 11 Dec). Starts a fresh session, writes the brief + idea pool, pushes to `main`, sends a push notification, and stops. It never posts, schedules or builds.
- **Known limit (11 Dec onward):** the task was created without the vidIQ connector (the org blocks connectors on this tool), so fired sessions can't call vidIQ. They fall back to a bank-only brief and say so. Fix: re-create the task in the claude.ai routines UI with vidIQ attached.
- **Monthly scheduled task** `trig_01WnBQeLRkgKsGevB97kvpKz` ("Monthly cycle draft"): the 4th of each month, 10:42 am IST (first run Mon 4 Jan 2027, about 6 h before the 5:00 pm cycle-review calendar event). Reads the ending cycle, tries read-only PostZen analytics for the Review table, judges hypotheses (or says "not enough data"), drafts the next cycle (80% reels, capacity note), pushes to `main`, notifies, and stops. No vidIQ credits, no posting, user approves the cycle. Cycles are 4 weeks, so the 4th can drift a few days from a cycle edge: the task picks the next cycle by file dates.
