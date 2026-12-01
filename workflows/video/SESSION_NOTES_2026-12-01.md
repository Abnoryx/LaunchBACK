# Session notes, 29 Nov to 1 Dec 2026 (batch rescene, Hormozi, engine fixes)

Written for you to read, and for a new chat to implement into `main` once you approve. Plain terms first, details after.

## 1. The short version

- **Batch rescene works and is in the skill.** One command turns an Earn Edits zip plus the posted reel into 540p renders, scores and a report, with almost no review usage.
- **Hormozi is in the library** (13 scenes, 234 assets), saved from the 540p batch, not a full-res final.
- **The engine got better** (mean score on Hormozi 0.64 to 0.76), but the best engine changes are **not on `main`** yet. They are one unverified commit on the session branch, and two scenes got slightly worse with them.
- **Not done:** full-resolution render, replacing the library entries, and fixing 6 weak scenes (s04, s07, s08, s09, s10, s13).

## 2. Where the code is

| What | Where |
|---|---|
| Session branch | `claude/yoo-ygrpmg` |
| `main` | at `631f159`: has the batch tooling, skill, library entries, learnings. The unverified engine commit was reverted on purpose. |
| Unverified engine commit | `dd280e1` on the session branch ("WIP, UNVERIFIED"): `engine/engine.js`, `engine/gl.js`, `engine/text.js` (+75 lines) |
| Batch script | `workflows/video/extract/rescene_batch.py` |
| Library publisher | `workflows/video/extract/library_publish.py` |
| Skill | `.claude/skills/rescene/SKILL.md` (batch mode is the default) |
| Learnings log | `workflows/video/extract/BATCH_LEARNINGS.md` (run log, backlog, methods) |
| MEGA fetch job | `workflows/video/kgl/jobs/mega_fetch.py` |
| Edit Lab (Hormozi) | https://claude.ai/artifact/1KLpbon16hAnGkQEWrjR97 (registered in `edit_room/labs.json` as `hormozi`) |

Private files (never in git): everything in `/home/user/tpl` (bought project zips, fonts, dumps, harvested assets, renders). A 1.1 GB backup is on Kaggle (`launchback-tpl`, private) and includes the Hormozi library folder. The Hormozi zip and reel are in `/home/user/tpl/new/fetch/` and are **not** in that backup: ask the user for the two MEGA links again if needed.

## 3. What the batch does (stages)

`python3 -m extract.rescene_batch <zip> <reel.mp4> <name> [--root COMP] [--stage N] [--local] [--tag _v2] [--only s03,s04] [--reuse <folder>] [--baseline ...]`

1 unzip, 2 dump, 3 coverage, 4 reel cuts, 5 harvest assets, 6 shots (finds the root comp, descends into single precomps), 7 templates, 8 render 540p (Kaggle, or `--local` on this CPU), 9 score + report (SSIM per scene with paper/dark bar, "static" check, motion match vs reel).

Rules agreed with the user:
- Batch is for **round 1 only**. Edits after round 1 are done the traditional way by **Opus** (`claude-opus-5-5`), not by re-running the batch.
- Improve the batch every run: log in `BATCH_LEARNINGS.md`, take one backlog item, re-test free with `--stage 9`.
- Never use previous renders, templates or fixes when the user says "from scratch".
- Check the root comp and shot names **before** sending any batch video to the user.
- Library only after a full-res approval, or when the user explicitly says "save it".

## 4. Hormozi results (mean SSIM vs the reel at 540p)

| Run | Mean | What it was |
|---|---|---|
| First "0.98" | 0.899 | **Invalid.** It rendered a sound-design wrapper around the creator's own finished video (compared the reel with itself). |
| Real v1 | 0.643 | Correct root comp `10th reel`, 13 scenes |
| v2 | 0.722 | CC Jaws fix (scene 3: 0.28 to 0.95) |
| v3 | 0.761 | Opus agent's engine changes (unverified commit) |

v3 per scene (bar 0.80 paper, 0.70 dark): s01 .88, s02 .90, s03 .95, s04 .72 (paper, fail), s05 .86, s06 .91, s07 .66 (dark, fail, was .24), s08 .59 (paper, fail), s09 .54 (dark, fail), s10 .68 (dark, fail, was .61), s11 .77, s12 .74 (passes, was .80), s13 .70 (paper, fail, "too still").

Library state: 7 scenes `approved` (s01, s02, s03, s05, s06, s11, s12) and 6 `draft` (s04, s07, s08, s09, s10, s13), scored from the **v2** render. `/gen` auto-includes every template folder regardless of status.

## 5. Engine changes: what is on `main` and what is not

**On `main` (verified on Hormozi and tested):**
- CC Jaws centre fixed for shape layers.
- Glow (`ADBE Glo2`, approximate; threshold is 0 to 255 in the dump), Brightness & Contrast (legacy), Noise HLS Auto.

