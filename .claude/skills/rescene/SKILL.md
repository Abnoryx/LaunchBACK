---
name: rescene
description: "Reverse-engineer a short-form motion-graphics reel (Instagram/TikTok/After Effects style: kinetic text, camera pushes and whips, 3D props, flashy transitions) and rebuild it as parameterised per-shot templates in our WebGL engine — from its After Effects .aep project when we own it (exact copy, all assets harvested), else from the video alone. Use this whenever the user gives or names a reel/video or an .aep/template project and wants it broken down, measured, copied in style, 'extracted', 'rebuilt', turned into templates, or asks for the cuts, transitions, eases, camera moves, fonts or text timing of a video — even if they don't say 'rescene'. Also use it to improve the extractor itself (it learns from every run)."
---

## Always land on main
**All pushes go to `main` unless the user says otherwise (user rule, 2026-12-01).**
Everything this skill produces or changes (code, runs, learnings, library entries, renders, skill edits) must be
committed and pushed to `main` — not left on a side branch. Merge any work from other branches into `main` as well.

# /rescene — reel (+ .aep) in, per-shot templates out, smarter every run

**Pick the route first:**
- **Batch mode — DEFAULT for any Earn Edits / owned .aep project** (user decision 2026-11-29: "good af", cheap on
  usage): `python3 -m extract.rescene_batch <zip> <reel.mp4> <name> [--root COMP] [--stage N] [--baseline lib/x/parity/final.md]`.
  Runs Route A stages 1–9 with NO agent review loop, then writes `/home/user/tpl/lib/<name>/batch_report.md`. See "Batch mode" below.
- **Route A — manual .aep route**: the same steps by hand with review rounds. Only for scenes the batch report flags
  as failing, or when the user asks for it. See "Route A" below.
