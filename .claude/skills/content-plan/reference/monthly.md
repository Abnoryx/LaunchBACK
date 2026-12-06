# Monthly schedule (one 4-week cycle = about 12-14 slots)

File: `content/calendar/cycle-NN_<start-date>.md`. A row = slot date, stage, type, working idea, CTA, proof source, status.

## Default weekday roles (from `research.md`)
| Slot | Stage | Type | Why |
|---|---|---|---|
| Mon 2:00 pm | MOFU | **Carousel** (frameworks, teardowns, checklists) | saves; fast to make, so it relieves reel throughput |
| Wed 12:30 pm | TOFU | **Reel** | reach + sends to non-followers |
| Thu 12:30 pm | BOFU (most weeks), TOFU (1 week per cycle) | **Reel**; carousel if it's a checklist ("who we build with") | converts followers to DMs |

- Target mix per cycle: about 40-45% TOFU, 35% MOFU, 20-25% BOFU. Per week: 2 reels + 1 carousel.
- Move toward BOFU only as followers and DMs grow. A cold account needs reach and proof first.
- Tag every row with its stage. A cycle with no BOFU or no MOFU row has a gap: fix it.
- Optional rows (holidays: weak days): mark "optional", skip if the asset isn't ready.

## Type rules
- **Reel:** built with `/gen` (about 30-45 s, one template group, 7-day group rest). Plan at most 2 reel builds a week.
- **Carousel:** PostZen `postType: "carousel"`, 2-10 images. Make 6-8 slides in Canva with the brand kit (red #E10600, handle launch.back). Slide 1 = the hook (9 words or fewer), last slide = the CTA. Export PNG at 1080x1350 (4:5; my assumption, not sourced). Real comment screenshots: blur handles, log the source URL.
- **Not in the schedule (needs the user's OK):** Stories. The slot rule allows only 3 slots, and Stories aren't covered by it.
- **Trial reels:** PostZen supports `trialParams` for reels on public accounts. Eligibility is unclear (200 vs 1,000 followers). Check before using.

## Building the next cycle
1. Read last cycle's Review table: sends/reach, saves, follows, DMs per stage and per type.
2. Keep the weekday roles. Change the stage mix or type only if two or more posts of that kind gave the same signal. Say what changed and why.
3. Fill working ideas from the strategy doc's idea bank and the last briefs. Leave blank rows blank; the weekly brief fills them.
4. Check the slots in `GET /posts`; skip taken ones.

## Review (fill each Monday)
| Date | Stage | Type | Reach | Non-follower % | Sends | Saves | Follows | DMs "BUILD" | Note |
Source: Instagram Insights or the PostZen/vidIQ analytics tools (check the credit cost first). No numeric targets in cycle 1; set them from the baseline at the end of it.
