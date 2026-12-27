---
name: gen
model: opusplan
description: "Turn a full video script or an idea into a finished LaunchBack reel: vidIQ idea + script fitted to ONE group of rescened template scenes, voice-over (the user's own take, usually ElevenLabs Nathaniel C), EarnEdits SFX, music, QC gate, Edit Lab, post via Metricool, and learn from every note. Use whenever the user types /gen, pastes a script and asks for a video/reel/short, or asks to make a video from a script or idea — even if they don't say 'gen'."
---
# /gen: script in, finished reel out

Work in `workflows/video/` (`gen/` holds this skill's code). The detail lives in `reference/`; read a file there when you reach its step:
- `reference/build_audio.md`: build, render, VO, SFX, music, master.
- `reference/assets.md`: real vs generated assets, Higgsfield.
- `reference/edit_lab.md`: the review page and applying edits.
- `reference/carousel.md`: carousel mode (a Carousel plan row): ideas, slide copy, code render, post.
- `reference/preflight.md`: the 2-5 pass frame check before the first 540p render.
- `reference/unique.md`: reusing a set: same scenes, new real pictures and light.
- `workflows/video/UX.md`: how every reply looks; read it at the start of every run.

## Standing rules (the user's; they beat anything else here)
- **One group per reel.** Use one rescened source reel's scenes, in the original order, from the start (user, 11-24).
  - Cut scenes from the end once the VO is over; never pad with made-up captions (11-28).
  - Drop an original scene only when you're sure our story doesn't need it, and say which and why (12-01).
  - Cut a creator's own end CTA or ad.
- **Cooldown:** a group used by a run rests for 30 days (`gen.usage`). Keep that rule; the user will buy more template sets.
  - If every group is resting, `gen.groups` stops. Then ask the user: wait, rescene a new reel, or reuse one (`--group G --ignore-cooldown`).
  - Planner: a group listed in `workflows/video/planner_status.json` `early` was released early by the user: use it with `--ignore-cooldown`, then remove it from `early`. After scoring an idea against the groups, write those 0-100 scores to `scores` (`{"I-xxx": {"gen": 82, ...}}`) so the Planner shows real fit.
- **Reused set = same scenes, new pictures and light (user, 2026-12-27):** "not replace everything else. Just replace the assets and bg or lighting in a way that it looks different". Keep the scenes recognisable: layout, words' place, prop action, camera, timing. Pictures are real photos or footage, never drawn or AI-looking. Show 3 to 4 key scenes next to the old reel first. Read `reference/unique.md` at steps C and R.
- **One ease:** every bezier becomes `gen/config.json` `ease` (`quad_out`). The user never said "no quad_out".
- Texturing is DROPPED (user 2026-12-06): do no texture work.
- Every transition = box cut + heavy motion blur, and scenes get the depth effect (3D camera dolly + per-depth DOF): `workflows/video/library/transitions_motion.md`.
- **Transitions:** keep the original handoffs. A new one may come only from `library/transitions/DVR92iPjRIw/`.
- **Preflight (user, 2026-12-09):** before the FIRST 540p render, check 2-5 times frame by frame at 30 fps until nothing is inconsistent (`reference/preflight.md`). Minimum 2 passes; the last one must need no fix. After pass 5 with findings, stop and ask.
- **Spend:** the user signs off on the group and the selects before any build or credit spend.
- **Approvals:** idea, script, then posting. Everything else runs on its own and must pass `gen.qc` before the user sees it.
- **Assets:** real screenshots and footage first, generated last (`reference/assets.md`).
- **Templates:** bought templates, fonts and renders of bought scenes never go in git (licence).
- **Git:** push to `main` (merge `origin/main` first; never force-push), plus the session branch.
- **Models:** the user runs `/model opusplan`; you can't switch models yourself. If the user asks, say how.
  - For creative calls (idea ranking, script critique, scene plan review, reading a rejected shot), ask an Opus advisor through the Agent tool (`model: opus`). Give it the script, the brief and `gen/LEARNINGS.md`. Don't hand it mechanical work.

- **Plan first (user, 2026-12-07):** `/gen` makes nothing until it has the content plan's context for THIS reel: slot, funnel stage, post type, idea, CTA, proof rule. See step P. A reel with no plan row is not started unless the user says it is off-plan.

- **Competitors and clarity (user, 2026-12-25):** study what did well for competitors before ideas and before the script, write the plain story before choosing a group, and pass the clarity test before the user sees a script: `.claude/skills/content-plan/reference/competitors.md`. An average creator must get it on the first watch.

## Flow (run it in this order)
| # | Step | Command / output | Stop for user? |
|---|---|---|---|
| 0 | Load | Read `gen/LEARNINGS.md` and `gen/rules.json`. Check that `/home/user/tpl` exists, else run `python3 -m kgl.tpl_backup restore`. Run `python3 -m gen.usage` to see what is resting. For new library files run `python3 -m gen.library` and `python3 -m gen.previews` (renders only missing previews). | no |
| P | Plan context | Read `.claude/skills/content-plan/SKILL.md` and `reference/monthly.md`, the strategy doc's §6-§7 (funnel, CTA, proof, hook rules), the current `content/calendar/cycle-NN_*.md`, the latest `content/weeks/*.md` and `content/ideas/bank.md`. Find THIS reel's row: its slot (Mon 2:00 pm, Wed 12:30 pm or Thu 12:30 pm ET), stage (TOFU, MOFU or BOFU), type (Reel, or Carousel: then follow `reference/carousel.md` instead of steps C-G), idea, CTA, proof source. Write `gen/runs/<run>/plan_context.md` with those fields plus the stage's job, goal action and primary metric, the hook rules (line 1 speaks to a creator who already teaches; on-screen hook of 9 words or fewer; one idea; end looping back to the hook), the proof rule, and "no rev share or money terms". If the user named no slot, take the next open slot (Reel or Carousel) with a picked or recommended idea. If nothing matches, show the open Reel slots and ask which one. | only if no slot matches |
| A | Brief | Copy the latest `gen/runs/*/brief.json` into `gen/runs/<run>/` and ask (AskUserQuestion) only what is new: voice, pacing, SFX, music, posting slot. | only if new |
| B | Ideas | If the plan row already has a picked or recommended idea, show it with its stage and CTA and ask yes or swap. Otherwise run `vidiq_instagram_tiktok_outlier_search` (5 credits) with the WHOLE `gen/vidiq_context.md`, `plan_context.md` and the ICP as audienceQuery, for THIS stage only. Rank the top 5 (hook, message, evidence, CTA). Add the ideas to the bank. Either way, do the competitor study (`competitors.md` §1) and write the plain story (§2) before step C. | **yes: pick one** |
| C | Group + slots | `python3 -m gen.groups <script or idea> --out <run>/plan.json`, then `python3 -m gen.score <run>/plan.json`, then `python3 -m gen.slots <group> <first>-<last> <run>`. This gives `slots_brief.md`, `slots.json` and `scene_starts.json`. Then `python3 -m gen.selects <run>/plan.json` makes `selects.mp4`. | **yes: send selects.mp4 + scene table** |
| C2 | Script | Start from the plain story and `competitors.md` in the run folder. Run `vidiq_before_scripts_outlines_and_edits` with the context pack, `slots_brief.md` and the duration. Write one line per scene that fits its length, at about 2.45 words/s. The story decides the words; on-screen text and scenes that don't match are changed in step R. Check it with `vidiq_before_stating_script_length`. Save `script.txt` and `script_scenes.json`, and fill `slots.json`. Pass `plan_context.md` with the context pack. The script's CTA is the plan row's CTA (DM BUILD on BOFU). Then run the clarity test (`competitors.md` §3) and show its answers with the script. Draft the caption and first comment in the same pass (see the metricool skill). | **yes: script in a code block** with v4 [directions] inline. Ask: "record it, or generate with Jack John?" |
| D | Voice | First read `<run>/audio.json` (Planner **Audio** tab): `take` = the user's uploaded take to use (`<run>/takeN.mp3`). Then run `gen.voice` or `gen.voice align` (see `build_audio.md`). | user's take, if they record |
| R | Refit | Fit test on every scene (`../motion/reference/refit.md`), first when making the scene table in C, again after C2 with the final lines. A scene that doesn't fit its line or looks odd gets our own words, assets, action and movement, changed by hand with the `motion` skill on the run's own copy. Change the scene, never a clear line (user, 25 Dec). Put "what didn't fit, what we change" in the scene table. Set used before? Keep its scenes, swap pictures and light only: `reference/unique.md`. | no |
| M | Motion | Read the `motion` skill. Write `<run>/motion_plan.md`, then `python3 -m gen.motion <scene.json>` on every scene whose movement we changed or made. Must PASS before E0. | no |
| E0 | Preflight | After the build, before any 540p: proxy render (270 px, 30 fps, same flags), `python3 -m gen.preflight <proxy> --ref <original> --out <run>/preflight/pass_N`, then the eye pass on its sheets. Fix, repeat. 2-5 passes; stop at the first pass ≥ 2 that needed no fix (`reference/preflight.md`). | only if pass 5 still fails |
| E | Build + audio | Build each scene, run E0, then render, `gen.vo_plan`, `vo_place`, `sfx_mix`, `gen.master`, and mux (see `build_audio.md`). | no |
| F | Gate | Run `python3 -m gen.qc <reel> --run <run> --ref <original> --vo placement.json --words words.json --script script_scenes.json --caption caption.md` (add `--final` for the 1080p). It must say PASS. A flag that is template design goes in `qc_allow.json` with its reason. Then look at a frame strip per scene against its line. | no |
| F2 | Virality (user, 2026-12-13) | Every reel: run the Higgsfield virality predictor on the QC-passed reel. Check `mcp__Higgsfield__balance` first; it has no price quote, so say the balance and that the cost is unknown until the first run, then log the real cost here. Upload the mp4 (`media_upload`, PUT, `media_confirm`), then `virality_predictor` `create` with `model: virality_predictor`, `medias:[{role:video,id}]`. Save the score, hook strength, retention risks and job id in `<run>/virality.md` and show them with the reel in step G. If credits run out or it fails, say so and carry on: it never blocks the review. | no |
| G | Send | Send the reel with `SendUserFile` (display render), plus the Edit Lab link on every version except the final full-res. | **yes: notes, or approve** |
| H | Learn + post | See below. Post only on the user's yes, through the metricool skill. | **yes before posting** |

**Not built yet** (say so when it matters): a taste model, a pixel-exact overlap lint, OCR and font-ID for video-only /rescene, and a second GPU backend.

## Learn (every run, without being asked)
- **Plan built:** `python3 -m gen.learn pick <run>`.
- **Every user note:** `python3 -m gen.learn note <run> "<note verbatim>" "<what I changed>"`.
  - If the note can be checked by code, add `--rule "<expr over s>" --why "<rule>"`. Rules run on both shot plans and group plans.
- **Verdicts:** `gen.learn shot <run> <template> approved|rejected` and `gen.learn outcome <run> approved|rejected`.
- **Before changing /gen code:** `python3 -m gen.check`. It needs `/home/user/tpl`.
- **When the final is approved, once:** `python3 -m gen.usage record <group> <run>`. Posting doesn't record it again.
- **Close the plan loop:** when the reel is posted or scheduled, set its bank row to `used` and its cycle row's Status to `scheduled` (with the Metricool id in `posted.md`).
- **Keep the final:** don't commit it. Its Blob URL in `posted.md` (uploaded for Metricool) is the durable copy.
- Commit and push `gen/runs/<run>/` (no bought media), `rules.json` and `LEARNINGS.md`.

## When things go wrong
| Situation | Do this |
|---|---|
| `/home/user/tpl` missing | Run `python3 -m kgl.tpl_backup restore`. Never run `backup` in a container that didn't restore. |
| ElevenLabs on the free plan or out of characters | `gen.voice` stops. Give the script and ask the user to record it in the studio, then run `gen.voice align`. |
| vidIQ out of credits | Say so. Write a draft from `vidiq_context.md` and redo it when credits refill. |
| Higgsfield unavailable | Give the user copy-paste prompts (see `assets.md`). |
| Kaggle queue over 20 min | Use `--max-wait` and collect later with `kgl.fetch`. Small re-renders (≤6 scenes, 540p) go on local CPU. |
| Every group resting | `gen.groups` stops. Ask the user (see the cooldown rule above). |
| Preflight still failing after pass 5 | No 540p. Send `flags.jpg` and `preflight/log.md`, say what's left, ask. |
| `gen.qc` FAIL | Fix it and re-run. Never send a FAIL. Allow-list only template design, with a reason. |
| Alignment loss is high | The take doesn't match the script. Say which lines differ. |
| A note contradicts a rule | Ask once, quoting both, then record the answer with `gen.learn note`. |
| User away mid-run | Finish what doesn't need a yes and stop at the next approval. |

## Reply to the user
- Follow `workflows/video/UX.md` (header bar, buttons, run state, home screen, run board, end card). It beats any looser habit.
- Bare `/gen` or "resume": show the home screen (`python3 -m gen.state home gen`) before step 0.
- Short and structured: bullets or a table, no long paragraphs, no thinking out loud.
- Send anything visual (reel, selects, frame strip) with `SendUserFile`; a repo path is invisible on a phone.
- Put VO scripts and captions in a copyable code block.
- Give every date as weekday + date ("Wed 9 Dec").
- End every reply with:
```
Status
- Done: …
- Waiting on you: …
- Next: …
```
