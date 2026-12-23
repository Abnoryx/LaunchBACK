---
name: rescene
description: "Reverse-engineer a short-form motion-graphics reel (Instagram/TikTok/After Effects style: kinetic text, camera pushes and whips, 3D props, flashy transitions) and rebuild it as parameterised per-shot templates in our WebGL engine — from its After Effects .aep project when we own it (exact copy, all assets harvested), else from the video alone. Use this whenever the user gives or names a reel/video or an .aep/template project and wants it broken down, measured, copied in style, 'extracted', 'rebuilt', turned into templates, or asks for the cuts, transitions, eases, camera moves, fonts or text timing of a video — even if they don't say 'rescene'. Also use it to improve the extractor itself (it learns from every run)."
---
# /rescene: reel (+ .aep) in, per-scene templates out

Work in `workflows/video/`. The code is in `extract/` and the engine in `engine/`. The detail lives in `reference/`:
- `route_a.md`: the manual .aep steps, render rounds, motion check and library registration.
- `route_b.md`: video only.
- `content_fit.md`: how templates take any words.
- `../gen/reference/preflight.md`: the 2-5 pass frame check before the first 540p render.
- `workflows/video/UX.md`: how every reply looks; read it at the start of every run.

**Jobs from the Planner app:** follow `workflows/video/jobs/RUNNER.md` (queue, heartbeat, previews to the app, questions via `jobs.q ask`).

## Pick the route
| Input | Route | When |
|---|---|---|
| An owned .aep zip (EarnEdits) + the posted reel | **Batch** (default) | Round 1, always |
| Same, after round 1 | **Route A by hand** (`reference/route_a.md`) | User notes, failing scenes, round 2+, the full-res final |
| A reel we don't own | **Route B** (`reference/route_b.md`) | Measure only, never copy pixels |

## Standing rules (the user's)
- **Licence:** EarnEdits .aep scenes may be used exactly; the user has a subscription and will add more sets. Their files, fonts and renders never go in git. Other reels are reference only.
- **Batch for round 1 only** (11-29). Every later edit is judged and fixed by hand, with the motion and transition check.
  - Use an Opus advisor through the Agent tool (`model: opus`) for the judging. The batch may re-run `--stage 8` only to re-render after an engine fix.
- **Render rounds** (11-22):
  - Before round 1: the preflight loop (user, 2026-12-09). Check 2-5 times frame by frame at 30 fps until nothing is inconsistent. Minimum 2 passes; the last one must need no fix. After pass 5 with findings, stop and ask.
  - Exception (12-11): if the Opus advisor calls any pass perfect, with no changes, go straight to the 540p.
  - Round 1 at 540p, scene by scene.
  - Round 2 re-renders only changed scenes (`--only`) and includes the user's notes plus my own review fixes.
  - The final is full-res. Never go full-res before the final.
- **Engine gaps** get fixed in the engine, never as a per-shot hack. Log them in `extract/LEARNINGS.md`.
- **Library:** only after the user approves a full-res render or says "save it" (step 6). A full-res render the user asked for is saved automatically as soon as it is done and checked (12-13): no waiting for approval.
- **Edit Lab** on every version except the final full-res (`../gen/reference/edit_lab.md`).
- **Two tries at most** (12-01). Never show a try that fails its own checks.
- **Git:** push code and learnings to `main` (merge `origin/main` first; never force-push), plus the session branch.

