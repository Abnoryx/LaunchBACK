# Weekly brief (vidIQ-researched ideas + idea bank)

When: Friday, for the NEXT week. Also pre-brief next week's reel slots (a reel needs about 7+ days; a carousel about 3). Reels are 80%+ of the plan, so most weeks need 2-3 reel pre-briefs.
Files: `content/weeks/<ISO-week>.md` (the brief) and `content/ideas/bank.md` (every idea ever generated).
Runs by hand (`/content-plan`) or from the Friday scheduled task (it stops after the push; the user picks).

## Steps
1. **Load:** the cycle row(s) for the week (stage, type, working idea), last Monday's review, the **saved ideas in the bank**, and `workflows/video/gen/vidiq_context.md` (brand/ICP pack; its CTA line still says "Comment SHOW": the CTA is now **DM BUILD**).
2. **Check credits:** `vidiq_balance` (free). Budget **20 credits a week**; the plan renews 2 Jan 2027. If under 10, write the brief from the bank only, say so, and stop.
3. **Research, one `vidiq_instagram_tiktok_outlier_search` (5 credits) per stage in the week**, never more than 3:
   - `platforms:["instagram"]`, `descriptionLanguage:["en"]`, `followersMax` 120000, `sort: outlier_score`, `resultsPerPlatform` 6.
   - `query` = the stage's topic; `audienceQuery` = `Culture/Region: US/UK/CA/AU English; Global: false; Demographics: educational creators 20k-100k followers, no digital product yet;`
   - Keep only English, ICP-relevant outliers. Patterns need 2+ examples.
   - **Study what worked for competitors** (user, 25 Dec): follow `competitors.md` §1. Every suggested idea names the reel it learned from and our twist, or says "no competitor evidence".
   - Outlier search covers Reels/TikTok only. For a rare carousel slot, borrow topic and hook from reel outliers.
4. **Optional (max 1):** `vidiq_watch_shortform_content` (10 credits) on the single best example.
5. **Generate a pool of about 15 ideas** (5 per stage: TOFU, MOFU, BOFU), not just the slot's idea. Default type = reel. Each idea: hook (9 words or fewer), core message, why now (outlier URL, views x median, or the bank/Playbook source), CTA, proof source. Don't repeat a hook already in the bank.
6. **Rank and suggest:** mark a recommended idea for each open slot (this week + pre-brief). The rest stay in the pool. Never mark anything `picked`: only the user does.
7. **Check against the rules:** ICP words in the hook, no "make money online" bait, claims backed (comments are signals; tests and purchases are stronger evidence), no money terms or rev share, proof rule met, no promise of results.
8. **Write the bank:** append all new ideas to `content/ideas/bank.md` with status `new`; set recommended ones to `suggested (proposed <slot>)`. Never delete rows.
9. **Send the brief:** a short table of the picks per slot, the full pool linked. The user picks; nothing is built before that.

## Idea bank (`content/ideas/bank.md`)
| Column | Meaning |
|---|---|
| ID | I-001, I-002, ... never reused |
| Stage / Type | TOFU, MOFU, BOFU / Reel (default) or Carousel (rare, 80% reels rule) |
| Hook, Message, CTA, Evidence | as in step 5 |
| Status | `new` (generated) → `suggested` (recommended for a slot) → `picked` (only the user sets this: chat or Planner) → `used` (posted) · `saved` (user likes it, keep for later) · `dropped` (user said no) |
| Added / Source | date and brief file |
- **User marks:** "pick X", "save Y", "drop Z", in chat or in the Planner **Ideas** tab (13 Dec). The tab lists every bank idea by funnel level (TOFU/MOFU/BOFU). Suggested ones sit on top with Accept (puts it in its proposed post, i.e. `picked`), Save (`saved`) and Reject (`dropped`). So every idea MUST go in the bank with its Stage, and a suggestion MUST use the exact form `suggested (proposed Mon 21 Dec)`, or the app can't place it. Ideas the user likes but doesn't pick this week become `saved`.
- **Reuse first:** each brief starts from `saved` ideas (and good `new` ones) that fit an open slot. Refresh the evidence if it's over 4 weeks old. Reuse saves credits.
- **Don't reuse** `used` or `dropped` ideas, and don't use two ideas with the same hook in one cycle.

## After the pick
- Reel: `/gen` flow from step C onward (idea already chosen).
- Rare carousel: slide copy in a code block, then `/gen` carousel mode, then the user's yes.
- Captions: write with vidIQ with the funnel-specific ask: "Write an Instagram caption for a {stage} {type}: hook under 125 chars in the ICP's words, 3-5 niche hashtags, CTA {CTA}, first comment as a question."
- Log picks with `python3 -m gen.learn pick <run>` for reels. Set the bank row to `picked`, then `used` after posting.

## Brief template
```
# Week <ISO> (<Mon date> - <Sun date>)
Credits at start / spent: x / y
| Slot | Stage | Type | Status |
## Picks (recommended per open slot)
| Slot | Idea ID | Hook | Why |
## Pool (about 15 ideas, all added to the bank)
## Pre-brief: next week's reel slots
## Decisions needed from the user
```
