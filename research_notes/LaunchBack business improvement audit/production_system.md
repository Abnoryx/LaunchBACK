# LaunchBack internal content production system (rescene -> gen -> postzen, Planner app, job queue)

Scope: repo-only audit of `/home/user/LaunchBACK` at `a8a28ac` (Mon 14 Dec 2026 17:01 UTC). Read-only; nothing was edited, rendered or bought. Sources are repo paths and commit hashes (no web sources were needed). Caveat: the clone is shallow (`git rev-parse --is-shallow-repository` = true); history starts at `98c47dd` (8 Dec 01:02 UTC), so anything before 8 Dec comes from the docs, not commits. 146 commits visible: 12 on 8 Dec, 3 on 9 Dec, 5 on 10 Dec, 30 on 11 Dec, 40 on 12 Dec, 51 on 13 Dec, 3 on 14 Dec; 33 of them are merge commits.

## 1. How long from idea to posted reel, and where are the bottlenecks?

### Takeaway
A /gen reel takes about 1.5 days of agent work once an idea is picked. The full-res final render (CPU, about 7.5 h for free_value) is the biggest single wait, followed by voiceover/script rework. A /rescene set (which /gen needs, one group per reel) has come down from about 51 h (noupfront) to about 24 h (brands) to about 6 h (biz). The structural bottleneck is the 30-day group cooldown: it uses up a whole rescened set per reel, faster than sets get rescened.

### Cited Findings
- **free_value (the only /gen run whose whole build is in visible history):**
  - The user picked the idea and gave notes on 7 Dec (`workflows/video/gen/runs/free_value/log.json`).
  - r2 QC PASS 8 Dec 01:49 (`0481689`); r3 QC PASS + Edit Lab v4 at 12:08 (`0f5e41a`); final render started 12:38 (`1585ba3`).
  - Final 1080p rendered on local CPU and scheduled at 20:08 (`e334dc6`), so the final render plus QC took about 7.5 h.
  - The Kaggle twin job "render-free-value sat queued 6 h+" (`workflows/video/HANDOFF.md`, Runs table).
  - It went from pick to scheduled in about 1.5 days, then waited 8 days for its slot (Wed 16 Dec).
- **forty_hours_sells**, the earlier /gen run, needed about 6 rounds and 8 user notes: "Today /gen needed ~6 rounds and 8 user notes on forty_hours_sells, and no /gen run is logged as approved yet" (`workflows/video/IMPROVEMENTS_2026-12.md` §1). Retry causes listed there:
  - wrong selects;
  - overlaps;
  - script not matching the on-screen words ("VO re-recorded 3x");
  - audio cuts;
  - a 540p file passed off as 1080p;
  - caption/date errors;
  - a Kaggle queue of 3 h.
