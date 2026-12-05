# Skill audit, 2026-12-05 (/rescene, /gen, /postzen + supporting files)

How it was done: Claude read the three skills, REQUIREMENTS, ROADMAP, HANDOFF and CLAUDE.md first-hand. A 5-agent /roast council then
audited everything (Contrarian, Expansionist, Logician, Researcher, Buyer), and /find-skills searched skills.sh. The main session
re-checked every HIGH claim against the code before it went into this file; "verified" means re-run or read in the code.
Nothing was changed while auditing. Line numbers are as of commit 26134d2.

Council scores: Contrarian 3/10 · Expansionist 4/10 · Logician 5/10 · Researcher 4/10 · Buyer 4/10.

**Verdict: RESHAPE (high confidence).** The engine, batch, fit graph and QC gate are real and good. The skills around them are a week
behind the code and the user's latest choices. Gates pass when they should fail, or fail what the user allowed. Most procedure
lives in long prose that Claude re-types every run, and that prose is cut off after compaction.

---

## A. Urgent: live posts (do before Wed 9 Dec)
1. **The forty_hours_sells post (PostZen `m178be6…`, 9 Dec 12:30 ET) still has two script-v1 lines in its caption.**
   HANDOFF.md:81. No `caption.md` saved in the run. No first comment. The gate later found the shipped final at -16.5 LUFS and a
   caption number the VO never says (IMPROVEMENTS_2026-12.md:99-100, verified). The 1080p file is git-ignored and not in this container.
   Fix: GET the post, fix the caption with vidIQ, remaster + `gen.qc --final` if the media is re-fetchable, and update only after the user says yes.
2. ~~monkey_jar went out with no caption~~ **Corrected 2026-12-05:** a vidIQ caption was added on 4 Dec (commit "Captions (vidIQ outlier research)..."), and it published 4 Dec 17:30 UTC with it. The user says they asked for **Friday NEXT week** (11 Dec), not 4 Dec: the date was wrong. posted.md doesn't record their words, so who misread can't be told. The rule "say the exact date back before scheduling" must live in postzen, and posted.md must quote the user's words.

## B. Broken commands and code bugs (all verified)
| # | Where | What breaks | Fix |
|---|---|---|---|
| B1 | extract/rescene_batch.py:31-34; rescene SKILL:37,54,67 | `--stage 8` after an engine fix skips the render because the old mp4 exists, then re-scores the OLD video. That is a false "fixed". | `--stage N` forces stages >= N, or delete the old outputs first |
| B2 | rescene_batch.py:99,110-115,135 | `--only/--reuse`: OUT is always `batch{tag}/r1`, so with the default tag it copies a file onto itself (SameFileError). On Kaggle `--only` isn't passed at all, so every scene re-renders. | per-round output folder; pass `--only` to kgl.render |
| B3 | rescene_batch.py:139 | `--until 7` still runs stage 9 on a render that doesn't exist, so the batch exits FAILED | `if a.stage <= 9 <= a.until` |
| B4 | rescene_batch.py:117,99,164 | `--full` works only with `--local`, and the file and report still say "540p" | name by resolution |
| B5 | gen/score.py:26 | group plans return before `rules.json` is checked, so rules learned with `gen.learn note --rule` never fire (every current plan is a group plan) | apply rules to group plans |
| B6 | gen/score.py:19,21 | hard fail under 80% scene use, which contradicts "drop unneeded scenes / cut after the VO ends / cut creator CTA". Hard fail if ease != quad_out, which fails the user's "keep original eases" | make min-use a warning, count declared drops; ease from config/brief |
| B7 | gen/groups.py:66 | when every group is on cooldown it silently plans a blocked one anyway | exit and ask the user |
| B8 | edit_room/tests/run.cjs:3; gen SKILL:187, rescene SKILL:277 | `node edit_room/tests/run.cjs` with no page argument throws. The make_fixture step is only in edit_room/README.md | give the full two-step command |
| B9 | engine/parity.py:12-16; rescene SKILL:131 | Route B parity without the 6th argument scores ANY reel against the Psychology Trick's hard-coded cuts | require the shots json |
| B10 | kgl/render.py:10-11; rescene SKILL:190, REQUIREMENTS:41 | `kgl.render --preview 540 --samples 1` is not valid argparse (they go inside `--extra "..."`) | fix the text |
| B11 | gen/vo_plan.py:5; gen SKILL:53 | needs `scene_starts.json`, but nothing generates it, so Claude computes it by hand each run | emit it from gen.groups / gen.slots |
| B12 | gen/qc.py:46-47 | "every script word in the take" only compares counts. Forced alignment always returns the script's words, so it can't fail. Alignment loss is printed, never enforced | threshold on loss, or compare to speech-to-text |
| B13 | gen/qc.py:64,90,112,139 | missing `--caption`, `--ref` or `work/manifest.json` makes checks SKIP (or crash on the manifest), not FAIL. `--final` is optional | for anything headed to posting, missing = FAIL |
| B14 | gen SKILL:57 vs :62/:214, postzen:28 | the gate needs `--caption caption.txt` (step F) before the caption is written (step G), and postzen saves `caption.md` | write the caption draft at script approval; one file name |
| B15 | kgl/tpl_backup.py:3,20; rescene_batch.py:21,72 | backup keeps `manifest.json` but drops `lib/*/assets`, so after a restore the harvest is skipped and renders have no assets. rescene_batch creates `lib/<name>` first, so "restore if missing/empty" no longer fires. A backup from a bare container overwrites the good one | check `assets/`; refuse to back up without a prior restore |
| B16 | kgl/render.py:34, render_multi.py:24, run.py:88 | every job uses the same kernel slug (`render-job`), so two chats or previews + a render overwrite each other | slug per run |
| B17 | kgl/run.py:101-105 | polls forever; foreground calls die at 10 min; re-running re-pushes and restarts the queue | max wait; detach; collect with `kgl.fetch` |
| B18 | gen/voice.py:24-33 | the subscription check the skill promises isn't in code; a plan/quota error is a raw traceback | check `/v1/user/subscription`, refuse cleanly |
| B19 | `gen.check` | fails right now ("unknown group hormozi") because `/home/user/tpl` isn't restored; /gen never says to restore it, and `gen.groups` silently offers only `psych` | restore in /gen step 0; error when tpl is missing |
| B20 | rescene_batch.py:122 | clears only engine cache 0 of 3 after footage swaps | clear all |
| B21 | gen/slots.py:35 | slots keyed by original string: two scenes with the same string can't get different words | key by scene + string |
| B22 | rescene_batch.py:84, groups.py:25 | unapproved batch templates are immediately a /gen group (test copies `sellsb`, `psychnew` dodge the sells cooldown) | separate folder until publish; delete test copies |

