# Batch rescene learnings (read before every `extract.rescene_batch` run; append after every run)

Script: `extract/rescene_batch.py`. Skill: `.claude/skills/rescene/SKILL.md` ("Batch mode").

## Current behaviour (stages)
1 unzip, 2 dump, 3 coverage, 4 reel cuts (Route B, no text), 5 harvest, 6 shots (auto root + auto descent),
7 templates, 8 render 540p on Kaggle, 9 score + report (SSIM per scene with paper/dark bar, STATIC check,
motion match vs the reel). Report: `/home/user/tpl/lib/<name>/batch_report.md`.

## Fixed so far (each found by a real run)
- 2026-11-29 unzip exits 1 on filename-encoding warnings -> accept 0 and 1.
- 2026-11-29 root comp: "longest comp" picked an audio-only comp (Psychology Trick). Now: comp no other comp uses,
  most enabled layers.
- 2026-11-29 a root that is one precomp spanning the whole reel gave 1 shot / 1 template (Psychology Trick: 1009 f).
  Now descends (`sound design` -> `transition` -> `Comp 1`) until real cuts show: 15 shots.
- 2026-11-29 paper/dark was always "dark" (0.70 bar). Now from the reel's middle-frame brightness; matches the manual
  Sells paper list (11 scenes). Bug caught while testing: the scorer needs the FULL scene names, not `s01`.
- 2026-11-29 added motion match (render change / reel change per frame; <0.5 TOO STILL, >2 TOO BUSY): a cheap stand-in
  for the flow-based temporal metrics (tOF / warping error) that the literature pairs with fidelity metrics, because
  SSIM and stills alone missed un-animated scenes before.

