# Preflight loop: 2-5 checked passes before the first 540p render

User rule (2026-12-09): check at least 2 and at most 5 times, frame by frame at 30 fps, until there are no visual inconsistencies, BEFORE the first 540p render. Used by `/gen` (step E) and `/rescene` (batch step 3b, and Route A before round 1).

## One pass
0. **Motion check first (user 2026-12-23):** `python3 -m gen.motion <scene.json>` must PASS, see the `motion` skill.
1. **Proxy render:** every frame at 30 fps, 270 px wide. Use the same flags as the planned 540p (same `--samples`, blur, LUTs, fps); only the width changes.
   - `/rescene` batch: `python3 -m extract.rescene_batch <zip> <reel> <name> --stage 8 --local --proxy [--only s03,s04]`. It renders to `batch/proxy/`, runs the checker against the reel and stops. Pass 1 renders every scene; later passes add `--only` (unchanged scenes keep their proxy).
   - `/gen`: render with the engine directly (`node engine/render.mjs … --fps 30 --preview 270`), or use `kgl.render` with `--extra "--samples N --preview 270"`. Stitch with `stitch.py <dir> <out> 270:480`.
2. **Automatic check:** `python3 -m gen.preflight <proxy.mp4> --ref <original> --out <run>/preflight/pass_N --allow <run>/qc_allow.json`.
   - The ref is the original on the same timeline: the posted reel for `/rescene`; `work/qc_ref.mp4` (built by `gen.qc`) or the group's previews for `/gen`.
   - Exit 1 = FAIL. Report: `pass_N/report.md`.
   - Middle passes add `--changed <first>-<last>,…` (the frame ranges of the scenes re-rendered this pass), so the strips cover only those. The `/rescene` `--proxy --only` run adds it for you.
3. **Eye pass (always, even when step 2 says PASS):** open `cuts.jpg`, every `strip_NN.jpg` and `flags.jpg` with Read. Look for the list below.
   - Which strips to read (user 2026-12-09: save usage without losing quality):
     | Pass | Strips (every 3rd frame) | Cuts + flags |
     |---|---|---|
     | 1 | whole reel | whole reel |
     | Middle passes | only the scenes changed this pass (`--changed`) | whole reel |
     | Last pass (needed no fix) | whole reel, no `--changed` | whole reel |
   - So every frame gets at least 2 full looks: one after its last change, and one on the last pass. Cut frames and flagged frames are checked on every pass.
4. **Log it:** add a line to `<run>/preflight/log.md`: pass N, auto result, what the eye pass found, and what was fixed.
5. **Fix** each finding at its source (template params or engine; engine gaps go in `extract/LEARNINGS.md`). Then run the next pass on the changed scenes.

## When to stop
| State | Do |
|---|---|
| Opus advisor says a pass (any, pass 1 included) is perfect, no changes | Stop. Start the 540p render (user 2026-12-11; overrides the minimum of 2). |
| Pass 1 is clean, no Opus verdict | Run pass 2 anyway (a confirming pass). Minimum is 2. |
| Pass N (N ≥ 2) clean: auto PASS + eye pass finds nothing | Stop. Start the 540p render. |
| Pass 5 still has findings | Stop. No 540p. Send `flags.jpg` and the log to the user and ask. |

"Clean" means a pass where you fixed nothing. A pass that needed a fix is never the last pass.

## What the checker flags (vs the original, so template design passes)
| Flag | Meaning | Usual cause |
|---|---|---|
| flash | one frame differs from both neighbours, which match each other | a layer in/out point off by a frame, a missing still for 1 frame |
| hitch | a repeated frame inside motion (stutter) | a keyframe on the same value twice, a frame dropped in render |
| judder | a run of repeated frames: footage moving at 15/24 fps in a 30 fps timeline | footage not conformed; stock clip at 24 fps (one repeat every 5th frame) |
| pop | something appears in one frame | the original animates it in; a missing ease or trim path |
| black / freeze | black or still picture | gap between scenes; footage shorter than its slot |
| cuts | a cut off by 2+ frames, missing or extra | scene window or `scene_starts.json` drift |
| still (warn) | a second with < 40 % of the original's motion | a still standing in for footage with no push-in |
| edge (warn) | a steady 1-3 px band on a frame edge | scale/crop seam, layer not covering the frame |
| file | not constant 30 fps, or frame count differs from the original | wrong `--fps`, a scene window rounded |

Without `--ref` every finding is a warning (the checker can't tell design from bug). Always pass `--ref`.

## Eye pass: what to look for (the checker can't see these)
- Text: readable, inside the safe zone, no overflow, no fallback font, nothing overlapping a photo.
- Holders hug their words; word rows evenly spaced.
- Each cut (`cuts.jpg`, frames -3..+3, ours over the original): box edge hard, blur continuous with no echo or stepping, and the new scene settles sharp.
- Depth effect: the dolly runs after each cut; text stays in focus.
- Colour or brightness jump between neighbouring frames that the original doesn't have.
- Props and assets right for our story; no third-party leftovers.
- A word that animates in before its VO line (`/gen`).

## Why 30 fps frame by frame
- Every flagged class above lasts 1-2 frames (33-66 ms). A 3-frame strip misses them; this check reads every frame for flash, hitch and judder, and shows every cut at full rate.
- Pro QC suites check the same classes: Netflix's QC sheet lists duplicate and dropped frames, frame-edge errors and animation errors; `mpdecimate`-style duplicate detection needs relative thresholds because small props move little.
- Usage: about 10 sheet images per full pass for a 30 s reel (roughly 20k tokens, estimated); a middle pass reads only its changed scenes' strips.
- Cost: on the local CPU a 270 px proxy is only ~17 % faster than 540p (measured 9 Dec: 60 frames took 130 s vs 156 s). The loop stays cheap because passes 2+ re-render only changed scenes.