## C. The user's latest corrections that never reached the rules (verified in gen/runs/wrong_views/brief.json)
1. ~~"No quad_out"~~ **Corrected 2026-12-05: the user never said this.** An earlier session wrote it into wrong_views/brief.json and build.py, and this audit repeated it. quad_out stays; wrong_views brief/plan/build were set back to quad_out. Lesson: a run's brief can contain a session's misreading, so check before treating it as the user's words.
2. **"ElevenLabs free plan: no API voice library"**. The skill still offers Jack John via the API (gen SKILL:32-33,47-49, config.json, REQUIREMENTS:82).
3. **"3 reels/week"**. That can't work with a 7-day cooldown and about 2 healthy groups: today sells is blocked to 12-07 and hormozi to 12-08. `gen` has no footage and degraded previews. `stop` isn't in the Kaggle backup. psych was just used by wrong_views but isn't in usage.json.
4. **Measured VO pace is 2.34-2.57 words/s** (wrong_views words*.json). Budgets assume 2.9 (slots.py:7) or 2.6 (groups.py:61, beats.py:30): about 20% too many words, which is why wrong_views needed 3 takes. Not in gen/LEARNINGS.md.
Root cause: corrections land in one run's brief.json, and nothing copies them into REQUIREMENTS / skill / config in the same turn.

