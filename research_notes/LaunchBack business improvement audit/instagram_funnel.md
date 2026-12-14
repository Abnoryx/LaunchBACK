# Instagram growth and DM funnel for LaunchBack (@launch.back): research and audit of the current plan

Researched 2026-12-14. Scope: what Instagram rewards in 2025-2026, faceless vs face trust, the DM-funnel mechanics, an audit of the cycle 1-2 plan, and a weekly scorecard.

**Data limits (read first)**
- **No account analytics were read.** vidIQ returned "Not enough credits" (1 credit left; each Instagram analytics call costs 5). Nothing was charged. Nothing in the repo records reach, views or followers for @launch.back either; the review tables in `content/calendar/cycle-01_2026-12-07.md` are empty. Every audit point below is judged against best practice only, not against the account's own numbers.
- **Some sites were blocked.** socialmediatoday.com and socialinsider.io would not resolve in this session, so figures from them come from search-result summaries and were not read in full. Most sources are trade press or vendors that sell social tools; each finding says which kind of source it is.
- Repo files read: `workflows/video/gen/vidiq_context.md`, `.claude/skills/postzen/icp.md`, `docs/superpowers/specs/2026-12-06-instagram-content-strategy-design.md`, both cycle files, `content/ideas/bank.md` (first ~25 rows), `workflows/video/REQUIREMENTS.md`.

## 1. What does the 2025-2026 Instagram algorithm reward?

### Takeaway
Mosseri has named three main ranking signals: watch time, likes per reach and sends per reach. Sends (DM shares) matter most for reaching non-followers. Trial Reels, carousels with music, keyword captions and original content are the levers Instagram confirms. Hashtags now help classify posts and are capped at five; Mosseri says they do not add reach.