## Known gaps / backlog (take the next one each run)
1. No audio: renders are video only. Add the project's audio layers / the reel's audio as a reference track for review.
2. No fitted colour LUT (the manual runs fitted one with `engine/fit_luts.py`); expect a colour/contrast gap on
   scenes with Colorama-style grading. Automate the LUT fit as stage 8b (use only this project's frames).
3. Unsupported effects are only listed (`coverage.json`): Psychology Trick showed Cartoonify, Sharpen, Set Matte,
   BCC Edge Lighting. Implement in `engine/engine.js` (one fix serves every project), re-run `--stage 8`.
4. Scoring is SSIM + motion-ratio only. Research (FloLPIPS, tOF, warping error, VMAF) suggests adding a perceptual
   metric and a true optical-flow comparison; try LPIPS/VMAF on CPU for the worst 3 scenes only (keeps cost low).
5. Weak-scene diagnosis is manual: auto-attach the layers/effects used by a failing scene next to its score so the
   engine gap is visible without opening frames.
6. Descent only follows single-precomp roots; handle roots with a few big precomps plus overlays.
7. `--stage 9` re-decodes the whole render each time; cache frames if reports get run often.
8. Library publish: DONE as `extract/library_publish.py` (2026-11-30, first used on Hormozi); still needs the full-res render + approval step around it.
9. Cut times come from the project; a trimmed/retimed reel needs the time map (aep_shots prints the offset) — check it.

## Run log
- 2026-11-29 Sells (from zip, 540p): mean SSIM 0.904 vs manual 0.868 (full-res, older engine); fails s02 (0.797 paper),
  s09 (0.578). No scene STATIC. Batch usage per run is small (scripts + one report).
- 2026-11-29 Psychology Trick (from scratch, no old files): first pass 0.782 as one scene (bad root + single precomp);
  per-cut 0.766, weak cuts c04 0.11, c16 0.20, c17 0.32, c06 0.50. Four unsupported effects. Rerun after fixes pending.
- 2026-11-29 Psychology Trick rerun (from scratch, 15 shots after descent): mean SSIM 0.760 (scene-level, dark bar 0.70
  because the run used the pre-paper-detect script; rerun `--stage 9` to apply it). Failing: s05 scene 2 0.529, s13 pen trans 0.199,
  s14 wave 0.293. TOO STILL: s02 brain, s04 shape, s11 scene 8. TOO BUSY: s13 pen trans. Lesson: a `nohup ... &` job dies when the
  tool call returns -> start with `setsid nohup ... < /dev/null & disown` and wait in the same call (or Monitor).
  Backlog added: check the 3D scenes (brain is a GLB) - `modelopts.json` is not passed to the Kaggle render.
- 2026-11-29/30 Alex Hormozi (zip + reel fetched by a Kaggle job from the user's MEGA links, `kgl/jobs/mega_fetch.py`): batch scored 0.899
  on "4 shots", but those 'shots' are sfx/footage layers (`10th reel_2.mp4`, `keyboard single taps.mp4`, `paper rustling.mp4`), not scenes.
  Per real cut (22 inner cuts): 21 of 23 at 0.87-0.998, c22 0.00 and c23 0.36 (blank/very different, last ~140 frames). The very high scores
  may be inflated: the project embeds `10th reel_2.mp4` (0-453 f), which may be the creator's own render of the reel; verify before trusting.
  Fixes to make: (1) shot splitter must ignore audio-only/sfx footage and embedded-reel layers and use inner cuts when the "shots" don't match
  them; (2) flag any footage layer that is a full render of the reel; (3) per-cut scoring should be the default whenever inner cuts >> shots.
  Infra: MEGA is blocked from this container (plain-HTTP storage hosts) but works from a Kaggle job; kgl.run now percent-encodes output URLs.
- 2026-11-30 Hormozi REAL run (root = `10th reel`, 13 shots, paper/dark bars applied, Kaggle 540p after ~2 h queue; local CPU render
  (`--local --tag _local`, 3 scenes parallel, ~2 s/frame/process) ran as backup): mean SSIM 0.643. Pass: s01 .88, s02 .90, s05 .86, s06 .86, s12 .80.
  Fail: s03 .28, s04 .37, s07 .24, s08 .57, s10 .61, s13 .70 (paper). STATIC: s07, s08; TOO STILL: s03, s13.
  Coverage: 16 unsupported effects (Glow, Noise HLS Auto, Roto Brush & Refine Edge in `10th reel`; Fire comps: Scatter, CC Composite, CC Particle Systems II,
  CC Vector Blur). Lesson: the earlier 0.98 was a sound wrapper around the creator's finished video - never send a batch video before checking the root's layers.
  New: `--local` renders on CPU (needs `npm ci` and ghostscript here), `--tag` keeps local and Kaggle outputs apart.
  Backlog: implement Glow / Noise HLS Auto / Roto Brush first (they are in the real comp); Fire comps only matter if a scene uses them.
- 2026-11-30 Hormozi v2 (only the 3 CC Jaws scenes re-rendered via `--only s03,s04,s05 --reuse batch/r1`, local CPU): mean 0.643 -> 0.722.
  s03 0.275 -> 0.952 (pass), s04 0.370 -> 0.726 (still < 0.80 paper bar), s05 0.859 unchanged. Still failing: s04, s07 (.24, STATIC), s08 (.57, STATIC), s10 (.61), s13 (.70, TOO STILL).
  Cause found: engine CC Jaws measured `Center` from the padded rect origin; shape layers are drawn around their anchor so the opening sat in the corner and the black cover hid
  the scene. Fixed (centre shifted by rect centre - half layer size). SAME PATTERN (`c - rect[0]`) is used by twirl, spinblur, optics etc. -> likely the same bug for shape
  layers; check them next. Added Glow (approx, ADBE Glo2; threshold is 0-255 in the dump), Brightness & Contrast, Noise HLS Auto alias.
  Method that worked: single-frame render of the failing scene + reel frame side by side, disable one layer at a time in a copy of the dump to bisect, then one `console.warn`
  (render.mjs only forwards warnings/errors from the page) to print rect/params. Backlog: s07/s08 (static) next; Sharpen/Unsharp/Lumetri/Roto Brush still unsupported.
- 2026-11-30 Edit Lab for Hormozi v2: https://claude.ai/artifact/1KLpbon16hAnGkQEWrjR97 (registered in `edit_room/labs.json` as `hormozi`). Flow that works for a batch run:
  stub publish to get the URL -> copy clips into the scratchpad (the asset upload only reads there) -> upload (14 files in one call) -> `room_from_templates.py` -> `build.py`
  -> fixtures + `node tests/run.cjs` twice -> publish the same file path with `url`. The lab test hardcoded 20 thumbnails (gen reels); now compares against the real thumbnail count.
  The built page keeps the template title "LaunchBack Edit Room"; sed it to "<Run> Edit Lab" in the scratch copy so labs are distinguishable in the gallery.
- 2026-11-30 Hormozi saved to the library on the user's explicit ask, from the 540p v2 batch (not a full-res final): `python3 -m extract.library_publish hormozi "Hormozi reel" --batch batch_v2 --round "540p batch v2 (not full res)"`.
  13 scenes + 234 assets added to `library/catalog.json` by TEXT insert (the file has hand-compacted entries, a json round trip would reformat it); scenes under their bar are `draft` with a known-gap note;
  previews -> /home/user/tpl/previews/hormozi/, CLIP descriptions refreshed (needs `pip install tokenizers` here), Kaggle backup done (1.1 GB).
  /gen auto-includes every folder under /home/user/tpl/lib/*/templates regardless of status, so the test copies `sellsb` and `psychnew` are also visible to /gen: remove them from the lib folder if /gen should not see them.
- 2026-12-01 Regression check of the Opus WIP engine changes (dd280e1, NOT on main) vs the engine before it, sparse frames (3 fps, 540p, 1 sample), per-scene SSIM vs reel:
  Sells (23 scenes) mean 0.899 -> 0.906, no scene worse by > 0.01; Psychology Trick (psychnew, 15 scenes) mean 0.741 -> 0.738, worse: s05 0.509 -> 0.467.
  Hormozi v2 -> v3 (new engine): mean 0.722 -> 0.761; s07 0.24 -> 0.66, s06 .86 -> .91, s10 .61 -> .68, s11 .75 -> .77; worse: s12 .80 -> .74 (still passes), s09 .57 -> .54.
  Stop and Generation Effect could not be checked here (lib/stop is not in the Kaggle backup; lib/gen has no footage). Open: find what makes psychnew s05 and Hormozi s12 worse
  (suspects: the shape/text effect-point rect shift, modern B&C, Glow) before merging the engine changes to main. Method: `scratchpad/regress.py` (old engine via `git archive <commit>~1`, symlinked node_modules).
- 2026-12-01 Hormozi FULL-RES final (local CPU, `--local --full --tag _full`, 1080x1920, 1 sample, ~2 h wall for 13 scenes at 3 in parallel; load avg ~10 on 4 cores): mean SSIM 0.757 (540p v3 was 0.761, so 540p scores predict full res well).
  Pass: s01 .876, s02 .896, s03 .949, s05 .857, s06 .905, s11 .765, s12 .738. Fail: s04 .721 (bar .80), s07 .649 (.70), s08 .583 (.80), s09 .535 (.70), s10 .675 (.70), s13 .696 (.80, TOO STILL).
  Library: `hormozi/*` entries REPLACED from this run with `python3 -m extract.library_publish hormozi "Hormozi reel" --batch batch_full --round "full res ..." --replace` (13 scenes + 125 assets; 6 draft: s04 s07 s08 s09 s10 s13);
  previews are scaled to 540p by the publisher; Kaggle backup refreshed (1.09 GB). The catalog holds 125 distinct Hormozi asset names (the manifest lists 234 items sharing names).
  Housekeeping: `git status` shows tracked `__pycache__/*.pyc` and `library/previews/embed.npz` as modified after these commands; never commit them (restore with git checkout).
- 2026-12-11 Brands Are Beliefs (`brands`, 17 shots, 1227 f @30, 41 s reel): two batch problems.
  1) Drive zip damaged in 3 members (`fish overlay.mp4`, `4th reel.aep/glass smash.mp4`, `glass texture.jpg`; download size = Drive size, so the upload is bad). `unzip` exits 2 and stage 1 died.
     FIX shipped: stage 1 falls back to zipfile, keeps every member that reads clean, writes `<lib>/damaged.txt` and warns. Only `fish overlay.mp4` is used by the reel (shot 1); it renders without it, flagged to the user.
  2) `pick_root` chose `Comp 1` (34.6 s, another reel in the same project: "How long you've been in business", "stop pitching") over the real `11 th reel` (45.4 s, Nike / "They celebrate effort").
     Multi-reel projects break the "most visual layers" score. Caught by reading root text layers vs a reel contact sheet (step 2). Backlog: score roots by text-layer words vs OCR of the reel.
- 2026-12-11 brands, pass 2: `parity_shots.json` (the render split) is written once and was NOT rebuilt when stage 6 re-ran with `--root`, so passes 1-2 rendered with the wrong root's cuts (16 chunks; frames right, labels/`--only`/scores wrong). FIX: rebuilt whenever shots.json is newer. LUT fit (`engine/fit_luts.py` on the pass-2 proxy frames): 5 Looks LUTs, s17 luma SSIM 0.66 -> 0.82, s15 .84 -> .86, scene 6 .76 -> .84.

### 2026-12-13 — biz (Your Business Doesn't Need You)
- Drive zip was corrupt twice (same bytes re-uploaded); a fresh download from EarnEdits fixed it. Check md5 against the last bad copy before re-testing.
- Preflight 5 passes. Engine: BCC Cross Glitch (xglitch op), JIM Roundabout 3D expression rig, optional per-LUT Lens Vignette.
- Fitted MB Looks LUTs are wrong where the engine's own colours are wrong (purple icons -> dull). The .aep embeds the real LUT (MBL2 `lutr`); decode it first, fit only what is left. Backlog: do this in aep_dump.
- Deep Glow output bug found (averages glow, all sets) — not fixed, user wants approved sets unchanged for now.
- Result: mean SSIM 0.896 at 1080p; 11/12 over the bar.

### 2026-12-22 — joker (Why Joker Is Better Than Batman)
- Splitter over-split (16 shots for 8 scenes): every new prop with a picture started a shot. FIX shipped in `aep_shots.py`: a boundary counts only if at least half of what was on screen ends there (sets with fewer than 4 layers on screen are unchanged).
- The supplied mp4 was EarnEdits' "Comment JOKER" breakdown, not the clean reel: the animation is a 360x640 panel at x 296, y 180 of 720x1280, 16 fps, with a static caption over its bottom ~23 %. Cropped, resampled to 15 fps and compared above the caption only.
- Finding sets: the Drive connector search only lists folders the account owns; shared ones are missed. List with `https://drive.google.com/embeddedfolderview?id=<folder>#list`.
- One still per scene next to the reel (about 35 s for 8 frames) found every big error before the first full proxy pass. Do this first.
- Never render stills next to a running 3-worker pass: each browser takes ~3 GB of the 16 GB, and the extra ones got a scene's worker killed (s03).
- Preflight took 3 passes. Pass 2 looked clean to me; an Opus advisor at full proxy size found four real faults (crumbled ellipse, wallpaper stacking, chain blur, clean bar edges). All were engine gaps, fixed for `fx2` comps only.
- s03 is slow (~40 s a frame even at 270 px: 5 collapsed wallpaper precomps x 40 layers). Whole reel at 540p takes well over an hour; plan for it. Backlog: cache a static collapsed layer's texture between frames.
- Drive folder shared from another account: `canEdit` false, so it cannot be coloured red from here; the user does it.
- Round 1 540p: report mean SSIM 0.509, every scene under its bar, because the score includes the reel's burnt-in caption and a 1-frame offset. Same frames, top 76 % only, best of -1..+2 frames: s01 .61 s02 .51 s03 .47 s04 .59 s05 .67 s06 .72 s07 .83 s08 .84 (grain smoothed: .73 .65 .64 .72 .81 .80 .93 .95). s02 and s03 stay under 0.70 even smoothed: fine wallpaper / engraving detail against a soft 360 px source. Layout, timing and colour match by eye. Backlog: a mask + frame-offset option for the report when the reel has burnt-in captions.
- Edit Lab: `room_from_templates.py` now skips EarnEdits' "This is a guide layer" text, which showed as an editable word in every scene.
- Full res (1080x1920, local CPU, 3 at once, 4 cores): 60 min for 430 frames, s03 alone took the whole hour; peak memory about 12 of 16 GB. Every scene is 0.982-0.988 SSIM to the approved 540p.
- **Flicker missed until the final:** the project's adjustment layer has an Exposure expression (`seedRandom(index + time, true)`, +-0.04 stops), so brightness jumps about 2 % on every frame in all 8 scenes; the reel is steady (jitter 0.1-1.2 %, ours 1.6-3.3 %). The preflight at 1080p flagged f407/408 as one-frame glitches because of it. It is also why the motion-match ratio reads 1.3-1.7 and it was in the approved 540p. Kept as in the project, user asked. Backlog: preflight compares median frame-to-frame brightness jitter with the reel.
- `gen.embed` needs `pip install "tokenizers<1"` in a new container (1.0.0 is a pre-release without `encode`) and takes over 2 min the first time (model download); `library_publish` prints its failure but still exits 0.
