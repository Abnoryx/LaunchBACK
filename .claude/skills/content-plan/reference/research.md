# Research and claim audit (6 Dec 2026)

**Honest summary: nothing here is proven for @launch.back.** Platform facts are official; most "best practices" are vendor-blog data that conflict with each other; our own stage mix, weekday roles and hook formulas are hypotheses until our data says otherwise. This file says which is which and how each gets tested.

Grades: **PROVEN** = official platform statement or the API spec. **SUPPORTED** = several sources agree, but vendor data. **HYPOTHESIS** = no good evidence; we test it.

## Claim audit
| # | Claim / rule | Grade | Evidence | Refinement / test |
|---|---|---|---|---|
| 1 | Three funnel stages, tag every post by stage | PROVEN (standard model) | [HubSpot](https://blog.hubspot.com/marketing/content-for-every-funnel-stage), [SEJ](https://www.searchenginejournal.com/content-marketing-funnel/475935/) | Keep |
| 2 | Stage mix 40-45 / 35 / 20-25 | **HYPOTHESIS** | No source gives a social split. 80/20 is a convention, not a tested ratio. Stanford GSB (100K+ posts): discount-style promotion drew little engagement; human-sounding brand-personality content drew a lot. Metricool: promo is the worst category (vendor, no method) | Keep the principle: value-first, BOFU teaches the process and doesn't hard-sell. Test E5 |
| 3 | Sends per reach is a top ranking signal | PROVEN | Mosseri: sends per reach is one of the most important signals; the rate matters more than the count ([Influencer Marketing Hub](https://influencermarketinghub.com/instagram-sends-per-reach-playbook/), [SEJ](https://www.searchenginejournal.com/instagram-algorithm-shift-why-sends-matter-more-than-ever/521389/)) | Keep: TOFU reels are designed to be sent to a creator friend |
| 4 | "3-5x a like" weight for sends; a send-ask CTA lifts sends | **HYPOTHESIS** | Multipliers unsourced; no controlled study of CTA lift. A "community-specific claims get ~10x share rate" figure is anecdotal | Refine: name the ICP in the hook ("you teach a skill and..."), and test E2 |
| 5 | Watch time and the first 3 seconds drive reach | PROVEN (signal), no benchmark. Our data (18 Dec): 63.6% skip in 3 s on michelin_gen | Meta defines skip rate = views skipped in the first 3 s / initial plays. Instagram publishes no benchmark; a "good" number is vendor opinion | Refine: judge only against our own median skip rate (the Insights number); never against a quoted target |
| 6 | Reel length ~~30-45 s~~ **22-30 s** (18 Dec) | SUPPORTED, conflicting. Our data: ~8 s average watch on 31-41 s reels | Socialinsider: 45-60 s highest engagement rate; others: 7-15 s for completion, 30-60 s for explanation. No head-to-head completion study for educational reels | Keep 30-45 s. Test E1 (one ~20 s TOFU reel). Always read avg watch time / length |
| 7 | A face in the first 3 s helps retention | SUPPORTED (vendor) | Emplifi data via Social Media Today: about +10% on 10-second views; Submagic: +35%; the two disagree | We are faceless: compensate with kinetic text and the voice from frame 0. Don't claim the penalty is measured |
| 8 | Reels for reach, carousels for saves | SUPPORTED, conflicting | Buffer, Metricool, Socialinsider favour carousels on engagement/saves; a 700K-post study found shares equal. Reels lead on reach | **Irrelevant to the 80% rule:** reels are 80%+ by the user's choice. Carousels only where a 3-step framework reads better as slides |
| 9 | 3 posts/week is a floor for a new account | SUPPORTED | Buffer (2M posts): 3-5 a week; slot rule caps us at 3 | Keep |
| 10 | Weekday roles (Mon MOFU, Wed TOFU, Thu BOFU) | **HYPOTHESIS** | Posting-day studies are mixed; no study maps funnel stage to weekday | Keep for planning only; E5 compares stages irrespective of weekday |
| 11 | Hook formulas (contrast, "X is a purchase signal", named method) | **HYPOTHESIS** (outlier-supported) | vidIQ outliers: contrast and named-framework hooks repeat (@wealthhrealm, @bennettccoyne, @insightsocialmm), but their audiences are mostly side-hustle seekers aged 18-35, not our ICP | Tag each reel's hook type; test E4 |
| 12 | Plain "DM BUILD", no automation | **HYPOTHESIS** | Meta allows comment-to-DM only via private replies (1 per comment, 7 days); no conversion benchmark exists. Metricool's free plan has no comment automation, so replies stay manual | Test E3 in cycle 2 (compliance check first) |
| 13 | Comments are signals, tests and purchases are stronger evidence | PROVEN (our Playbook) | Playbook operating principle | Keep: "signal" language, point to a test |
| 14 | Carousel: 2-10 images, first comment supported; reel trial params | PROVEN | Instagram limits (posting now via Metricool) | Keep |
| 15 | Trial reels show to non-followers first | PROVEN, eligibility unclear | [Meta](https://about.fb.com/news/2024/12/trial-reels-try-content-non-followers-first/); 200 vs 1,000 followers conflicts | Check eligibility, then consider for TOFU reels |
| 16 | New-account habits (daily niche comments, slow follows, first 9 tiles) | **HYPOTHESIS** (anecdotal) | Growth guides, [Buffer](https://buffer.com/library/instagram-growth/) | Cheap to do; track follows from profile visits |

## Account data (Fri 18 Dec, the user's vidIQ metrics, last 30 days, 5 reels; 2 with broken data ignored)
- 155 views, 0 follows, 0 saves, 0 shares, 4 comments. monkey_jar (DgxsaRViz29) had 122 of the 155 views.
- Average watched: 20.6% (monkey_jar), 22.9% (michelin_gen) on ~40 s reels = about 8 s. Nothing finished above 32.6%. 63.6% skip in the first 3 s (michelin_gen).
- **What this proves (descriptive, our account):** viewers leave in the first 3 s and by ~8 s; an end CTA after 30 s is heard by few.
- **What it does not prove:** why (hook wording vs visual vs length vs topic), that shorter reels will hold better, or that any CTA wording works or fails (155 views is too few for sends, saves or follows to show).
- Changes made: reel shape in `monthly.md` (22-30 s, frame-0 VO, ICP + concrete image in line 1, secondary hook by 5-7 s, CTA on screen + caption line 1). Judge them with the rule below once 3 reels of the new shape are out.

## How a hypothesis gets judged (small samples)
- 14 posts can't give statistical proof. Don't pretend.
- Baseline: the account's own **median** for reach, sends/reach, saves/reach, skip rate, after the first 6 posts.
- A kind of post (stage, hook type, CTA, length) needs **at least 3 posts** before any judgment.
- Keep it if it beats the median on 2 of 3 signals (sends/reach, saves/reach, skip rate) in 2 of its first 3 posts. Change it only if all 3 are below the median.
- Compare against outlier research only for ideas, never as targets.

## Experiments (log results in the cycle's Review table)
| ID | Question | How | Cycle |
|---|---|---|---|
| E1 | Does a shorter reel hold better? | Since 18 Dec every reel is 22-30 s; compare avg watch time / length AND avg watch seconds with the 5 old ~40 s reels (baseline ~21% / ~8 s) | 1 (from Mon 21 Dec) |
| E2 | Does an explicit "send to a creator friend" CTA lift sends? | Result 18 Dec: 0 sends in 5 tries at 155 views: **not enough data** (any CTA would likely show 0 at this reach). Paused while E6 runs; retry once a reel passes ~1,000 views | 1 |
| E3 | "DM BUILD" vs comment keyword | Alternate on 2 BOFU reels each; count qualified DMs. Check Meta rules first | 2 |
| E4 | Which hook type holds best? | Tag each reel: contrast / question / claim / story; compare skip rate after 6 reels | 1-2 |
| E6 | Does a follow CTA with a reason (weekly series) earn follows? | TOFU/MOFU reels from 21 Dec end on "Follow, we ... every week", on screen + caption line 1; count follows per reel vs the 0 baseline | 1-2 |
| E5 | Which stage earns what? | Compare TOFU vs MOFU vs BOFU on sends, saves, follows, DMs | 1-2 |

## Not found anywhere
2026 benchmarks for keyword-DM conversion, carousel slide count vs saves, a social funnel-mix ratio, or an official skip-rate target. Don't quote numbers for these.

## Sources
[HubSpot](https://blog.hubspot.com/marketing/content-for-every-funnel-stage) · [SEJ funnel](https://www.searchenginejournal.com/content-marketing-funnel/475935/) · [SEJ sends](https://www.searchenginejournal.com/instagram-algorithm-shift-why-sends-matter-more-than-ever/521389/) · [Influencer Marketing Hub](https://influencermarketinghub.com/instagram-sends-per-reach-playbook/) · [Buffer algorithm](https://buffer.com/library/instagram-algorithm/) · [Buffer frequency](https://buffer.com/resources/how-often-to-post-on-instagram/) · [Buffer reach vs engagement](https://buffer.com/resources/instagram-reach-engagement-analysis/) · [Metricool trends](https://metricool.com/instagram-trends/) · [Metricool reel analytics](https://metricool.com/instagram-reel-analytics/) · [Socialinsider reel length](https://socialinsider.io/blog/instagram-reels-length/) · [Social Media Today (presence)](https://socialmediatoday.com/news/human-speech-and-presence-help-drive-reels-engagement/815381) · [Stanford GSB](https://gsb.stanford.edu/insights/social-media-sell-your-brand-not-your-stuff) · [Dash Social](https://www.dashsocial.com/blog/how-often-should-you-post-on-instagram) · [Fanpage Karma](https://www.fanpagekarma.com/insights/instagram-format-reach/) · [Planoly](https://www.planoly.com/blog/is-comment-to-dm-allowed-on-instagram.md) · [ManyChat](https://manychat.com/blog/instagram-dm-automation-rules/) · [Meta trial reels](https://about.fb.com/news/2024/12/trial-reels-try-content-non-followers-first/) · PostZen OpenAPI spec · vidIQ outlier searches (6 Dec 2026).
