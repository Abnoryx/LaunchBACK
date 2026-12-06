# Weekly brief (vidIQ-researched ideas)

When: Friday, for the NEXT week. Also pre-brief next week's reel slots (a reel needs about 7+ days; a carousel about 3). Reels are 80%+ of the plan, so most weeks need 2-3 reel pre-briefs.
File: `content/weeks/<ISO-week>.md` (e.g. `2026-W50.md`).

## Steps
1. **Load:** the cycle row(s) for the week (stage, type, working idea), last Monday's review, and `workflows/video/gen/vidiq_context.md` (the brand/ICP pack; note its CTA line still says "Comment SHOW": the CTA is now **DM BUILD**).
2. **Check credits:** `vidiq_balance` (free). Budget **20 credits a week**; the plan renews 2 Jan 2027.
3. **Research, one `vidiq_instagram_tiktok_outlier_search` (5 credits) per stage in the week**, never more than 3:
   - `platforms:["instagram"]`, `descriptionLanguage:["en"]`, `followersMax` 120000, `sort: outlier_score`, `resultsPerPlatform` 6.
   - `query` = the slot's topic; `audienceQuery` = `Culture/Region: US/UK/CA/AU English; Global: false; Demographics: educational creators 20k-100k followers, no digital product yet;`
   - Keep only English, ICP-relevant outliers. Patterns need 2+ examples.
   - Outlier search covers Reels/TikTok only. For a carousel slot, borrow the hook and topic from reel outliers; `vidiq_watch_shortform_content` on a `/p/` carousel URL costs 1 credit.
4. **Optional (max 1):** `vidiq_watch_shortform_content` (10 credits, reels) on the single best example.
5. **Write 5 ranked options per open slot:** hook (9 words or fewer), core message, why now (cite outlier URL, views x median), type, CTA, proof source. Mark a recommended pick.
6. **Check against the rules:** ICP words in the hook, no bait ("make money online"), claims backed (comments are signals; tests and purchases are stronger evidence), no money terms, proof rule met.
7. **Send the brief to the user:** top options per slot in a short table. The user picks; nothing else is built before that.

## After the pick
- Reel: `/gen` flow from step C onward (idea already chosen).
- Carousel: slide copy in a code block, then Canva build, then the user's yes.
- Captions: write with vidIQ using the funnel-specific ask: "Write an Instagram caption for a {stage} {type}: hook under 125 chars in the ICP's words, 3-5 niche hashtags, CTA {CTA}, first comment as a question."
- Log picks with `python3 -m gen.learn pick <run>` for reels.

## Brief template
```
# Week <ISO> (<Mon date> - <Sun date>)
Credits at start / spent: x / y
| Slot | Stage | Type | Status |
## <Slot>: options (ranked)
1. Hook | message | evidence | CTA | proof   <- recommended
...
## Pre-brief: next week's reel slots
## Decisions needed from the user
```
