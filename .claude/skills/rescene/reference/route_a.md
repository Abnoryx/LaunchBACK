# Route A: manual .aep route (all steps built; the batch automates 1–9)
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
6. **Render + score on Kaggle** (`kgl.render`), then `engine/parity.py` vs the mp4 using the time map. Bar: the scorer's 0.80 paper / 0.70 dark (aim higher;
   side by side it should be indistinguishable). Below the bar = engine gap → fix in engine, log in LEARNINGS, never a per-shot hack.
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
7b. **Into the library first** (user rule, 2026-11-22): after the final render is approved (or, since 2026-12-13, as soon as a full-res render the user asked for is done: auto-save, no approval wait), register every scene template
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


## Two tries at most (user, 2026-12-01)
Try 1 is fully automatic and checked before the user sees it: dump -> coverage -> harvest -> shots -> templates (content-fit graph
stored) -> `python3 -m extract.test_fit` -> render -> parity + the motion/transition check vs the reel -> Edit Lab (`../gen/reference/edit_lab.md`). Try 2 = the user's
notes plus anything my own review found. Never show a try that fails its own checks. Video-only (Route B) gaps that still cost tries:
TransNetV2 cuts, OCR text timing, a Google-Fonts classifier shortlist (IMPROVEMENTS_2026-12.md §7; model hosts must be reachable).