## Batch flow
| # | Step | Detail |
|---|---|---|
| 0 | Source | No context given = the next set in the user's Google Drive (one folder per set, white = not done). Download via `drive.usercontent.google.com/download?id=<id>&export=download&confirm=t`, integrity-test the zip. When round-1 templates are built, colour the folder red (`folderColorRgb` `#fb4c2f`). A set marked `"next": true` in `workflows/video/planner_status.json` `drive` goes first; at the end update its entry there (`status`, `note`, drop `next`) and add the set to `templates` (`{"<reel>": {"name", "preview"}}`, preview = the Blob URL of a 540p cut of the final: `ffmpeg -i <final> -vf scale=540:-2 -c:v libx264 -crf 28 -an <reel>_preview.mp4`, PUT to `https://blob.vercel-storage.com/library/<reel>_preview.mp4` with `x-api-version: 7`, use the returned `url`) so it shows in the Planner Library with a video. |
| 1 | Inputs | Only the zip (`/home/user/tpl/zips`, or `python3 -m extract.aep_fetch "<zip name>"`) and the reel mp4. A "from scratch" run reads no old dumps, scores or notes. If `/home/user/tpl` is missing, run `python3 -m kgl.tpl_backup restore`. MEGA is blocked here; a Kaggle job can fetch it (`kgl/jobs/mega_fetch.py`, only with the user's OK). |
| 2 | Check the root | Read the root comp's layers first. A root that is one rendered video plus SFX (Hormozi's sound comp) is not a rescene: pick the comp that BUILDS the picture with `--root`. |
| 3 | Run | `setsid nohup python3 -m extract.rescene_batch <zip> <reel> <name> --until 7 [--root C] [--local] [--tag _v2] > /tmp/<name>.log 2>&1 < /dev/null & disown`, then watch it with Monitor. A plain `&` dies when the call returns. |
| 3b | Preflight | The batch must run with `--until 7` first (no render). Then pass N: `python3 -m extract.rescene_batch <zip> <reel> <name> --stage 8 --local --proxy [--only …]`. It renders a 270 px proxy at 30 fps, runs `gen.preflight` against the reel, and writes `batch/preflight/pass_N/`. Eye pass on `cuts.jpg`, `strip_*.jpg`, `flags.jpg`; fix in the engine; repeat. 2-5 passes; stop at the first pass ≥ 2 that needed no fix. Then `--stage 8` for the real 540p. Details: `../gen/reference/preflight.md`. |
| 3c | Motion | An exact copy keeps the original keys. Any scene whose movement we change or add follows the `motion` skill and must pass `python3 -m gen.motion`. New set: run it with `--profile` and note the numbers in that skill's `reference/evidence.md`. |
| 3d | Refit | Only when a scene is changed for one of our ideas, never for the exact copy: `../motion/reference/refit.md`, on a per-run copy. |
| 4 | Report | Read only `/home/user/tpl/lib/<name>/batch_report.md`. It has SSIM vs the 0.80 paper / 0.70 dark bar, STATIC, and TOO STILL / TOO BUSY. Send the 540p mp4 and the weakest scenes' sheets (`SendUserFile`). Don't view strips scene by scene. |
| 5 | Fix failures | For scenes under the bar or flagged: check `coverage.json` for unsupported effects, fix the engine, log it, then re-render with `--stage 8 --local --only s03,s04 --reuse <lib>/batch/r1`. |
| 6 | Library | Right after a requested full-res render is done (auto, 12-13), or on approval (the user asking for full-res = all scenes approved: set any `draft` the script marks to `approved`): `python3 -m extract.library_publish <name> "<Title>" --batch batch<tag> --round "<what>"`. Then delete test copies (e.g. `sellsb`, `psychnew`) from `/home/user/tpl/lib`, because /gen picks up every folder there. |
| 7 | Improve | Every run, append a dated entry to `extract/BATCH_LEARNINGS.md` and ship one backlog fix. Re-test it with `--stage 9` (free), then commit and push. |

**Flags:**
- `--proxy` (with `--local`): a preflight pass (see 3b).
- `--stage N` re-runs stages N and later, even if their output exists.
- `--until N` stops after stage N (7 = templates only).
- `--only` and `--reuse` need `--local`.
- `--full` renders full-res locally.

**Time:**
- Local CPU: about 2 s per frame at 540p, 3 scenes in parallel. Once per container it needs `npm ci` plus `apt-get install -y ghostscript imagemagick`.
- Kaggle: the queue can take up to ~2 h. Tell the user when the GPU starts, and if it is queued for more than 20 min.
- Up to 6 scenes go on local CPU.

**Limits (say them in the report):** video only (no audio), no fitted colour LUT, and 540p is a sanity check.

## When things go wrong
| Situation | Do this |
|---|---|
| Preflight still failing after pass 5 | No 540p. Send `flags.jpg` and `batch/preflight/log.md`, say what's left, ask. |
| `/home/user/tpl` missing | Run `kgl.tpl_backup restore`. `backup` refuses in a container that didn't restore. |
| A scene scores ~0.98 against itself | The wrong root (a rendered video). Re-run with `--root`. |
| The reel doesn't match the project | Make a contact sheet of the reel next to the project's own render. The file name can belong to another project. |
| Missing fonts or footage | List them for the user. Never substitute silently. |
| Kaggle is slow or down | Use `--local`. For kgl jobs, use `--max-wait` and collect later with `kgl.fetch`. |
| The user's note contradicts a rule | Ask once, quoting both. |

## Reply to the user
- Follow `workflows/video/UX.md` (header bar, buttons, run state, home screen, run board, end card). It beats any looser habit.
- Bare `/rescene` or "resume": show the home screen (`python3 -m gen.state home rescene`); "Next Drive set" = step 0.
- Short and structured: a table per scene (scene, score, flag, fix), no long paragraphs, no thinking out loud.
- Send videos and sheets with `SendUserFile`.
- End every reply with:
```
Status
- Done: …
- Waiting on you: …
- Next: …
```
