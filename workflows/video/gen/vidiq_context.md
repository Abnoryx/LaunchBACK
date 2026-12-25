# vidIQ context pack (give ALL of this to vidIQ on every /gen idea and script call)

Paste the three blocks into vidIQ's `request` / `userGoal` / `sources` (kind "text") so it never works from a one-line topic.
Keep it current: when the brand, offer or ICP changes, change it here (and in `.claude/skills/metricool/icp.md`).

## MISSION
LaunchBack (Instagram @launch.back) makes short, premium motion-design reels that make expert creators feel seen and want help turning
their expertise into a product. Business model (Shadow Op): we build the course/community/product with the creator for a 30% revenue
share. Every reel earns attention from that one buyer and moves them toward a DM ("DM BUILD"). Never mention the revenue share or
any money terms in a reel (DMs only).

## ASK (fill per call)
- Ideas: "Give me the top 5 Instagram Reel ideas for this mission and audience, each with: hook (first 3 s), core message, why it will
  work now (outlier evidence), the CTA for its funnel stage, and which proof/feeling it leaves. Rank them."
- Script: "Write the voice-over for the approved idea so it fits this template EXACTLY: the per-scene slot brief below (scene length,
  word budget, on-screen strings). One line per scene, said while that scene is on screen; the on-screen words come from the line;
  ~2.45 words/s (the user's measured pace); total <= the brief's word budget. Mark delivery with ElevenLabs v4 [bracket directions]."

## PLAN (fill per call from `gen/runs/<run>/plan_context.md`; never skip)
- Slot (weekday, date, time ET), funnel stage (TOFU reach / MOFU proof of method / BOFU DM BUILD), type (Reel), the plan's idea, CTA, proof rule.
- Funnel CTAs: TOFU = follow with a reason (send-ask paused); MOFU = save + follow; BOFU = DM BUILD. Method name (if D2 is approved): Signal → Gap → Offer.
- Proof: any comment on screen is a real public comment (handle blurred, URL logged) or labelled "example". No invented comments, results or names.
- Hook: line 1 speaks to a creator who already teaches; on-screen hook of 9 words or fewer; one idea; end loops back to the hook. No "make money online" bait.

## CONTEXT
- Audience (ICP, full doc: `.claude/skills/metricool/icp.md`): English-speaking creators (US, UK, CA, AU, NZ, IE, ZA), 20k-100k followers,
  teach a skill, comments full of "can you teach this?", post 3+/week, engagement > 3.5%, no course/product yet.
- Platform: Instagram Reels, 9:16, 22-30 s, no on-screen face; kinetic-type motion graphics from bought After Effects templates
  (EarnEdits sets: sells, gen, stop, psych, hormozi, more coming; `python3 -m gen.groups` lists them), red accent #E10600, handle launch.back.
- Voice: Nathaniel C - Expressive Social Media Creator (ElevenLabs Eleven v4), or the user's own take; conversational, confident, no hype.
- Ranking signals to write for: hold the first 3 s, watch to the end, sends per reach (make it shareable to a creator friend), comments.
- What worked / user's taste so far: concrete numbers and behind-the-scenes truth ("this 8-second shot took 40 hours"), the messy part
  is the product, short punchy lines that match the words on screen; no generic hype, no stock hashtags, no fake claims.
- Constraints: every line must fit the scene's on-screen slots; no claims we can't back; caption is written from the final script.