### Cited findings
- **Top three signals.** Mosseri: "The top three signals that matter most for ranking are watch time, likes and sends." He advised watching average watch time, likes per reach and sends per reach in Insights (early-2025 video series, secondhand) — [Social Media Today](https://www.socialmediatoday.com/news/instagram-shares-algorithm-insights-2025/738034/); [Buffer algorithm guide](https://buffer.com/resources//instagram-algorithms/)
- **Sends.** Mosseri called sends per reach "one of the most important signals we use in ranking". Sources date the remark to mid-2024 or Feb 2025 — [Search Engine Journal](https://www.searchenginejournal.com/instagram-algorithm-shift-why-sends-matter-more-than-ever/521389/); [Uppbeat](https://uppbeat.io/blog/creator-news/whats-working-on-instagram-right-now-carousels-and-sends-says-adam-mosseri); [InfluencerMarketingHub](https://influencermarketinghub.com/instagram-sends-per-reach-playbook/)
- **Likes vs sends.** Commentators read likes as weighing slightly more for reach among followers and sends slightly more for non-followers. Mosseri says the rate matters more than the raw count. Secondhand only — [Social Media Today](https://socialmediatoday.com/news/instagram-engagement-rates-provide-insight-into-reach/821170/); [t3n](https://t3n.de/news/?p=1671110)
- **Watch time counts seconds as well as percentage.** Mosseri is quoted: "We look at not only the percentage of the video that is watched, but also just the number of seconds." Secondhand — [onlinemarketing.de](https://onlinemarketing.de/social-media-marketing/instagram-so-wichtig-sind-watched-seconds)
  - The widely repeated "3-second hold" and "60% retention" thresholds come from vendor blogs. I could not trace them to Instagram — [Opus](https://www.opus.pro/blog/instagram-reels-hook-formulas); [ManyChat](https://manychat.com/blog/instagram-reel-algorithm/)
- **Skip rate is now an official Insights metric.**
  - Since Aug 2025 Reels show Retention and Skip Rate, the share of views that skipped within the first 3 s. Skip rate replaced view rate — [Social Media Today](https://www.socialmediatoday.com/news/instagram-adds-retention-insights-reels/758464/); [exchange4media](https://www.exchange4media.com/influence-zone-news/instagram-introduces-skip-rate-new-metric-to-make-brandcreator-conversations-tougher-146829.html)
  - Added to the Graph API on 3 Dec 2025 — [Meta for Developers](https://developers.facebook.com/blog/post/2025/12/03/instragram-api-updates/)
  - Share rate and skip rate appear in the reorganised 2026 Insights view (Apr 2026 report) — [onlinemarketing.de](https://onlinemarketing.de/social-media-marketing/instagram-fuehrt-neue-kpis-ein-skiprate-sharerate-insights-reels-posts)
- **Trial Reels** go to non-followers first.
  - Launched globally Dec 2024 — [Meta newsroom](https://about.fb.com/news/2024/12/trial-reels-try-content-non-followers-first/); [Instagram Creators blog](https://creators.instagram.com/blog/instagram-trial-reels)
  - Mosseri cites an internal analysis of 400k+ creators: after trying Trial Reels, 40% posted Reels more often, and 80% of those saw higher reach from non-followers (company data) — [Instagram](https://about.instagram.com/blog/announcements/inspiring-instagram-creativity)
  - Auto-share to followers if a trial does well in its first 72 h. Trials can now be scheduled — [Buffer](https://buffer.com/resources/instagram-trial-reels/); [Social Media Today](https://socialmediatoday.com/news/instagram-allows-creators-to-schedule-trial-reels/816549/)
  - **Eligibility conflicts.**
    - Launch post: every professional account — [Meta](https://about.fb.com/news/2024/12/trial-reels-try-content-non-followers-first/)
    - Later Mosseri comment: 1,000+ followers and a public account — [search summary of Social Samosa](https://www.socialsamosa.com/news-2/instagram-introduces-wider-access-trial-reels-9493132)
    - Some guides: 200 followers for a professional account — [Planoly](https://www.planoly.com/blog/how-to-post-a-trial-reel-on-instagram)
    - All sources agree the account must be eligible for recommendations.
- **Carousels.**
  - Mosseri recommends carousels for reach: more frames give more chances for engagement. A carousel someone scrolled past can come back showing slide 2. A carousel with music is eligible for the Reels tab — [Uppbeat](https://uppbeat.io/blog/creator-news/whats-working-on-instagram-right-now-carousels-and-sends-says-adam-mosseri); [Social Media Today](https://www.socialmediatoday.com/news/ig-chief-recommends-posting-carousels-improve-reach/730232/)
  - Nuance (Aug 2026 Q&A, single secondary source): music raises reach only through engagement and that surface eligibility, not as a boost of its own — [Kontentino](https://www.kontentino.com/lt/klausimai-ir-atsakymai/muzika-instagram-postams-reach/)
- **Format reach by account size.**
  - Socialinsider, 140k business Reels, Jan-Jun 2026: for 1K-5K follower accounts, reach rate was Reels 9.78%, carousels 8.80%, images 7%. At 50K-100K, carousels (5.85%) edge Reels (5.60%) — [Socialinsider via search](https://www.socialinsider.io/blog/instagram-reels-benchmarks/)
  - Metricool: Reels reach ~29% more people than carousels in 2026 — [Metricool newsletter](https://newsletter.metricool.com/p/instagram-tell-me-your-goal-and-i-ll-tell-you-what-can-help)
- **Hashtags.**
  - Instagram capped hashtags at 5 per post or Reel (reported 19 Dec 2025; the cap was 30). Mosseri says a few specific tags beat long lists and that hashtags help search but do not increase reach — [Business Today](https://www.businesstoday.in/technology/news/story/no-more-hashtag-stuffing-instagram-limits-hashtag-usage-to-just-5-per-reel-and-post-507444-2025-12-19); [Betanews](https://betanews.com/2025/12/19/instagram-puts-a-limit-on-hashtag-usage/)
  - In Feb 2025 he said hashtags "don't work" to increase reach — same coverage.
- **Search / SEO.**
  - The search text is the most important factor. Search matches usernames, names, bios, captions, hashtags and locations. Only captions are searchable, not comments — [Hootsuite](https://blog.hootsuite.com/instagram-seo); [Semrush](https://www.semrush.com/blog/instagram-seo/); [Later](https://later.com/blog/instagram-seo/)
  - Since July 2025, public posts from professional accounts can reportedly be indexed by Google. Secondary only, not confirmed by Meta in what I found — [Kontentino](https://www.kontentino.com/q-and-a/instagram-search-seo/); [Planoly](https://planoly.com/blog/instagram-posts-are-now-showing-up-in-google-search)
- **Originality.**
  - Since 2024 ranking favours original creators — [TechCrunch](https://techcrunch.com/2024/04/30/instagram-is-updating-its-ranking-systems-to-surface-more-content-from-smaller-original-creators); [Instagram Creators](https://creators.instagram.com/blog/rewarding-original-creators-on-instagram)
  - On 30 Apr 2026 this was extended to photos and carousels. Accounts where most posts are someone else's content stop being recommended to non-followers. They can recover after 30 days of mostly original posts. Commentary, remix or creative reinterpretation counts as original; watermarks, small crops or plain reposts do not — [PetaPixel](https://petapixel.com/2026/04/30/new-instagram-policies-target-reposted-content/); [Tubefilter](https://tubefilter.com/2026/04/30/instagram-removes-algorithm-recommendations-repost-content-aggregator)
- **AI disclosure (2026).** Instagram limits recommendations for AI-generated *influencer profiles* that hide that they are synthetic (reported Sept 2026) — [TechRepublic](https://techrepublic.com/article/news-instagram-ai-generated-profile-label-recommendations/); [ContentGrip](https://www.contentgrip.com/instagram-ai-profile-labels/)
- **Edits app and original audio.**
  - Edits launched in April 2025 as Instagram's editing app — [PetaPixel](https://petapixel.com/2025/04/22/instagrams-capcut-competitor-edits-is-now-available/)
  - I found **no Instagram source saying that Edits or original audio boosts reach.**
  - Replace Audio (2026) lets you change music on old posts without losing likes or reach — [Hypebeast](https://hypebeast.com/2026/7/instagram-replace-audio-lets-you-swap-old-post-music)

### Inferences
- LaunchBack's ranking notes in `vidiq_context.md` (first 3 s, watch to end, sends per reach, comments) match what Mosseri says. Change "comments" to **likes per reach** as the named third signal, and track **skip rate**, which is now a native metric.
- Faceless kinetic type is not penalised as a format. The risk is **originality**: each reel uses EarnEdits template scenes "used exactly" with a colour change.
  - Our own VO, script and brand kit should count as creative reinterpretation, not reposting. But the April 2026 policy has no published bright line.
  - Never post EarnEdits' own rendered reels or clips. Keep each reel clearly our own script and voice.
  - The user's stated licence (memory note `project_earnedits_license.md`) covers permission, not Instagram's originality classifier.
- The AI-profile rule targets synthetic personas, not brands. The plan's "(Some visuals are AI-generated.)" line is still sensible hygiene.

### Gaps
- No primary Mosseri video or transcript was readable in this session (Social Media Today blocked). Quotes are secondhand.
- No official weighting between signals. The "sends = 3-5x" figures that circulate have no source; the strategy doc already notes this.
- Trial Reels eligibility for a brand-new professional account is unclear (all professional accounts vs 200 vs 1,000 followers). Check in-app.

## 2. Do faceless motion-graphics B2B accounts grow, and how does face vs faceless affect trust for selling a service?

### Takeaway
Faceless formats can clearly win reach: the plan's own vidIQ outliers show static-text and animated faceless reels at 100x-2,500x their account median. No rigorous study compares face and faceless for B2B service conversion. Directional consumer and DTC data favours a visible founder for trust. For a 30%-rev-share partnership, a human in the DM and call stage probably matters more than a face on the reels.

### Cited findings
- **Faceless reach.** vidIQ outliers logged in the strategy doc (30 days to 6 Dec 2026):
  - @insightsocialmm: 3D-animated "lots of engagement, zero sales" reel, 358K views, 2,589x its median
  - @aidigitalsociety: static text list, 99.6K views, 889x, 1.3K followers
  - @wealthhrealm: animated reel, 733K views
  - Source: `docs/superpowers/specs/2026-12-06-instagram-content-strategy-design.md` §4 (internal; audiences skew to side-hustle seekers)
- **No B2B face-vs-faceless conversion study found.** Available evidence is consumer, DTC or vendor material:
  - Clutch, June 2026, 408 consumers: a founder's personal post scored 26% on trust vs 19% for a corporate post. The article itself argues the founder-vs-corporate framing is the wrong comparison — [Clutch](https://clutch.co/resources/founder-led-branding)
  - MHI Media, $50M DTC ad spend: founder-led ads 4.2x ROAS vs 3.2x, CPA $32 vs $46. It also notes B2B buyers may see founder content as "small" or "unprofessional" — [MHI Growth Engine](https://mhigrowthengine.com/blog/founder-led-vs-brand-content-2026/)
  - Mediaweek's own research: C-suite posts get 8x impressions and 4x engagement (reach, not conversion) — [Mediaweek](https://www.mediaweek.com.au/why-founders-are-becoming-their-brands-best-marketing-channel)
- **Faceless credibility.** Faceless creators mostly sell digital products, and some face credibility questions because of quick-growth tactics. Many faceless "growth" guides are written by people selling the method — [Later](https://later.com/blog/faceless-influencers/); [Lexi Merritt](https://leximerritt.substack.com/p/faceless-accounts)

### Inferences
- **Reach: no change needed.** Kinetic type is a proven outlier format, and the house style is a moat.
- **Trust: add a human layer below the reel.** This is the cheapest fix and keeps the faceless rule:
  - a named founder or operator in the bio and DMs (not "the LaunchBack team")
  - a pinned "Who's behind LaunchBack" carousel or reel: voice and story, face optional
  - occasional Stories with a voice note or screen recording of the actual work (teardowns, docs)
  - on the call, a real person
- The risk in the strategy doc's §11 ("faceless trust gap") is real. Its mitigation (consistent voice, real comment proof, named method) helps but has no human identity.
- The ICP is creators. They are used to faces and judge partners by who they would work with. Asking a 20k-100k creator to share 30% of revenue with an anonymous brand is a big ask.

### Gaps
- No data on faceless B2B *service* accounts that sell high-trust partnerships on Instagram. This is a test the account must run itself, for example BOFU reels with and without a founder voice or name card, compared on qualified DMs.

## 3. Best practice for comment-keyword DM automation, lead magnets, link-in-bio, broadcast channels, Stories and carousels

### Takeaway
Comment-keyword automation is explicitly supported by Meta's Private Replies API: one message per comment, within 7 days, and a follow-up only after the person replies. It is not a policy risk when run through an official partner such as ManyChat. It turns a comment, which is itself a signal, into a DM and a lead. Pair it with a small lead magnet, a qualifying question flow, Stories for warm follow-up, and a broadcast channel for retention.

### Cited findings
- **Meta rules** — [Meta: Private Replies](https://developers.facebook.com/docs/instagram-platform/private-replies/); [Meta: Messenger/IG policy](https://developers.facebook.com/docs/messenger-platform/policy/policy-overview)
  - only one private reply per comment, sent within 7 days of a comment on a post or reel
  - further messages only after the user replies, then inside the 24-hour standard window
  - the Human Agent tag allows manual replies for 7 days
  - misusing message tags can get messaging restricted
- **Conversion data is vendor-only.**
  - ManyChat case study: EZContacts comment-to-lead conversion went from 2% to 8%, and leads rose up to 400% in 30 days — [ManyChat case studies](https://manychat.com/blog/manychats-case-studies)
  - Jenna Kutcher: 85% webinar registration from comments — [casestudies.com](https://www.casestudies.com/company/manychat/case-study/jenna-kutcher-drives-17m-in-sales-with-manychat)
  - Planoly: there is no standard benchmark, vendors define "conversion" differently, and case studies skew to large businesses. Compare against your own link-in-bio results — [Planoly](https://www.planoly.com/blog/do-automated-instagram-dms-work)
  - Delivery rates of ~92-97% are a delivery metric, not conversion — [search summary](https://community.manychat.com/general-q-a-43/facebook-dm-to-comment-success-rate-is-manychat-no-longer-fit-for-purpose-on-fb-10851)
- **Course-creator use.** ManyChat documents comment-to-DM flows that deliver lead magnets and collect email for course creators (vendor) — [ManyChat](https://manychat.com/blog/how-course-creators-use-instagram-dm-automation/)
- **Broadcast channels** — [Sendible](https://www.sendible.com/insights/instagram-broadcast-channels?hsLang=en); [ContentStudio](https://contentstudio.io/blog/instagram-broadcast-channels); [Dash Social](https://www.dashsocial.com/blog/instagram-broadcast-channels)
  - opt-in, one-to-many, not algorithmic
  - they cannot drive discovery; posting is manual
  - use fresh content, not recycled Stories
  - Mosseri used his own channel to give advice (e.g. the hashtag cap)
- **Stories.** A Story reply or reaction lands in the inbox as a conversation, which makes Stories a feeder for DMs — [SocialPilot](https://www.socialpilot.co/instagram-marketing/instagram-messages)
- **Caveat on lead-gen advice.** "Almost everything written about Instagram lead generation was written by someone who sells an Instagram lead generation course" — [Sked Social](https://skedsocial.com/blog/instagram-lead-generation)

### Inferences (concrete design for LaunchBack)
- **Switch from "DM BUILD" to "Comment BUILD" (or keep both) with ManyChat.**
  - Each comment is engagement on the post. A DM is invisible to ranking.
  - The current plan chose plain "DM BUILD" to avoid automation risk, but the API rules above show compliant automation is the norm.
  - Make the auto-reply one message with a button ("Send it"). The tap opens the 24-hour window for the next steps.
- **Make the qualifying flow the ICP score.** After the tap, ask three quick-reply questions:
  1. What do you teach?
  2. Rough follower count: <20k / 20-100k / 100k+
  3. Do you sell anything yet?
  - Tag 20-100k + "nothing yet" as **hot**: a human replies within 24 h with one specific question, as the strategy doc already prescribes.
  - Route others to the lead magnet only.
  - This filters DMs to the ICP in `icp.md` without a person reading every DM.
- **Lead magnet: one small, useful asset built from existing ideas.** Candidates:
  - "The Comment Signal Tally": a one-page sheet to sort comments into curiosity, intent and buyer (I-001/I-004)
  - "48-hour validation checklist" (I-016)
  - Deliver by DM link (a Notion or PDF page on launchback.online with an optional email field).
  - MOFU reels end "Comment TALLY"; BOFU ends "Comment BUILD".
  - Keep money terms out of the flow until a human is in the thread, per the existing rule.
- **Link in bio:** one link to a short page on launchback.online with (1) what we do, (2) who it is for, (3) "DM BUILD" or the lead magnet. Make sure the page matches the bio promise; the strategy doc already flags this.
- **Stories (missing from the plan).** 3-5 frames on most weekdays, no reel build needed:
  - re-share each new post
  - a poll or question box ("What's the question your audience asks most?"), which doubles as research and DM openers
  - behind-the-scenes of the actual work
  - Story Highlights: "Start here", "How it works", "Teardowns", "FAQ".
- **Broadcast channel:** only once there are ~200-500 followers. Weekly "comment-section teardown of the week" for creators who opt in; manual. Low priority now.
- **Carousels:** keep ~15-20%. Add licensed or library music so they can appear in the Reels tab. Teardowns and frameworks (Signal → Gap → Offer) suit carousels and are cheaper than reel builds.

### Gaps
- No independent comment-to-DM conversion benchmark exists. Set the baseline from LaunchBack's own data.
- I did not verify ManyChat's current pricing or its Instagram feature limits for Dec 2026.

## 4. How the current plan compares: cadence, time slots, funnel mix, and what is missing

### Takeaway
The plan is sound on strategy: tight ICP, method-led, honest proof rules, sends-oriented TOFU. It is under-powered on distribution and capture:
- 3 feed posts a week is the bottom of the evidence-backed range
- no Trial Reels, Stories, collabs, lead magnet or automation
- no human identity
- no proof or case-study plan beyond comment teardowns
The time slots line up with Sprout's 2026 data, but they are ET-only for an audience that includes AU, NZ and ZA.

### Cited findings
- **Cadence.**
  - Buffer, 2.1M posts from 102K accounts: 3-5 posts a week is the "sweet spot" for reach and growth. More gives more reach and followers with diminishing returns; less risks stagnation — [Buffer](https://buffer.com/library/how-often-to-post-on-instagram/)
  - A secondary write-up of the same chart gives median follower growth per period of +0.12% (1-2/wk), +0.26% (3-5), +0.44% (6-9) and +0.66% (10+). Unverified against the original — [Website Builder Expert](https://www.websitebuilderexpert.com/news/buffer-instagram-posting-study/)
- **Time slots.**
  - Sprout Social, ~2B engagements, 27 Nov 2025-27 Feb 2026: best windows Mon 2-4 pm, Tue 1-7 pm, Wed 12-9 pm, Thu 12-2 pm; weekends lowest. Times are in the viewer's or account's local time per Sprout's method — [Sprout Social](https://sproutsocial.com/insights/best-times-to-post-on-instagram/)
  - Other studies conflict — [Shopify summary](https://www.shopify.com/ca/blog/time-post-instagram); [HubSpot](https://blog.hubspot.com/marketing/instagram-best-time-post)
    - SocialPilot: 7 am overall
    - HubSpot: 9 am-12 pm, Friday best
    - Later: midnight for Reels (likely an outlier)
  - All of them say to use your own audience's active times.
- **Hashtags.** The plan's 3-5 niche hashtags already fit the new 5-tag cap. Mosseri: they help classification and search, not reach (see §1).
- **Plan facts.**
  - Cycle 1: 14 posts (12 reels, 2 carousels), TOFU 6 / MOFU 5 / BOFU 3, 2 optional slots.
  - Cycle 2: the same mix, 12 reels and 2 carousels, needing 12 reel builds.
  - Template groups now rest 30 days (changed from 7 days on 12-07, per REQUIREMENTS). The cycle-1 note still says "each rests 7 days, so enough". Cycle 2 says to check capacity.
  - Source: `content/calendar/*.md`, `workflows/video/REQUIREMENTS.md` (internal)
- **Old CTAs.** Grandfathered reels end "Comment JAR / SHOW / SAVES / GUIDE" (strategy doc §6). No automation exists, so anyone who comments those words gets nothing unless someone DMs them by hand (internal).

### Inferences: audit table
| Area | Current | Verdict | Recommendation |
|---|---|---|---|
| Feed cadence | 3/wk (Mon/Wed/Thu) | OK minimum (Buffer 3-5) | Keep 3 feed posts. Add 2-4 **Trial Reels**/wk once eligible: re-cuts with new hooks of existing reels (hook A/B), so no new template group is needed. Raises reel output without breaking the 30-day group rest |
| Build capacity | 12 reel builds in cycle 2 | **Risk.** 30-day rest × 1 group per reel means ~12 distinct groups per 30 days | Confirm the group count before locking cycle 2. If short, move 2-3 MOFU slots to carousels (cheap, music-eligible) |
| Time slots | Mon 2:00, Wed 12:30, Thu 12:30 ET | Consistent with Sprout's 2026 windows for US Eastern | Fine for US/CA/UK-afternoon. AU/NZ get these at ~4-6 am. Once followers exist, read the `online_followers` histogram (vidIQ account analytics, advanced metrics) and re-check. The posting rule is the user's; only flag it |
| Funnel mix | ~43% TOFU / 36% MOFU / 21% BOFU | Reasonable | At ~0 followers, BOFU feed reels mostly reach strangers. Keep BOFU in the feed at 1 every 1-2 weeks; carry BOFU daily through Stories, pinned posts, Highlights and the DM flow |
| CTA mechanism | "DM BUILD" (and old "Comment X" captions with no automation) | Leaks leads and gives up comment signals | Comment-keyword + ManyChat (§3). Fix the old captions now, or answer those commenters by hand within 7 days |
| Lead magnet | None | Missing | Comment Signal Tally or 48-h validation checklist |
| Stories / Highlights | Not in plan | Missing | Daily-ish Stories; 4 Highlights |
| Trial Reels | Not in plan | Missing (official non-follower test tool) | Use for hook tests: same body, 2-3 hooks |
| Collabs | Not in plan | Missing | Collab posts (co-author) with ICP-adjacent creators or educators; also creator "teardown with permission" collabs. Gives access to their followers and credibility. Ask consent; matches the no-naming-without-consent rule |
| Proof / case studies | Comment teardowns; "no results until we have them" | Honest but thin for BOFU | Build-in-public proof: show the method on a consenting creator ("we mapped X's comments into a course outline"), with the process as the proof. First partner case study as soon as one exists (consent) |
| Human identity | None (faceless, "we") | Trust gap for a rev-share ask | Name the operator in the bio and DMs; a "who's behind this" pinned post; voice notes in Stories |
| SEO | Hashtags; captions by vidIQ | Partial | Put plain search keywords in the caption's first line and in the profile name field (e.g. "LaunchBack · course & community builder for creators"); alt text on carousels |
| Originality | EarnEdits scenes used exactly | Low, unquantified risk | Keep our own script, VO and brand kit on every reel; never repost template preview reels |
| Engagement routine | 10 min daily comments on ICP creators | Good | Keep. Add replying to every comment within the first hour of each post (feeds likes and comments early) |

### Gaps
- No account data, so no evidence of which slot, stage or format has worked so far.
- Sprout's windows are cross-industry. No B2B-to-creators study was found.

## 5. What metrics to track weekly, and benchmarks for a small account

### Takeaway
Track per-reach rates, not totals: skip rate, average watch time, sends per reach, likes per reach, saves per reach, follows per 1k reach. Then the funnel counts: comments on the keyword, DMs started, qualified DMs, calls. Public benchmarks are thin and defined differently from vendor to vendor, so use cycle 1 as the baseline. The few small-account figures below are orientation only.

### Cited findings
- **Skip rate:** 1K-5K accounts average ~65.5%, vs 60.5% for 100K-1M (Socialinsider 2026, via search summary) — [Socialinsider](https://www.socialinsider.io/blog/instagram-reels-benchmarks/)
- **Reach rate (reach ÷ followers):** Reels 9.78%, carousels 8.80%, images 7% for 1K-5K accounts (Jan-Jun 2026) — same source
- **Engagement rate (by followers):** Reels ~0.52% (2025), 0.48% in Q2 2026, down two quarters in a row. Definitions vary; Dash divides by views, Socialinsider by followers — [Socialinsider](https://www.socialinsider.io/blog/instagram-engagement-stats/); [Dash Social](https://www.dashsocial.com/blog/instagram-reels-performance-benchmarks)
- **Mosseri:** the rate matters more than the count, so watch average watch time, likes per reach and sends per reach — [Social Media Today](https://www.socialmediatoday.com/news/instagram-shares-algorithm-insights-2025/738034/)
- **No trustworthy comment-to-DM or DM-to-call benchmark** — [Planoly](https://www.planoly.com/blog/do-automated-instagram-dms-work)

### Inferences: weekly scorecard (add these columns to the cycle "Review" tables)
| Layer | Metric | How | Orientation |
|---|---|---|---|
| Hook | Skip rate (Reels) | Insights | Beat ~65% (1K-5K average). Any reel above it: change the hook |
| Hold | Avg watch time ÷ length; retention graph drop points | Insights | Track the trend; no reliable public benchmark |
| Spread | Sends per reach (shares ÷ accounts reached) | Insights | Primary TOFU KPI; rank reels by it |
| Resonance | Likes per reach; saves per reach | Insights | Saves = MOFU KPI |
| Discovery | Non-follower % of reach; reach from Trial Reels | Insights | Expect >80-90% non-followers early |
| Conversion to audience | Profile visits ÷ reach; follows per 1,000 reach | Insights | Profile → follow rate tests the grid and bio |
| Capture | Keyword comments; automation taps (button) | ManyChat | Tap ÷ keyword comments = flow health |
| Qualification | DMs started; qualified DMs (ICP 20-100k, teaches, no product; score ≥84 = B+) | ManyChat tags + manual | **North-star: qualified DMs per week** |
| Pipeline | Calls booked; Gameplans sent | Manual log | Log which post drove each |
| Hygiene | Followers; posts shipped vs planned; reply time to hot DMs (<24 h) | Manual | |

- **Decision rule.** Keep the strategy doc's "2+ posts with the same signal" rule. Add a hook rule: if a reel's skip rate is in the worst third of the account's reels, test 2 new hooks as Trial Reels before writing new topics.
- **Targets.** Set them after 4 weeks of baseline, not from vendor numbers. This is consistent with the strategy doc §9.

### Gaps
- No account analytics were pulled (vidIQ credits). Once credits are topped up, run `vidiq_instagram_my_account_analytics` (period last_30_days, trendBy week, plus `metrics:["online_followers"]`) and `vidiq_instagram_my_post_analytics` (mediaType all) to fill the cycle-1 review table.
- No public benchmark for B2B-to-creator accounts, or for DM-to-call conversion.

## Priority list (for the report writer)
1. **Stop the lead leak now.** The grandfathered reels say "Comment X" with no automation. Fix the captions, or DM those commenters by hand within 7 days.
2. **Add ManyChat comment-keyword → qualifying questions → lead magnet → human follow-up.** Meta-compliant (1 private reply, 7 days, follow-up after the user replies).
3. **Add Stories, Highlights and a named human operator** for trust without breaking the faceless reel rule.
4. **Use Trial Reels for hook A/B tests** once eligible. This adds reach without new template groups.
5. **Check reel-build capacity for cycle 2** against the 30-day group rest; swap some MOFU reels for music carousels if short.
6. **Collabs and build-in-public proof** (consenting creators) as the next proof layer.
7. **Weekly scorecard** built on per-reach rates plus qualified DMs; set targets after 4 weeks.