## D. Contradictions in the skill text
- **Models:** settings.json `sonnet`; gen frontmatter `model: opusplan` (only applies on a typed `/gen`, and outside plan mode it is just Sonnet); gen:18-19 and REQUIREMENTS:98 tell Claude to "switch" models, which it can't (only the user types `/model`); rescene 7a says rounds 2+ on Opus; REQUIREMENTS:32 "Opus for agents".
- **Parallel agents:** REQUIREMENTS:32 "never in parallel" vs /roast (5 parallel) and the gen advisor subagents.
- **Pass bars:** REQUIREMENTS:8 and rescene Route A 0.92 paper / 0.85 asset vs the only scorer (parity.py:65) and the batch: 0.80 paper / 0.70 dark.
- **Rescene status text:** "Route A steps 1–5 built; 6–8 planned" vs "Not built yet: Route A steps 3–8" vs the batch running 1–9; "First test project: Stop" (done 11-23); `nohup &` (step 2) vs "that dies, use setsid" (2b); "~15 min" vs real 2 h queues; "MEGA blocked" (:46) vs aep_fetch as the route (:32,154); "OCR on Kaggle" (:89) vs CPU (:88); "batch: don't view strips" vs REQUIREMENTS "examine twice"; "check the root before sending" (5b) placed after the send step (3); "library on 'save it' from 540p" vs "library only after full-res approval"; `--full`/`--until` undocumented; the transition recipe list is stale; "transitions_export adds a catalog entry" (it doesn't); "commit previews/storyboard" (git-ignored, needs `-f`).
- **/gen order:** flow C writes the script to the template's slots BEFORE the build, while §6a.1 rewrites the script AFTER the build. §6a.1 also says "user records it, one paragraph + table" vs flow D (code block, v4 tags, Jack John option). §6a.2 "no transcription model reachable" vs ElevenLabs alignment/scribe. §1–§3 (voice, beats, Michelin spine, paper/dark flips every 1–3 shots) belong to the old mixed-shot pipeline, which one-group-in-original-order can't follow. `gen.groups` needs a script, but flow C picks the group before the script exists. §6's textfit/HOLDERS paragraph contradicts the next paragraph ("not needed any more").
- **Script author:** flow C says vidIQ writes it; Models section / REQUIREMENTS:98 say all script wording comes from Opus.
- **Assets:** REQUIREMENTS:61 "generated, not og" vs :73 "REAL first". Higgsfield 0.25 credits (:37) vs 0.75 (:61). "Approved spend" vs "quote credits first".
- **Renders in git:** REQUIREMENTS:12,35 "never commit their renders" vs :26 and gen:162 "force-add". Result: the monkey_jar final is in git, the forty_hours_sells final is lost.
- **Mastering:** gen:179 `loudnorm=I=-14:TP=-1.5` (the method master.py says undershoots to -16.5); peak -1.5 (skill) / -1 (qc.py:41) / -2.5 (master.py) / "under -1" (REQUIREMENTS:77).
- **Usage ledger:** record "after delivered" (gen:98) vs "after posting" (gen:218); no de-dup.
- **Posting times:** postzen 12:30 ET vs 18:00 UTC (1 pm ET); second slot 7:30 pm ET vs 23:00 UTC; "Nov–Mar offsets" breaks at DST.
- **Git:** REQUIREMENTS:35 "session branch then fast-forward main" vs :83 / CLAUDE.md "all pushes to main".
- **Small:** config `words_per_second` 2.6 vs voice 2.9; gen §4 group list lacks hormozi; vidiq_context.md:22 lists only Sells/Stop; gen description says "cloned voice"; "BREAKDOWN.md §3.1" isn't in git; `library/transitions/DVR92iPjRIw/` has no hard_cut; `stitch.py` exists only in `gen/runs/michelin_gen/` (540:960 default trap); `build_page.py` exists only in 4 old runs; gen/LEARNINGS.md:24 still recommends the rejected time-warp (`gen/flow.py`).
- **Stale state docs:** HANDOFF says monkey_jar "waiting on VO" (it was posted), Hormozi "never backed up" (it was, 12-01), wrong_views "next: record v2" (take3 + rounds 3–4 exist). ROADMAP "Now: rebuild from scratch". The packaged `workflows/video/rescene.skill` / `rescene_share.skill` are 11-21 copies (128 vs 277 lines).

## E. Cost and speed
1. **The skills get cut off after compaction.** Claude Code keeps only the first ~5,000 tokens of each skill after auto-compaction. gen and rescene are ~7k tokens each, so mid-run they lose §6a–§8 (audio, Edit Lab, learn, post) and rescene's library save, two-tries, content-fit and Edit Lab rules. Fix: lean SKILL.md routers (~150 lines) + reference files; drop the duplicated "Always land on main" block from the top (CLAUDE.md already says it).
2. **Startup reading is ~25–35k tokens per chat** (CLAUDE.md requires REQUIREMENTS + ROADMAP + IMPROVEMENTS + HANDOFF, then the skill + LEARNINGS), much of it stale; task-observer also asks to load before every session's first tool call. Fix: a ~30-line `rules_core.md` + current-state HANDOFF; topic files on demand.
3. **About 200 lines of glue are hand-written every run**: build.py (217/136/125 lines in past runs), a 27-cue SFX sheet, scene_starts, Edit Lab build_page.py, curl posting chains. Fix: four run-folder commands: `gen.build <run> preview|final [--only]`, `gen.audio <run>` (auto cue sheet; even better, map the .aep's own audio-layer timings to the EarnEdits pack), `edit_room.make <run>`, `gen.post <run> --at ... [--draft]` (runs qc --final, uploads, idempotent post, posted.md, usage record). Saves an estimated 15–30k tokens and 5–15 turns per reel.
4. **The Edit Lab is mandatory on every version** (asset uploads + publish + tests each round). "Run tests twice" proves nothing (deterministic). Suggest: lab on round 1 and on request; default = mp4 + "reply with notes or say 'lab'". This is the user's rule, so it needs their yes.
5. **Renders:** small re-renders (`--only`, ≤6 scenes, 540p) on local CPU by default (~15 min vs a ~2 h Kaggle queue); Kaggle for finals. REQUIREMENTS:39 says CPU only if Kaggle is down; :48 says keep waiting. Proposed: switch to CPU if queued > 20 min at 540p.
6. **Approvals:** the flow promises 2 + 1, but the text adds the brief questionnaire, wording suggestions, a selects sign-off, credit quotes and asset stops: 5–7 stops on a phone. Fold the selects into the script approval; no quotes under a per-reel budget; batch asset requests into one message.
7. **The brief "asked once, reuse next time" can't be reused** (saved per run). Use `gen/brief_defaults.json`.
8. **vidIQ:** cache outlier results for 7 days; write the caption, first comment and hashtags in the same pass as the script; drop the Instagram "title" (see H2).
9. **Library publish after approval is 5 manual commands.** Make it one, and fold in test_fit + the free ground truth (Route A step 7), which the batch never runs.
10. **A run state file** `gen/runs/<run>/state.json` (step, current script/take/mix files, approvals with dates) plus `gen.status <run>`, so a compacted or new chat knows exactly where it is (wrong_views has v2/v3 scripts, 3 takes, placement1–4, mix–mix4b and no marker of which is current).

## F. Hypothetical situations: what happens today, and what should happen
| Situation | Today | Should |
|---|---|---|
| Fresh container, /tpl missing, KAGGLE_USER unset | asked every chat; `kgl/run.py` crashes with FileNotFoundError; /gen never restores tpl and silently plans `psych`; py_aep/tokenizers/megatools/ghostscript missing | save KAGGLE_USER + a setup script on the environment once (with the user's OK); /gen step 0 restores tpl; errors in plain words |
| Kaggle queued 2 h | wait, or the watcher dies and a re-run re-queues | detach + Monitor; CPU for 540p after 20 min; `kgl.fetch` if the watcher dies |
| vidIQ out of credits | no balance check in /gen (only the caption fallback) | `vidiq_balance` at step A; the Opus advisor writes from vidiq_context.md; tell the user and redo with vidIQ later |
| ElevenLabs quota out | only "if down" fallbacks, which disagree (gen:81 vs REQUIREMENTS:86) | give the reset date; user records in the studio; Higgsfield placeholder only if asked |
| Higgsfield lapsed | the per-asset prompts rule exists; the balance is found only after trying | `balance` at the start; all prompts in ONE numbered message |
| "Post it", ambiguous day | the date-check rule is only in gen §8, not postzen | in postzen: no time = propose the next slot and confirm; always weekday + date + ET and UK |
| PostZen 20/month hit | no count check | count this month's posts first; warn at ≤3 left |
| Every group on cooldown | silently uses a blocked one | stop and ask: wait until <date> / rescene a new reel / reuse anyway |
| Non-EarnEdits reel | Route B measures only; /gen can't build from it; bar 0.92 on a reel we may not copy | say so up front in 2 lines, then ask once |
| "Just do it, don't ask" | undefined; rules pull both ways | defaults + vidIQ #1 + skip the soft stops; still stop before budget overruns and before posting (never counts as a yes to post) |
| Two chats at once | same Kaggle slug, a backup can overwrite the other's lib, usage recorded only on delivery | slug per run; merge-then-backup; reserve the group at plan approval |
| Quick question (like "was batch used?") | CLAUDE.md demands reading 4 long files first; the status block is added even when nothing runs | questions: ≤3 plain sentences, no pipeline load; "Status: nothing running" minimum |
| Compaction mid-run | the skill tail is lost; which take/script is current is unknown | lean skills + state.json |
| VO differs from the approved script | "high loss, say so" with no number; default = re-record | set a threshold; show the differing lines; offer re-record those lines OR keep the take and change the on-screen words |
| Scheduled post with a stale caption | nothing checks scheduled posts | postzen: at session start, list scheduled posts and flag captions that don't match the final script; qc compares caption sentences, not only numbers |

## G. How Claude talks to the user
- The status-block rule is only in gen:15 and REQUIREMENTS:53, not in rescene or postzen, and Claude broke it in this very chat (the "was batch used?" answer had none).
- "Explain in simple terms" (REQUIREMENTS:47) is never applied where the skills script messages: SSIM per scene, STATIC/TOO STILL, LUFS, "transition in, camera move + ease" tables. Add one "How to talk to the user" block per skill: plain words, scores as "looks the same / close / off", ≤5 lines, then the status block.
- SendUserFile is enforced only for selects and the batch mp4, not for renders, finals, storyboards, transition previews or the Route A showcase. Make it one global rule: anything visual the user must judge is sent, never a path. (Also check the tool names: the skills say "ArtifactData" / "Artifact asset:true"; the current artifact server exposes `upload_asset`, `db_*`, etc.)
- The copyable VO block rule contradicts itself (flow D vs §6a.1).

## H. Instagram / PostZen facts (Researcher, sources in the council report)
1. Reels show ~55–60 caption characters before "more" (125 is the feed figure). postzen:35 says 125.
2. PostZen's `title` is internal (YouTube fallback); Instagram has no title. The vidIQ "title" rule spends credits on nothing (verified in the PostZen OpenAPI). This touches a user rule: ask before changing.
3. No cover control: PostZen InstagramSettings has no cover field (verified), and the grid crops to 3:4. Check that the hook frame reads in the central 1080×1440, or tell the user to set the cover in the app.
4. Instagram caps hashtags at 5 (Dec 2025); qc doesn't count them. Tags belong in the caption, not the first comment; the first comment = CTA only.
5. Trial reels fail at publish on ineligible accounts; don't use them at ~0 followers.
6. -14 LUFS is a house standard, not an Instagram spec (keep it; just label it).
7. The qc safe zone (bottom 310 px) is looser than published guides (~350–420).
8. Add `-movflags +faststart` and BT.709 tags to the final mux.
9. Close the loop: pull post analytics (`vidiq_instagram_my_post_analytics`) after posting to settle posting times and hooks ("test 3 weeks" is never done).

## I. Other skills and housekeeping
- The "Always land on main" block was pasted into third-party skills (roast, session-handoff (chat-only!), ui-ux-pro-max, task-observer, find-skills). Repo copies of find-skills and task-observer are shadowed by the user-level copies, so edits to them may never load.
- The /roast personas are business-idea prompts (buyer, money read); fine for ideas, awkward for audits. An "audit mode" variant would help.
- `library/templates/zz_site_test.py` is still in the library, and /gen auto-includes everything.
- No evals for any skill (official guidance recommends ≥3 incl. trigger/no-trigger prompts).
- Descriptions: drop "the way the Michelin reel was made"; add "not for X — use Y" (rescene vs gen on "rebuild this reel with my script"); use fully-qualified MCP tool names (`mcp__vidIQ__…`).

## J. /find-skills: outside skills
Searched skills.sh for after effects, video editing, remotion, ffmpeg, instagram reels, social posting, motion graphics, voiceover.
**Install nothing.** Remotion/HyperFrames don't match our engine (HyperFrames also has telemetry and a flagged installer); the rest are generic or built for other posting tools.
Worth copying as ideas: HyperFrames' frame-time rounding rule (frame ÷ fps rounded down), a hard render-iteration cap and a code-enforced credit cap; the Reels cover/crop checklist; the close-the-loop analytics step; evals per skill.

## K. Fix order (proposed)
1. Today: fix the 9 Dec caption (with the user's yes) and check monkey_jar's live caption.
2. User decisions, asked once: ease (original vs quad_out), Edit Lab every round vs on request, Instagram "title", cooldown vs 3 reels/week, renders in git, model setup.
3. Code bugs B1–B22 (small, mostly 1–20 lines each), each re-tested.
4. Copy the lost corrections (C) into REQUIREMENTS / config / skills; add the rule "a correction saved in a run's brief also updates the standing rules in the same turn".
5. Rewrite gen / rescene / postzen as lean routers + reference files, with every contradiction in D resolved, the talk-to-user block (G) and the scenario table (F) as rules.
6. The automation commands (E3) and state.json (E10).
7. Rewrite HANDOFF as current state only; delete the stale .skill zips, test copies and zz_site_test.