**On the session branch only (commit `dd280e1`, unverified):**
- Posterize Time preload (footage no longer vanishes in s09, s10, s11).
- Effect-point shift for shape and text layers.
- Rewritten CC Vignette; modern (non-legacy) Brightness & Contrast.
- Scatter, Lumetri (subset), Sharpen, Unsharp Mask, CC Particle Systems II (clears the layer).
- A fix so `onlyBelow` isn't passed into precomps.

**Regression check of that commit** (old engine vs new, sampled frames, 540p):
- Sells, 23 scenes: 0.899 to 0.906, **no scene worse**.
- Psychology Trick, 15 scenes: 0.741 to 0.738, **s05 worse (0.509 to 0.467)**.
- Hormozi: s12 0.80 to 0.74, s09 0.57 to 0.54 (both worse, s12 still passes).
- **Not checked:** Stop (its files aren't in the Kaggle backup) and the Generation Effect (footage missing).
- Suspects for the regressions: the shape/text effect-point shift, the modern B&C curve, Glow.

## 6. Things learned (so nobody repeats them)

- **MEGA is blocked from this container** (the storage servers use plain `http://`; the proxy only carries HTTPS). A Kaggle job can download them and hand the files back (`kgl/jobs/mega_fetch.py`, needs the user's OK each time). The Drive connector can't see a folder shared only by link and probably can't carry a 500 MB zip.
- A Kaggle upload from a phone failed for the user; Kaggle fetch via job worked.
- `kgl.run` could not download output files with odd names (apostrophes, emoji): fixed by percent-encoding URLs.
- **Kaggle queue** can take about 2 hours; the local render runs at about 2 s/frame at 540p per process (3 in parallel on 4 cores).
- This container needs, once: `cd workflows/video && npm ci`, `apt-get install -y ghostscript imagemagick megatools`, `pip install py_aep tokenizers`.
- Background jobs die when the tool call returns unless started with `setsid nohup ... < /dev/null & disown`.
- **Root comp detection:** the longest comp or the "unused" comp was wrong twice (audio-only wrapper; sound-design wrapper). Now: comp that covers the reel with the most text/shape/camera/3D/precomp layers, then descend while there is one shot.
- **Debugging method that worked:** render one frame next to the reel frame, disable one layer at a time in a copy of the dump to find the culprit, print values with `console.warn` (the renderer only forwards warnings/errors).
- **The same bug pattern** `(c[0] - rect[0])` (effect point measured from the wrong origin on shape layers) appears in other point effects (twirl, spin blur, optics); the Opus agent's effect-point shift addresses it.
- `catalog.json` has hand-compacted entries: edit it by text insert, not a JSON round trip. `library_publish.py` does this.
- The preview-embedding file `library/previews/embed.npz` is for **our own** shots; bought scenes (Hormozi) are described in the private file. Do not overwrite `main`'s version.
- `/gen` auto-includes every folder under `/home/user/tpl/lib/*/templates`, so test copies (`sellsb`, `psychnew`) are visible to it. Remove them from the lib folder if `/gen` should not see them.
- The Opus agent hit the account's 5-hour limit twice: expensive long runs of it should be split into small jobs.

## 7. What a new chat should do to land this on `main` (needs your approval)

1. Read this file, `CLAUDE.md`, `REQUIREMENTS.md`, `BATCH_LEARNINGS.md`. Restore `/home/user/tpl` (`python3 -m kgl.tpl_backup restore`).
2. **Decide the two regressions** (Psychology Trick s05, Hormozi s12): find the cause (start with the effect-point shift, modern B&C, Glow), fix or narrow the change. Use Opus for this (post-round-1 rule), in small jobs.
3. Re-run the regression check (old vs new engine, sampled frames) on Sells and any other reel with its files available; nothing worse by more than 0.01.
4. Merge: cherry-pick `dd280e1` (plus the fixes) onto `main`; do not force-push; `main` currently has it reverted, so re-apply it deliberately.
5. Re-render the Hormozi scenes that changed (`--only`, `--reuse`), then the **full-resolution** render (local, or Kaggle if the queue is short), check the Edit Lab, and ask the user to approve.
6. Replace the library entries with `python3 -m extract.library_publish hormozi "Hormozi reel" --batch <batch dir> --round "full res"` (it skips entries already in the catalog, so remove or update the old `hormozi/*` entries first), refresh previews, run the Kaggle backup.
7. Remaining weak scenes (s04, s08, s09, s13, and s10, s07 near the bar) need further engine work: see the backlog in `BATCH_LEARNINGS.md` (Roto Brush & Refine Edge, CC Particle Systems, CC Composite, S_Shake, expressions such as `wiggle`, `posterizeTime`).
8. Keep the skill text in step with the script, and add a short entry to `BATCH_LEARNINGS.md`.

## 8. Open questions for you

- Merge the engine changes with the two small regressions, or fix those first (recommended)?
- Should `sellsb` and `psychnew` be removed from the lib folder so `/gen` does not see them?
- Full-res render here (about an hour or more on this CPU) or Kaggle when the queue is short?
- Should the environment's setup script install the packages in section 6 so every new container is ready?