- **Route B — video-only route** (reels we don't own): steps 0–5 below. Measure, never copy their pixels.

Code: `workflows/video/extract/` (Python, CPU). Plan + research: `workflows/video/EXTRACT_PLAN.md`,
`workflows/video/reports/Reel reverse engineering methods.md`. Standing video rules: `workflows/video/REQUIREMENTS.md`
(read it first; they apply here too — one job at a time, check twice, save outputs to git). Earn Edits .aep scenes
may be used exactly (user has permission); other reels are reference only. Their files never go into git.

## Batch mode (default) — one command, minimal usage

**Why:** a manual rescene burns usage on review rounds; the batch spends it only on scenes that fail. Tested 2026-11-29:
Sells (0.904 mean SSIM at 540p vs 0.868 manual full-res) and a from-scratch Psychology Trick (after the fixes below).
**Read `extract/BATCH_LEARNINGS.md` first** (what the batch gets wrong, backlog, per-run log).

1. **Inputs only:** the project zip + the posted reel mp4 (user supplies the reel; zip comes from the MEGA folder via
   `extract.aep_fetch`, or `/home/user/tpl/zips`). Never read old dumps, templates, LUTs, notes or scores of the same
   project unless the user asks — a "from scratch" rescene must not reuse anything. Restore `/home/user/tpl` first
   (`python3 -m kgl.tpl_backup restore`) if missing.
2. **Run** `python3 -m extract.rescene_batch ...` in the background (`nohup ... > /tmp/log &`) and watch for
   `STATUS running` (tell the user the GPU started; tell them if queued > 20 min). Stages skip if their output exists;
   `--stage N` restarts from N. Takes ~15 min, ~10 of which is the Kaggle 540p render.
2b. **Options added 2026-11-30 (all in `extract/rescene_batch.py`):** `--local` renders stage 8 on this container's CPU
   (3 scenes in parallel, ~2 s/frame at 540p per process; needs `cd workflows/video && npm ci` and `apt-get install -y ghostscript imagemagick`
   once per container) with Kaggle as the backup when the queue is short; `--tag _v2` keeps a second run's output/report apart
   (`batch_v2/`, `batch_report_v2.md`) so a local and a Kaggle run can coexist; `--only s03,s04 --reuse <lib>/batch/r1` re-renders just the
   changed scenes and copies the rest (never re-render unchanged scenes). Root comp = the comp that BUILDS the picture (covers the reel,
   most text/shape/camera/3D/precomp layers; sound-design wrappers lose), and a root that is one precomp is descended automatically.
   Start long jobs detached (`setsid nohup ... < /dev/null & disown`) and wait in the same call or with Monitor, or they die when the call returns.
   **Getting the files:** MEGA downloads from this container are blocked (plain-HTTP storage hosts); a Kaggle job can fetch them:
   `python3 -m kgl.run kgl/jobs/mega_fetch.py <outdir> <fetch.json {"urls": [...]}> --name mega-fetch --no-gpu` (only with the user's OK), or use Drive/Kaggle uploads.
3. **Read only the report** (`batch_report.md`): per-scene SSIM against the paper (0.80) / dark (0.70) bar,
   motion check (STATIC?), motion match vs the reel (TOO STILL / TOO BUSY), comparison with a manual baseline if given.
   Send the user the 540p mp4 (`SendUserFile`) plus the side-by-side sheets of the weakest scenes. **Do not** view frame
   strips scene by scene — that is the usage the batch exists to save.
4. **Fix only what failed:** scenes below the bar or flagged STATIC/TOO STILL → engine gap (check `coverage.json`
   unsupported effects first). Fix in the engine, never a per-shot hack, log it in `extract/LEARNINGS.md`, re-run
   `--stage 8`. Everything passing → no usage spent on it.
5. **Library:** only after the user approves a full-resolution render (REQUIREMENTS), or says "save it" explicitly. Batch output stays
   private in `/home/user/tpl/lib/<name>/` until then. To publish: `python3 -m extract.library_publish <name> "<Title>" --batch batch_v2 --round "<what was rendered>"`
   (catalog text-insert, scenes under their bar as `draft` with a known-gap note, previews, CLIP descriptions (`pip install tokenizers`), Kaggle backup).
   Note /gen auto-includes every `/home/user/tpl/lib/*/templates` folder regardless of status, so delete test copies (e.g. `sellsb`, `psychnew`) from there.
5b. **Always check the picture before sending a batch video:** read the root comp's layers and the shot names first. A project whose "root" holds one
   rendered video plus sfx (Hormozi's sound-design comp) scores ~0.98 against itself and is not a rescene.
6. **Known limits (say so in the report):** renders are video only (no audio track); no fitted colour LUT yet;
   540p approval is a sanity check, not final; engine gaps (unsupported effects) are flagged, not fixed.
7a. **Batch is for round 1 ONLY (user rule, 2026-11-29).** Every edit after r1 — user notes, fixes to failing scenes,
   round 2, further iterations, the full-res final — is done the traditional way (Route A review rounds: motion +
   transition check per scene, check twice, Edit Lab), **by the latest Opus model** (currently `claude-opus-5-5`: run the
   work in an Opus subagent via the Agent tool with `model: opus`, or switch the session to Opus), never by re-running
   the batch. The batch may still be re-run from `--stage 8` only to re-render after an engine fix, but the judging and
   the fixing of those edits stays manual and on Opus. Hand Opus the report, the user's notes and `extract/LEARNINGS.md`.
7b. **IMPROVE IT EVERY RUN (user rule, 2026-11-29).** After each batch run, before the final message: append a dated
   entry to `extract/BATCH_LEARNINGS.md` (what failed, why, the fix, the new gap), implement at least one improvement
   from its backlog or from what the run exposed (script in `extract/rescene_batch.py`, engine fixes in `engine/`),
   re-test it on an already-rendered project with `--stage 9` (free, no render), commit and push. If nothing went wrong,
   take the next item from the backlog. Keep the skill text in sync with the script.

## Route B — video only

## 0. Read what earlier runs learned
Read `workflows/video/extract/LEARNINGS.md` before anything else. It holds the rules found the hard way (thresholds,
failure modes, user corrections). Follow them over the code defaults when they disagree, then fold them into the code.

## 1. Run the extractor
```bash
cd workflows/video && python3 -m extract.run <video> <name>        # add --no-text for a fast pass
```
Writes `extract/runs/<name>/`: `info.json`, `frames.npy` (BT.709 analysis stack, not committed), `measure.json`
(signals, cuts, transitions, camera), `ocr.json`, `breakdown.json`, `storyboard.jpg`, and `score.json` when ground
truth exists (`extract/gt/<name>.json`). Stages are cached; delete a file to redo that stage.
Typical CPU cost for a 30–60 s reel: ingest ~5 s, measure ~15 s, OCR several minutes (the slow part).
Heavy stages (OCR, future GPU models) and every render run on the user's Kaggle GPU (REQUIREMENTS.md rule; runner: `workflows/video/kgl/run.py`).

What each stage gives (and why it's done this way):
- **Cuts + transitions** (`measure.py`): histogram jump *and* the shots either side must differ, so snap zooms and
  flashes inside a shot don't count as cuts. Transition tags (flash_white, dip_black, invert, blur, whip,
  zoom_punch, rgb_split, hard_cut) come from per-frame signatures judged against each side's own level.
- **Camera** (`measure.py`): DIS optical flow + RANSAC similarity per frame → pan/zoom/roll curves in 1080 px.
- **Eases** (`eases.py`): dynamic programming finds the keyframes, each segment gets the best library ease
  (quad/cubic/expo/our AE eases...) or a free bezier when none fits. Timing comes from measurement, never from a VLM:
  VLMs reproduce looks but get timing wrong.
- **Text** (`text.py`): RapidOCR word boxes on changed frames, linked into word tracks with their own move keys.

## 1b. Save the transitions as separate assets (user rule, 2026-11-24)
Every rescene run also exports each DISTINCT transition on its own, with a preview video the user can watch:
```bash
cd workflows/video && python3 -m extract.transitions_export <name>     # reads extract/runs/<name>/measure.json
```
Per transition type it writes `library/transitions/<name>/<tag>.json` (spec: tag, frames, params, how many uses, the cut
frames where the reel uses it, `params_source`) and `<tag>.mp4` (the move on two neutral cards, A paper / B dark, once at real
speed and then 4x slow, so the move itself can be judged — never the reel's pixels), and adds a `draft` entry to
`library/catalog.json` `transitions`. Recipes live in `library/transitions.py` (hard_cut, whip, zoom_punch, flash_white,
dip_black, invert, blur, rgb_split); a tag with no recipe is listed as skipped — add the recipe, don't drop it. Params are
per-tag defaults until measured per use (say so). **Send the preview mp4s to the user in the same message as the
storyboard (step 2)**; their corrections (direction, frames, strength, "less glitch") are saved as notes/rules and fix the
recipe. Commit the previews (small, neutral cards) and push to `main`. For Route A (owned .aep) the project's own layer keys
give exact frames/eases: pass them as `params` to `transitions.export()` instead of the defaults.

## 2. Check the breakdown with the user (cheap, before any build)
Send `storyboard.jpg` and a short shot table (shot, frames, transition in, camera move + ease, words). Ask what's
wrong. Every correction is saved — see step 5. Don't build before this sign-off: fixing a breakdown costs seconds,
fixing a built shot costs a render.

## 3. Match archetypes, then build
For each shot pick the closest template in `workflows/video/library/templates/` (catalog: `library/catalog.json`) by
its features: world (paper vs dark, from luma), camera move, transition, word count/sizes, props. Fill the template
with the breakdown's timings and eases (`aeb.K((frame/30, value, ease_tuple), ...)`); the ease tuples come straight
from `breakdown.json`. No template fits → note it as a new archetype and scaffold one from the breakdown.

## 4. Fit by rendering (only the few params still off)
Render 360p previews (`engine/render.mjs --preview 1 --every 3`), compare to the reel frames for that shot, adjust
the handful of parameters that are off (positions, sizes, key times). Measure first and fit last: a black-box render
is ~0.5–5 s/frame, so blind search over many parameters is too slow (a 6-parameter CMA-ES fit ≈ 30 min/segment).
**Score every shot against the reel** with `python3 -I engine/parity.py <frames_dir> <reel.mp4> 30 <out_dir> <label>`
(per-shot SSIM, mean abs diff, histogram distance + side-by-side sheets). Pass bar (REQUIREMENTS.md): SSIM 0.92–0.95 on
paper/text shots, 0.85+ on asset-heavy shots, and you can't tell them apart side by side. A shot below the bar goes back
to fitting; report the scores to the user. Then follow REQUIREMENTS.md: check twice, render, send, commit.

## 5. Learn from the run (do this every time — it's how /rescene gets better)
1. **Corrections → tests.** Write what the user corrected to `extract/runs/<name>/corrections.json`, e.g.
   `{"cuts_add":[97], "cuts_remove":[602], "transitions":{"455":["rgb_split"]}}`. These become permanent checks.
2. **Fix the code** for the cause (not the one reel), then run the gate:
   ```bash
   python3 -m extract.check --remeasure     # ease benchmark + every run with gt/corrections vs extract/baseline.json
   ```
   Keep the change only if nothing got worse; then `python3 -m extract.check --accept` to raise the baseline.
3. **Write the lesson** in `LEARNINGS.md` (date, reel, problem, fix, score change).
4. **Grow the priors**: approved shots go into the template catalog with their measured eases and timings.
5. Commit `extract/` changes, `runs/<name>/` (breakdown, storyboard, score, corrections — not frames.npy) and push.

## Route A — .aep route (steps 1–5 built; 6–8 planned — build in order)
**Run the steps back to back without asking the user between them** (user rule 2026-11-21); stop only for a real
blocker or a decision that is theirs (missing files, licence, taste). Report at the end, or at long waits.
Input: `<project>.aep` (+ its footage folder) and the posted mp4. Output: `library/templates/<project>/<shot>` per shot,
assets in `/home/user/tpl/lib/<project>/`, scores per shot. Read LEARNINGS.md first, as in Route B.

0. **Get the project** (user rule, 2026-11-22) — every .aep project zip is pulled from the user's MEGA folder
   https://mega.nz/folder/InRm3CQT#xF_C5lxUl2l7TzSSyA_IzQ by its file name:
   `python3 -m extract.aep_fetch "<zip name>"` (`--list` shows the folder; uses `/home/user/tpl/zips` first; needs
   `apt-get install -y megatools`, and `ghostscript` for `.ai` footage). Unzip into `/home/user/tpl/src/<project>/`.
   Then check the posted reel is the same video: contact sheet of the reel next to the project's own render
   (often in its footage folder) before step 4 — the reel caption/file name can belong to another project.
1. **Dump** — BUILT: `python3 -m extract.aep_dump <project.aep> /home/user/tpl/lib/<project>/<project>.json`
   (needs `pip install py_aep`; ~6 s). Everything the engine reads: comps, precomps, layers, parenting, keyframes + eases,
   expressions, effects, masks/mattes, mixed-style text runs, fonts, 3D layers, cameras, lights, markers, audio layers.
   → checked 2026-11-21: psych re-dump renders identical to the old dump (8 frames, mean diff ≤ 0.002).
2. **Coverage report before any render** — BUILT: `python3 -m extract.aep_coverage <dump.json> [out.json]` (uses the
   engine's own effect list and expression classifier). Then render 5 frames of the opening shot at 360p on CPU and
   look at them next to the reel before going further: it caught a reversed fold and a trim bug in Sells. (cheap): list every effect match-name, expression and layer feature in the
   dump; flag what the engine doesn't support yet (`engine.js` effect switch). Gaps get fixed in the engine first —
   one fix serves every project. Saves wasted Kaggle renders.
3. **Harvest assets** — BUILT: `python3 -m extract.aep_harvest <dump.json> <project folder> <name>` (hard links, so no
   extra disk; zip names like `#U2026` are decoded). Fonts the engine would draw with a stand-in are listed as missing. Into `/home/user/tpl/lib/<project>/` with `manifest.json` (path, sha1, type, used-by shots).
   Missing footage/fonts are listed for the user — never silently substituted. Then refresh the Kaggle backup
   (`kgl.tpl_backup`) so nothing lives only in the container.
4. **Split into shots** — BUILT: run Route B first (`python3 -m extract.run <reel> <name> --no-text`, ~25 s), then
   `python3 -m extract.aep_shots <dump.json> "<root comp>" <name> <out shots.json>`. Whip cuts land 2 frames late in the
   detector, crossfades ±5; a momentum-matched whip may not be detected at all — the project wins. Split from the project's own structure (top comp's layer in/out points + precomp boundaries),
   cross-checked against the mp4 cut detector (Route B measure). Mismatch > 1 frame → the mp4 was trimmed/retimed:
   find the offset/stretch by aligning cut times, store it as the shot's time map.
5. **Templates** — BUILT: `python3 -m extract.aep_template make <dump.json> <shots.json> <tpl dir>` and
   `... apply <shot_NN.json> <params.json> <out.json>` (params: texts by "<comp>/<layer i>", accent hex, footage by id).
   Times stay as in the project (render the template's `window` with --from/--to). Checked on Sells shot 1: template
   render == full-project render, pixel-identical. Not yet: shared-precomp dedupe, time-scale param. Every template also stores `fit` (see Content-fit below). Each shot → a self-contained template that reproduces the scene exactly. Auto-expose as params:
   text layers (string, font, size), fills matching the accent colour, image/footage layers (props), global time
   scale; everything else locked. Precomps reused across shots become one shared template. Catalog entry gets the
   features Route B measures (world, camera move, transition, word count, props) so it can be matched later.
   → check: template filled with the original content == dumped shot, pixel-identical render.
6. **Render + score on Kaggle** (`kgl.render`), then `engine/parity.py` vs the mp4 using the time map. Bar: 0.92 on
   paper/text, 0.85 on asset-heavy. Below the bar = engine gap → fix in engine, log in LEARNINGS, never a per-shot hack.
   Check twice (REQUIREMENTS.md) before showing anything.
   **Render rounds (user rule, 2026-11-22):** every scene renders separately (`kgl.render ... --shots
   parity_shots.json`), and the scenes are stitched together for the showcase. Round 1 at 540p (`--preview 540 --samples 1`)
   → send the showcase beside the reel and ask the user for changes, and also fix whatever is wrong by my own review →
   round 2 at 540p, re-rendering only the changed scenes (`--only s06,s09`) → changes if needed → final at full
   resolution. Never full-res before the final; never re-render unchanged scenes.
   **Round 2 scope (user rule, 2026-11-22):** the user's round-1 notes AND every fix from my own review both go into
   round 2, unless the user says to leave one out. Never wait for a separate yes on my own fixes.
   **Motion + transition check before showing any round (user rule, 2026-11-22; missed in gen r1 on EMOTION/story):**
   SSIM and still sheets don't catch missing animation. For every scene, compare motion against the reel: a strip of
   every frame across each cut (±6 frames) and a per-scene motion curve (mean abs frame-to-frame difference, ours vs
   reel). Flag any element that sits still or pops in where the reel animates it, any keyframed move/twirl/wipe that
   is weaker or missing, and any cut that is hard in ours but transitioned in the reel. Zero hard cuts that the reel
   doesn't have. Fix these before sending the round; list what was checked in the report.
7. **Free ground truth for Route B**: write `extract/gt/<reel>.json` (cuts, transitions, camera, eases, text timing)
   from the dump, run `python3 -m extract.check --remeasure`, and fix Route B wherever it misses. Every owned project
   makes the video-only route better.
7b. **Into the library first** (user rule, 2026-11-22): after the final render is approved, register every scene template
   (`library/catalog.json` templates `<reel>/sNN`: private `tpl:` path, window, slots, parity score, status proven if
   it meets the bar, else draft) and every harvested asset (`assets` `<reel>/<file>`, use-only licence). Only then is
   anything customised. The files stay in the private template folder + Kaggle dataset; the catalog only points to them.
   **Also save the review videos (user rule, 2026-11-23):** in the same step, the approved final render's scene mp4s
   (`<out>/sNN.mp4`, already one per scene) become the library previews that `/gen` ranks and the user reviews:
   scale each to 540p, then `gen.previews.keep(mp4, entry)` (moves it to `/home/user/tpl/previews/<reel>/sNN.mp4`
   and makes the 3-frame `sNN.jpg`), then `python3 -m gen.embed` and `python3 -m kgl.tpl_backup backup`. Private: never
   in git (bought scenes). No re-render needed; if a scene is missing, `python3 -m gen.previews` renders it.
8. **Original touch** (REQUIREMENTS.md picks 1–4, 6) is applied through the exposed params when a template is used in
   our videos — never by editing the template itself.

First test project: "Stop Trying to Please Everyone" (zip + old dump `tpl/an/json/stop.json` already restored). Then
sells, gen, Zeigarnik when bought. Which reel in `tpl/reels/names.txt` matches stop/sells/gen: confirm with the user.

## Two tries at most (user, 2026-12-01)
Try 1 is fully automatic and checked before the user sees it: dump -> coverage -> harvest -> shots -> templates (content-fit graph
stored) -> `python3 -m extract.test_fit` -> render -> parity + the motion/transition check vs the reel -> Edit Lab. Try 2 = the user's
notes plus anything my own review found. Never show a try that fails its own checks. Video-only (Route B) gaps that still cost tries:
TransNetV2 cuts, OCR text timing, a Google-Fonts classifier shortlist (IMPROVEMENTS_2026-12.md §7; model hosts must be reachable).

## Content-fit: every template must take ANY words first time (user rule, 2026-11-30)
"Every asset like text boxes ... matched to the things filling it, morphed and matched ... animations saved so the replaced assets
get the same ... all generations perfect first time." So a template stores not just its layers but how its layout responds to new content.
`aep_template make` does this automatically (`template.fit`, from `extract/fit_graph.py`), and `apply` reflows before swapping words.

**Method (what proven layout systems share; research 2026-11-30):**
- **Hug + padding** — a holder (pill, bubble, button, card) = its content + the template's own padding, like AE `sourceRectAtTime` boxes,
  Figma auto-layout "Hug contents" and Rive Layouts "Hug". Detected per text slot by sampling WHILE the words are fully on screen
  (45–90% of their time: holders grow in, shrink out and swap layers mid-scene); the smallest rect that holds ≥70% of the words with their
  centre inside, isn't a backdrop and leaves no more than ~2.5 line-heights spare on a side. Same-footprint rects (glow, backing) join it.
- **Copy-fit** — free words are binary-searched/shrunk to the template's width, never grown, floor 55% (Creatomate auto-fit, textFit,
  Adobe copy-fitting). Held words shrink only if the grown holder would leave the visible frame (measured on SCREEN: through nested
  precomps and the comp's camera, pinhole projection); past the floor apply prints a WARNING — /gen must shorten the words or pick
  another template, never ship an overflow.
- **N-slice** — only the box's size changes (never its scale), so corner radius, stroke and tails keep their look (Rive N-slicing).
  Both edges are tracked: the box changes by the words' width change and its centre by the mean edge move (left/centre/right-set words,
  and left-set words centred in a button, all fit). Paragraph (box) text is measured exactly as engine/text.js draws it (AE's stored lines
  for the template's own words, engine wrap for new words) and the box hugs height too (top fixed).
- **Animation kept, not replaced** — a holder's own size keys are multiplied by one factor (its grow/bounce stays); followers get the same
  offset on every key; text animators are untouched (AE range selectors are percent-based, so they retarget by design).
- **Morph between word states** — one box shared by words that swap ("Your Job" -> "Features") is fitted state by state and its width is
  keyed to hug each state, easing 0.3 s at the switch (Rive layout animation); things riding the box (an icon) are keyed per state too.
- **Flow + followers** — words side by side keep the template's gap; anything riding inside past the words (a logo) or sitting beside the
  holder (a Follow pill) moves with that edge; a centred button's left/right items move half each way. Never followers: the holder's own
  parents, camera rigs, children of the words; each follower belongs to ONE holder (same parent rig wins, else most overlap).

**Prove it before shipping any change to it:** `python3 -m extract.test_fit` — (1) the hand-verified pairs and followers of the sells
templates are detected; (2) every holder of every template is stress-tested with much shorter, longer and 3x words: box hugs with the
template's padding (±6 px; per word state ±8 px), no centre drift, inside the screen, size keys scaled together, overflows reported.
Then render stills of a real case and a stress case and look (2026-11-30: 42 stress cases, 0 failures; renders matched the hand-fitted
forty_hours_sells end screen and beat it on the bubble padding). `python3 -m gen.check` and `python3 -m extract.check` must still pass.

**Not built yet (say so):** footage slots (a replaced photo/video should store its on-screen frame and fit by subject-aware cover crop,
Cloudinary `g_auto`-style, plus a luminance match so a white doc doesn't flicker where the original was dark — today /gen's build does
this per run with FIT modes); non-rect holders (paths/ellipses); 3D holders seen at an angle (only flat-facing cameras are projected);
render-measured verification for every holder (stills are checked by eye today).
Sources: Adobe `sourceRectAtTime`/Responsive Design-Time docs and forums, Figma auto-layout help, Rive Layouts + N-slicing docs,
Creatomate/Orshot text auto-fit docs, textFit and copy-fitting references, Cloudinary g_auto, Lottie text `sz`/`ps`.

## Ground truth and benchmarks
- `extract/gt/r1.json`: the r1 reel's real cuts, transitions and camera from its AE project — the yardstick.
- `python3 -m extract.bench_eases [n] [noise_px]`: synthetic ease/keyframe benchmark (perfect labels for free).
- Add ground truth whenever a reel's real values become known (e.g. our own renders: the scene JSON is the truth).

## Not built yet (say so when relevant)
Route A steps 3–8 (see above). Font ID (DINOv2 Google-Fonts classifier → render-and-compare shortlist), colour/finish measurement, audio (VO word
timing, stems, SFX onsets), archetype auto-matcher, automatic fit loop, layer masks (SAM 2 / omnimatte need a GPU).
Order and choices: `EXTRACT_PLAN.md` phases P2–P4 and the research report's ranked list.


## EVERY version ships with the Edit Lab (user rule, 2026-11-26)
Every rescene deliverable (first pass and every revision) comes with the Edit Lab until the user approves the final version (one lab per run, registered in `workflows/video/edit_room/labs.json` via `lab.py`; parallel runs never share a lab, scratch file, or resolver port/cache): the same shared page as /gen (`workflows/video/edit_room/`, checklist in `edit_room/README.md`). Render previews, upload clips (`asset:true`), `python3 workflows/video/edit_room/room_from_templates.py <lib/<reel>/templates> clips.json room.json "<title>"`, `python3 workflows/video/edit_room/build.py room.json page.html`, run `node workflows/video/edit_room/tests/run.cjs` TWICE (both must pass), publish with `{db:{}, assets:{}, comments:{}}` to the same artifact URL, give the link with the render. Read pins with ArtifactData (`pins/reel`) and resolve with `workflows/video/edit_room/resolve_pins.py --run gen/runs/<run>` (see /gen §6b).
