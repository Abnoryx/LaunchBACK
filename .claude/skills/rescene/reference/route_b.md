# Route B: video only (reels we do not own; measure, never copy pixels)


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
**Score every shot against the reel** with `python3 -I engine/parity.py <frames_dir> <reel.mp4> 30 <out_dir> <label> <shots.json>`
(per-shot SSIM, mean abs diff, histogram distance + side-by-side sheets). Pass bar (the scorer's): SSIM 0.80 on paper/text
shots, 0.70 on dark/asset-heavy shots (aim higher), and you can't tell them apart side by side. A shot below the bar goes back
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

