# Monthly schedule (one 4-week cycle = about 12-14 slots)

File: `content/calendar/cycle-NN_<start-date>.md`. A row = slot date, stage, type, working idea, CTA, proof source, status.

## Hard rules
- **At least 80% reels** (user, 2026-12-06). Carousels are capped: 14 slots = 2, 12 slots = 2, 10 slots = 2 (count after skipping optional rows; recheck 80%).
- Slots only Mon 2:00 pm / Wed 12:30 pm / Thu 12:30 pm ET.
- Every row has a stage tag. A cycle with no MOFU or no BOFU row has a gap: fix it.

## Default weekday roles (hypotheses, see `research.md` audit)
| Slot | Stage | Type |
|---|---|---|
| Mon 2:00 pm | MOFU | Reel. Carousel on at most 2 Mondays per cycle (framework or checklist that reads better as slides) |
| Wed 12:30 pm | TOFU | Reel |
| Thu 12:30 pm | BOFU (most weeks), TOFU (1 week per cycle) | Reel |

- Starting stage mix: about 40-45% TOFU, 35% MOFU, 20-25% BOFU. This is an assumption, not a proven ratio. The one supported principle: hard promotion underperforms, so BOFU posts teach the process, they don't hard-sell.
- Move toward BOFU only as followers and DMs grow.
- Optional rows (holidays: weak days): mark "optional", skip if the asset isn't ready, then recheck the 80%.

## Capacity check (do it before locking a cycle)
- Reels = `/gen` builds. A template group rests 30 days (user, 7 Dec; `python3 -m gen.usage`), so N reels a week needs N groups. Groups seen on 6 Dec: gen, sells, hormozi (psych/stop to be restored). More EarnEdits sets are on the way.
- Cycle 1 needs 8 new reel builds (about 2 a week); cycle 2 needs 12 (3 a week = every slot). If the groups can't cover it, say so before the cycle starts, don't downgrade to carousels silently.
- Variety risk: only 3 groups means 3 looks; the house style layer holds them together.

## Type rules
- **Reel:** **22-30 s** (was 30-45 s; changed Fri 18 Dec after our own data: average watch was ~8 s on 31-41 s reels). One template group, built with `/gen`; cut scenes from the end to hit the length. Real screenshots go in as assets (comment proof: blur handles, log the URL).
  - **First 3 s:** VO starts on frame 0 (no lead-in, no "..." pause); on-screen hook fully readable by 0.3 s; hook = spoken = on-screen, 9 words or fewer.
  - **Line 1:** the creator's situation (teach, your feed, your comments) + one concrete image. No bare claim, no yes/no question.
  - **By 5-7 s:** a secondary hook (a promise or a mystery the body pays off). **Before 12 s:** turn to the viewer.
  - **CTA:** one ask with a reason (follow for a weekly series; save for a use). Also on screen and as the caption's first line, because most viewers never reach the last line. TOFU: follow with a reason (send-ask paused, see `research.md` E2). MOFU: save + follow. BOFU: DM BUILD.
  - **MOFU:** give the viewer a thing to keep (a ranking, a 3-way read, a test) so a save has a reason.
- **Carousel (rare):** Metricool carousel post, 2-10 images. 6-8 slides built by `/gen` carousel mode (`gen/reference/carousel.md`). Slide 1 = hook (9 words or fewer), last slide = CTA. Export 1080x1350 (4:5, my assumption).
- **Not in the schedule (needs the user's OK):** Stories.
- **Trial reels:** Instagram trial reels (check whether Metricool's connector can set them; else post them by hand in Instagram). Eligibility unclear (200 vs 1,000 followers). Check before using.

## Building the next cycle
1. Read last cycle's Review table and the Experiment log in `research.md`.
2. Keep the roles. Change the stage mix, a hook formula or a type only if the data says so (rule in the audit). Say what changed and why.
3. Check the 80% reels rule and the capacity check.
4. Suggest working ideas from the idea bank and the last briefs: set those bank rows to `suggested (proposed <slot>)`, never `picked` (only the user picks). Leave blank rows blank.
5. Check the slots in `GET /posts`; skip taken ones.

## Review (fill each Monday)
| Date | Stage | Type | Reach | Non-follower % | Skip rate | Avg watch time / length | Sends | Saves | Follows | DMs "BUILD" | Note |
Source: Instagram Insights, or the Metricool connector's analytics or vidIQ (check the credit cost first). No numeric targets in cycle 1; compare each post to the account's own median.