- **VO rework after scheduling:** on 6-7 Dec, four already-scheduled reels had their video swapped for a "new voice/new take" version: michelin_gen, forty_hours_sells, monkey_jar, wrong_views (each run's `posted.md`). Each swap meant a re-mux/re-render plus a PostZen PATCH.
- **dm_build** (the next /gen reel, Mon 21 Dec slot, brands group) has been "paused at selects" since 12 Dec 16:31 (`gen/runs/dm_build/state.json`: step Group, wait "lock selects"; commit `a57b747`). That is a user-approval wait of more than 2 days with the slot 7 days away.
- **/gen approval stops:** the flow has 4-5 user stops: idea pick (B), group + selects (C), script (C2), the user records the VO (D), review/notes (G), then post (H) (`.claude/skills/gen/SKILL.md` Flow table). The user must also record VO themselves: "the ElevenLabs free plan can't use library voices via the API" (`HANDOFF.md`, Audio tab).
- **Rescene durations, from commits:**
  - noupfront: route B measure files 10 Dec 16:01 (`ed12620`) -> r2 11 Dec 03:54 (`207243d`) -> r3 09:07 (`c35a327`) -> final sent 12 Dec 18:56 (`e6df5d7`). About 51 h, with 3 rounds plus a final.
  - brands: batch learnings 11 Dec 10:11 (`0ffba2e`), engine passes 2-3 through 11 Dec (`e1d733d`, `fb515db`, `229281c`), round-1 540p 12 Dec 09:24 (`72050b4`), full-res published 10:32 (`7fe3632`). About 24 h.
  - biz: route B measure 13 Dec 05:39 (`80ccc81`), preflight pass 1 06:09 (`c0e04f5`), round 1 540p 10:39 (`2ccfff4`), full-res final in the library 11:39 (`6cd47cb`). About 6 h, but "Drive zip was corrupt twice" and it took 5 preflight passes (`extract/BATCH_LEARNINGS.md` 2026-12-13).
- **Engine work per set:** most rescene time goes into new engine effects. Examples:
  - noupfront: Shatter, S_QuadTone, CC Spotlight, S_Rays, BCC Twirl, gamma-correct Deep Glow (`aeaf24f`, `d408942`, `207243d`, `c35a327`).
  - brands: DOF, expressions, CC Radial/Vector Blur, Levels decode, Environment Light (`117a840`, `e1d733d`, `fb515db`, `991b0ca`, `f07b8df`).
  - biz: BCC Cross Glitch, JIM Roundabout rig, Lens Vignette (`f0998e6`, `e45388f`, `c728b4c`, `79e7d5c`).
- **Render speeds:**
  - Local CPU: about 2 s per frame at 540p, 3 scenes in parallel (`.claude/skills/rescene/SKILL.md` "Time").
  - Hormozi full-res on CPU: about 2 h wall for 13 scenes (`extract/BATCH_LEARNINGS.md` 2026-12-01).
  - Kaggle: "T4 queue can run 30 min to 2 h" (`HANDOFF.md`); Hormozi 540p "after ~2 h queue" (`BATCH_LEARNINGS.md` 2026-11-30); a Kaggle final takes about 1.5 h for 17 scenes (`.claude/skills/gen/reference/build_audio.md`).
- **Preflight loop:** 2-5 frame-by-frame passes before the first 540p are mandatory (REQUIREMENTS 12-09), shortened only by the Opus "no-change = go" exception (12-11). biz needed all 5 passes (`BATCH_LEARNINGS.md`).
- **Cooldown capacity:**
  - A group rests 30 days after use (REQUIREMENTS, "No same group twice in a row"; was 7 days until 12-07).
  - Cycle 1 plans "8 new reel builds in 30 days (about 2 a week)" (`content/calendar/cycle-01_2026-12-07.md`).
  - `gen/usage.json` has gen (25 Nov), sells (30 Nov), hormozi (1 Dec), psych (7 Dec) and stop (8 Dec) all resting; brands, noupfront and biz are unused.

### Inferences
- A /gen reel needs about 1.5 working days, but most of that is waiting: for the user (selects, script, recording) and for the full-res CPU render. Agent compute is not the main cost.
- The cooldown rule is the binding constraint. At 2-2.5 reels a week and 30 days of rest, about 9-11 distinct groups must rotate. The library has 8 real groups (gen, sells, hormozi, psych, stop, brands, noupfront, biz), and noupfront may not be restorable (see Q2). So one new rescene set is needed about every 3-4 days just to keep up, and each costs 6-51 h of agent time plus engine work.
- Rescene time is falling quickly (51 h -> 24 h -> 6 h) because each set adds engine effects that later sets reuse. Rescene cost per set should keep dropping. Cooldown-driven demand for sets will not.
- The 6-7 Dec VO swaps on four scheduled reels show that late-stage voice changes are expensive. Locking the voice (one take style, recorded to `gen.slots` timing before the build, as the 12-07 "script fits template" rule now requires) should stop that class of rework.

### Gaps
- No timestamps exist for /gen runs before 8 Dec (shallow clone), so I could not measure michelin_gen, forty_hours_sells, monkey_jar or wrong_views end to end.
- User wall-clock time spent recording takes and reviewing is not logged anywhere.

## 2. Fragility: things not in git, deploy traps, duplicated rules, stale docs, dead code/data

### Takeaway
The most serious fragility is the private template backup. It is one Kaggle dataset that each `backup` fully replaces, with no per-set manifest or verification. A container that restored before another session's backup can silently delete a set. That fits the No Upfront loss, and stop was missing from the backup in the same way on 1 Dec. Second: the job queue is not being worked. The only real job has sat `queued` for about 34 h, and it is for a set that is already done. Third: rules are duplicated across 8+ files that already disagree.

### Cited Findings
- **Backup design (`workflows/video/kgl/tpl_backup.py`):**
  - It writes one tarball `tpl.tgz` as a new version of `<user>/launchback-tpl`.
  - "a backup REPLACES the latest version". Its only guard is that `/home/user/tpl/.restored` exists, i.e. that this container restored at some point, however stale.
  - `restore` always downloads the latest version and loads the whole zip into memory (`io.BytesIO(raw)`).
  - There is no list of the sets that should exist, no check after backup, and no option to restore an older version.
  - `lib/*/assets` are excluded from the backup ("rebuild with `extract.aep_harvest` if missing", `HANDOFF.md`).
- **Earlier loss of the same kind:** "Stop and Generation Effect could not be checked here (lib/stop is not in the Kaggle backup; lib/gen has no footage)" (`extract/BATCH_LEARNINGS.md` 2026-12-01). Stop later had to be rebuilt from its zip (`HANDOFF.md` Open items: "rebuild: `python3 -m extract.rescene_batch <zip> <reel> stop --local --until 7`").
- **Parallel sessions on 11-13 Dec:** they merged into main from at least four session branches (`ccr-7c0de362-bbg804`, `claude/rescene-gen-ux-polish-uzh57a`, `ccr-26538f1f-ghf63b`, `ccr-0e5e952b-3obldr`; see the merge commits in `git log`). noupfront, brands and biz were worked on in overlapping sessions, and each ends with `kgl.tpl_backup backup` (rescene SKILL step 6, RUNNER §7).
- **Job queue stuck (`workflows/video/jobs/queue.json`):**
  - `rs-noupfront-20261213` is `"status": "queued"`, log only "2026-12-13T06:45:19Z queued from the app" (commit `470a2fa`). No runner claim commit exists up to `a8a28ac` (14 Dec 17:01).
  - The hourly runner task `trig_01UACX8yV9NLKZFNY7891BQS` should have claimed it (`HANDOFF.md`; `jobs/RUNNER.md` §2).
  - The job is for noupfront, which was already finished on 12 Dec (`e6df5d7`, `21ce2fc` "noupfront into the library").
- **Runner order wastes sessions:** `jobs/RUNNER.md` makes the hourly fresh session "Read each of these in full" (CLAUDE.md, REQUIREMENTS, HANDOFF, UX, rescene SKILL) in step 1, before step 2 `claim`, which ends the session if the queue is empty.
- **App write path (`site/lib/gh.ts` `commit`):**
  - Read-modify-write through the Git Data API: it reads the head, builds a tree from content computed earlier, then PATCHes the ref with no `force`.
  - The API route computes the new file content from an earlier read (`site/app/api/planner/route.ts` reads bank/usage/status/calendars with `text()`, then commits).
  - Every Planner load calls `listDir`, a full recursive tree of a 4,239-file repo.
- **Deploy trap:** `site/vercel.json` `ignoreCommand: git diff --quiet HEAD^ HEAD -- . ../.gitignore`. "A merge commit on main whose first parent already has the site change gets CANCELED", and the workaround is a manual CLI deploy (`HANDOFF.md` "Deploy trap", commit `bd094b8`). With 33 of the last 146 commits being merges, this will keep happening.
- **Repo weight:**
  - HEAD tracks 670 MB in 4,239 files, including 65 mp4s (317 MB). `workflows/video/renders/` is 196 MB of old drafts (`monkey_jar_v1_540p.mp4`, `monkey_jar_v2_540p.mp4`, `zeigarnik_rebuild_v1/v2.mp4`, `michelin_v1.mp4`, ...). `gen/runs/` holds 267 MB (`michelin_gen/assets_gen/out/broll_road.mp4` is 70 MB). `.git` is 569 MB.
  - This is despite REQUIREMENTS: "Finished reels are kept as the PostZen `publicUrl` noted in `posted.md`" and gen SKILL "Keep the final: don't commit it".
  - `workflows/video/.gitignore` now has `*.mp4`, so these are leftovers from before that rule.
- **Duplicated rules that have drifted:**
  - Preflight: REQUIREMENTS has the 12-11 "Opus no-change = go" exception, and so does the rescene SKILL ("Exception (12-11)"). `.claude/skills/gen/SKILL.md` still says only "Minimum 2 passes; the last one must need no fix".
  - Voice: the gen SKILL description says "voice-over (Jack John via ElevenLabs or the user's own take)". `workflows/video/UX.md` offers a "Generate with Jack John" button. REQUIREMENTS/HANDOFF say the free plan can't use library voices over the API, so the user records.
  - Cooldown: `content/calendar/cycle-01_2026-12-07.md` "Capacity: 3 groups seen locally, each rests 7 days, so enough" and HANDOFF "Groups resting (7 days ...)". The rule has been 30 days since 12-07.
  - monkey_jar slot: three files disagree.
    - `cycle-01` says Thu 10 Dec ("moved here from Fri 11 by the user").
    - HANDOFF says Fri 11 Dec 12:30 pm.
    - `gen/runs/monkey_jar/posted.md` says "rescheduled post ... (Thu 11 Dec 17:30 UTC / 12:30 pm ET)", but 11 Dec 2026 is a Friday, and Friday slots were dropped on 12-06.
  - The memory file is named `feedback_post_slots_mon_wed_fri.md` while its own text says Mon/Wed/Thu (from the user memory index, not the repo).
  - vidIQ credits:
    - content-plan SKILL: "100 credits now ... Four Friday runs (11, 18, 25 Dec, 1 Jan) use up to 80".
    - HANDOFF (13 Dec): "vidIQ has 1 credit until 2 Jan"; Accounts section (5 Dec): "~125 credits".
    - `content/weeks/` has only `2026-W50.md`; no W51 brief from the Friday 11 Dec task exists.
- **Stale docs:**
  - `HANDOFF.md` header: "updated Mon 7 Dec 2026", but it has 14 Dec content.
  - Its Instagram table is from a "live check 5 Dec".
  - Its Runs table still says wrong_views "User picks a take, then align, place, render..." although the same file lists it as scheduled Mon 14 Dec.
  - `workflows/video/ROADMAP.md` is dated 2026-12-01 and describes the old "12 OG shots" plan and a "Zeigarnik" next step.
  - `docs/superpowers/plans/2026-12-13-studio-hub.md` still specifies the liquid-glass UI (dropped 13 Dec, `4ce4478`) and the queue path `workflows/video/jobs.json` (actual: `workflows/video/jobs/queue.json`).
  - `OVERNIGHT.md`, `SESSION_NOTES_2026-12-01.md`, `PROMPT_step1_engine_parity.md` and `EXTRACT_PLAN.md` are one-off session documents still at the top of `workflows/video/`.
- **Dead code/data:**
  - `workflows/video/library/templates/zz_site_test.py` ("Throw-away template ... Shows one word", defaults `'Delete me'`) is still registered in `library/catalog.json` (line 1801, status `draft`), and REQUIREMENTS says "Everything in the library is usable by /gen automatically". HANDOFF: "delete it in git if wanted".
  - Test copies `sellsb` / `psychnew` in `/home/user/tpl/lib` are visible to /gen ("/gen auto-includes every folder under /home/user/tpl/lib/*/templates regardless of status", `BATCH_LEARNINGS.md` 2026-11-30).
  - Texturing was dropped on 12-06, but `gen/tex.py` (212 lines), `gen/tex_sync.py` and `gen/lab_plates.py` are still imported by the run `build.py` files (free_value, wrong_views, course_outline, forty_hours_sells) and by `extract/run.py` / `extract/fit_graph.py`. `library/texturing.md` is "archived only".
  - `gen/runs/course_outline` ("Dropped 7 Dec", 3.7 MB), `michelin`, `michelin_dry` and `forty_hours` (39 MB) are superseded runs.
  - Orphan Kaggle jobs to "ignore": render-course-outline, render-biz-final, render-free-value (HANDOFF).
- **Run-specific script used as a general tool:** the final CPU backup command in `.claude/skills/gen/reference/build_audio.md` is `python3 gen/runs/michelin_gen/render_local.py ...`.
- **Two Edit Labs:**
  - /gen still uses the claude.ai-artifact Edit Lab with manual asset upload (`.claude/skills/gen/reference/edit_lab.md`: "Upload them (Artifact `asset:true`) ... build_page.py").
  - The app's annotate Edit Lab (`site/planner/src/annotate.tsx`, hit maps) is wired only to rescene jobs (`jobs/RUNNER.md` §5).
- **Housekeeping trap:** "`git status` shows tracked ... `library/previews/embed.npz` as modified after these commands; never commit them" (`BATCH_LEARNINGS.md` 2026-12-01). `embed.npz` is still tracked.
- **Not in git, needed per chat:** the EarnEdits zips/fonts/reels (`/home/user/tpl`), music beds, uploads, and logo PNGs ("`library/assets/logo/*.png` are missing, so there's no logo sting", HANDOFF). Missing paid fonts for brands: Tusker Grotesk, ROUND8-FOUR, JMH Typewriter, AdobeHandwriting (HANDOFF).

### Inferences
- The likely cause of the missing No Upfront set is a lost update. A session that restored before noupfront's backup later ran its own full `backup` (biz on 13 Dec is the obvious candidate), which replaced the dataset with a copy that has no `lib/noupfront`. This is inferred from the code and timing, not proven by a log. Kaggle keeps dataset versions, so an older version from about 12 Dec may still hold noupfront. `restore` cannot fetch it today.
- Fixes, in order of value:
  1. Make backup per-set (one dataset or file per `lib/<set>`), or merge on backup (download latest, add, upload).
  2. Write a manifest of expected sets and check it after every backup and restore.
  3. Add `restore --version N`.
  4. Add a scheduled weekly verify.
- The job queue is not working, or the hourly task is not running or cannot push. If it starts working, it would redo a whole rescene of noupfront: hours of compute plus Kaggle/CPU renders for a set that is already done. The job should be removed or cancelled, and the runner checked once.
- Putting `claim` before "read every rule" in RUNNER.md would make the 24 empty hourly sessions a day almost free.
- `gh.ts` can lose updates. If the runner pushes `queue.json` between the app's read and its commit, the app writes stale content on top of the new head. PATCH without `force` only blocks non-fast-forward refs, not stale file content.
- The rule set lives in CLAUDE.md, REQUIREMENTS, HANDOFF, UX.md, 4 SKILL.md files, RUNNER.md, the studio-hub plan and memory, and it already contradicts itself on preflight, voice, cooldown, slots and credits. One source per rule, with skills linking to it rather than restating it, would remove that class of error.

### Gaps
- I could not see the Kaggle dataset's version history or the scheduled tasks' run logs from the repo, so the backup-overwrite cause and the runner failure are inferences.
- Whether the 11 Dec Friday content-brief task ran and failed, or never ran, is not in the repo. The only sign is the missing `content/weeks/2026-W51.md`.

## 3. Cost per reel (time, ElevenLabs, Higgsfield, vidIQ) and what is avoidable

### Takeaway
Paid-credit spend per reel is small but runs into hard limits. Higgsfield was at about 3.7 credits (11 Dec), vidIQ at about 1 credit until 2 Jan (13 Dec), ElevenLabs is on the free plan (so the user records every take), and Apify is blocked by unpaid invoices. The big real costs are user time (recording, approvals) and render hours. Avoidable spend: a fresh music bed per reel, the new mandatory virality predictor (cost unknown), doubled Kaggle+CPU finals, and per-reel vidIQ outlier searches when the bank already has 74 `new` ideas.

### Cited Findings
- **Higgsfield prices** (REQUIREMENTS "Spend"; HANDOFF "Accounts and limits"; `extract/LEARNINGS.md`):
  - About 0.75 credits per image and about 35 per 5 s video; hard cap 100 per project; balance about 3.7 credits (11 Dec).
  - MAGI-2 image-to-video 2.5 cr/s; Seedance 2.5 7 cr/s.
  - Music: "ElevenLabs Music v2.5 makes a 40 s royalty-free instrumental for 5.82 credits".
  - Placeholder VO: "seed_audio, voice Grady (preset), 3 credits".
- **Virality step:** step F2 (added 12-13, `7cdcf8a`) makes every reel go through the Higgsfield virality predictor, and "it has no price quote, so say the balance and that the cost is unknown until the first run" (`.claude/skills/gen/SKILL.md`).
- **ElevenLabs:** "free plan, ~1,660 chars left, resets Tue 8 Dec. No API library voices, so the user records takes" (HANDOFF). Four scheduled reels were re-voiced on 6-7 Dec (posted.md files).
- **vidIQ:**
  - Outlier search 5 credits (gen SKILL step B); weekly brief "3 searches with weekly.md filters ... 15 credits, 80 left" (`gen/runs/free_value/plan_context.md`); W50 brief spent 5 (`content/weeks/2026-W50.md`); `vidiq_find_broll` 1 credit (`gen/LEARNINGS.md`).
  - The plan is 100 credits/month, renewing 2 Jan (content-plan SKILL). HANDOFF 13 Dec says 1 credit left.
  - `postzen` SKILL: "vidIQ has no caption tool: use its research ... and write from it".
- **Apify:** "refused with 'Too many outstanding invoices' (user must clear billing)" (HANDOFF, idea pool).
- **Free asset sources failed** for free_value: "Openverse 504, Commons 429, Pexels 403, Unsplash API 401, so Higgsfield made 2 stills + music" (`gen/runs/free_value/log.json`).
- **Kaggle/CPU double finals:** "start the full-res render on Kaggle AND on local CPU at the same time" (REQUIREMENTS 12-08, `6f5a418`). In practice:
  - free_value shipped from CPU while Kaggle sat 6 h+.
  - biz shipped from CPU while "the Kaggle backup job render-biz-final was still queued, ignore it".
  - course_outline's Kaggle job was left to "ignore" (HANDOFF).
- **PostZen:** free plan, 20 posts a month (`.claude/skills/postzen/SKILL.md`). Slots are 3 a week, about 13 a month.

### Inferences
- Rough paid-credit cost per /gen reel:
  - Higgsfield: about 6-15 credits (one music bed at 5.82, plus 0-10 for stills or a short plate), plus the unknown virality cost.
  - vidIQ: 5-6 credits (one outlier search, plus b-roll).
  - ElevenLabs: 0 (the user records).
  - At a 3.7-credit Higgsfield balance, the mandatory F2 step and a music bed alone will block the next reel unless credits are bought. That is a stop point to raise with the user, not a "say the balance" note.
- Avoidable:
  - **Music:** build a small library of approved beds (by mood/BPM) and reuse them. Each new bed costs 5.82 credits for something the user hears under VO at about -10 dB.
  - **Virality predictor:** make it optional or sample-based until its cost and predictive value are known. With under 15 posts, no data yet shows it predicts @launch.back performance.
  - **Double finals:** CPU has won every visible final. Keep CPU as primary, and send Kaggle only when CPU is projected to miss the slot. Each ignored Kaggle job uses up free GPU quota and leaves orphans.
  - **vidIQ outliers per reel:** the bank holds 85 ideas, 74 `new` (`content/ideas/bank.md`). Step B could pick from the bank first and spend credits only on weekly refreshes, which the skill already half-says ("If the plan row already has a picked ... idea").
- User time is the scarcest resource. Each re-recorded take costs a full re-place/re-render. Moving to an ElevenLabs paid tier (Jack John by API) would remove the recording step, which the docs already assume in places. This is a business decision for the user; I have no price data in the repo.

### Gaps
- There is no per-run credit ledger. Credits appear only scattered in learnings and handoff notes, so true per-reel cost can't be summed. A `cost.json` per run (credits by service, render hours) would answer this.
- The virality predictor price is unknown (the skill says so itself).
- Kaggle GPU quota use is not tracked in the repo.

## 4. Which roadmap items are worth doing, and what else would save the most time?

### Takeaway
Phase 4 (vidIQ in the app) is low value as specified. vidIQ has no REST key, credits are about 100/month, and ideas are already over-supplied. The useful part is Instagram stats, as a feedback loop into idea scoring. Phase 5 is half-done already (Library tab and in-app annotate Edit Lab exist): finish it by moving /gen reviews onto the in-app Edit Lab and retiring the artifact Edit Lab. The biggest time-savers are outside the roadmap: a safe template backup, scene-level reuse instead of whole-group cooldown, the analytics loop, and fixing or simplifying the job runner.

### Cited Findings
- **Studio-hub phases** (`docs/superpowers/plans/2026-12-13-studio-hub.md`):
  - Phase 4 "vidIQ ideas, caption + hashtags writer, Instagram stats ... vidIQ has no public REST key; it may have to go through the Phase 2 queue".
  - Phase 5 "Edit Room and the template library as tabs of the same app".
  - Phases 1-3 shipped 13 Dec: Post tab `7e7ecbd`, Rescene tab/queue `7afbb06`, Audio tab `bc3fe8f`.
- **App today:** tabs Next, Plan, Library, Ideas, Rescene, Audio, Post (`README.md`, `a8a28ac`). The old Library page and its delete/notes/upload routes were removed because "the user rarely used them" (HANDOFF; `a8a28ac` deletes `site/app/api/{delete,file,library,notes,upload}`).
- **No feedback loop:**
  - The cycle-01 "Review (fill each Monday ...)" table (Reach, Non-follower %, Skip rate, watch time, Sends, Saves, Follows, DMs "BUILD") is empty, although michelin_gen, forty_hours_sells and monkey_jar went out 7-11 Dec (`content/calendar/cycle-01_2026-12-07.md`).
  - PostZen `best-time` "is empty until the account has history" (postzen SKILL).
  - The monthly task "tries read-only PostZen analytics" only from 4 Jan (content-plan SKILL).
  - Idea "scores" in `planner_status.json` are template fit only ("idea fit, written by /gen"), not performance.
- **Open IMPROVEMENTS backlog** (`workflows/video/IMPROVEMENTS_2026-12.md` §8):
  - "taste model from verdicts"
  - "Overlap lint"
  - "Pop-in/freeze gate"
  - "Second GPU backend"
  - The gen SKILL lists "Not built yet: a taste model, a pixel-exact overlap lint, OCR and font-ID ... a second GPU backend".
- **Template reuse rule:** "/gen uses ONE group ... in the original order" plus 30-day rest (REQUIREMENTS). The user also said "The user will buy more template sets" (gen SKILL).
- **Blocked item:** the notification animation is "Blocked ... The link is not in the repo" (studio-hub plan).

### Inferences
Priority ranking, with the most time or risk saved first:
1. **Fix the template backup** (Q2). Make it per-set or merge-on-write, add a manifest check, add `restore --version`, and try to recover noupfront from an older Kaggle version now. One silent loss costs a full rescene (6-51 h) plus paid-font hunting.
2. **Clear and repair the job queue.** Remove or cancel the redundant `rs-noupfront-20261213`, check whether the hourly runner runs and can push, and move `claim` to the top of RUNNER.md. If the runner can't be made reliable, consider the plan's other option, "a button that opens a Claude session", instead of 24 sessions a day.
3. **Analytics feedback loop.** A weekly scheduled job (Monday, read-only) that fills the cycle Review table from PostZen analytics or the vidIQ Instagram analytics tools, then writes a per-idea/per-stage/per-group performance score next to the fit score in `planner_status.json`. Idea suggestions and the monthly cycle then rank by real results. Without it, the virality predictor, slot choice and hook rules can't be checked.
4. **Change the cooldown from whole groups to scenes** (needs the user's OK, because it changes a standing rule). For example, a scene rests 30 days, or a group can be reused after 14 days with a different scene order. Or set a rule for mixing 2 groups that share a look. This cuts the need for a new rescene every 3-4 days.
5. **Phase 5, finish it:** make /gen hand back rounds through the same Blob preview + annotate Edit Lab the rescene jobs use, and retire the artifact Edit Lab path (`edit_room/build.py`, `lab_plates.py`, manual asset uploads). One review tool, on the phone the user already uses.
6. **CPU-only finals by default,** with Kaggle only on a projected deadline miss. Remove the "run twice" rule's orphan jobs.
7. **Phase 4, cut down:** skip in-app vidIQ ideas and captions. Ideas are over-supplied (74 `new`), and caption writing needs a Claude session anyway. Keep only the stats part (item 3).
8. **Put the IMPROVEMENTS backlog in front of the user only where it removes user notes:** the overlap lint and the pop-in/freeze gate (layout/motion notes were most of forty_hours_sells' 8 notes). Leave the second GPU backend, OCR and font-ID until a non-EarnEdits source appears.

### Gaps
- The repo shows no engagement data for any posted reel, so I can't say which content types work. Every slot and format rule is still vendor-study-based (postzen SKILL "Evidence is mixed").
- No plan files exist yet for Phases 4-5, so effort estimates are mine, not the repo's.

## 5. What should be removed or simplified?

### Takeaway
Remove clutter that misleads agents or bloats every fresh container (old renders, test template, dropped-feature code, stale top-level docs), and cut the number of places each rule is written.

### Cited Findings
- **Candidates to remove or archive (evidence in Q2):**
  - `library/templates/zz_site_test.py` and its `catalog.json` entry.
  - `/home/user/tpl/lib/{sellsb,psychnew}` test copies, and any `stopb`-style copy (the rescene SKILL step 6 says to "delete test copies (e.g. `sellsb`, `psychnew`)").
  - `workflows/video/renders/*.mp4` (196 MB of drafts).
  - Superseded runs: `gen/runs/{course_outline,michelin,michelin_dry,forty_hours}`.
  - Texturing code `gen/tex.py`, `tex_sync.py`, `lab_plates.py`, still wired into run `build.py` files.
  - `OVERNIGHT.md`, `SESSION_NOTES_2026-12-01.md`, `PROMPT_step1_engine_parity.md`, `EXTRACT_PLAN.md`, and a stale `ROADMAP.md` (12-01).
  - `embed.npz` tracking noise.
  - The dropped Friday post (monkey_jar, Fri 11 Dec) is still recorded inconsistently.
- **Note on `lib/stopb`:** there is no `lib/stopb` or `stopb` reference in the git-tracked tree (grep over `.py/.ts/.md/.json` found only `zz_site_test` references). It would live only in the private `/home/user/tpl/lib`, which this container doesn't have.
- **HANDOFF** is 80 lines with long historical sections ("wrong_views FX tests (2026-12-05)", "Texturing + Edit Lab preview (2026-12-06) - TEXTURING DROPPED"), even though its own header says "current state only".

### Inferences
- **Simplify the rules:**
  - Keep REQUIREMENTS as the only rule list.
  - Make SKILL.md files say "see REQUIREMENTS §X" instead of restating rules.
  - Have HANDOFF hold only live state (posts read live from PostZen, which the app already does), so the hand-written Instagram/Runs tables can go.
  - Re-date or delete ROADMAP.
- **Simplify the render rules:** CPU finals by default (Q3).
- **Simplify review:** one Edit Lab (Q4).
- **Remove from git going forward:** large media. The history rewrite is optional and risky (force-push to main is banned); just stop adding and delete from HEAD.
- `.agents/skills` is a symlink to `.claude/skills` (good, no duplication). `AGENTS.md` and `GEMINI.md` (19 lines each) point to the same sources. Keep them.

### Gaps
- I could not inspect `/home/user/tpl` (not present in this container), so I can't list which private test copies or sets actually exist there now.
