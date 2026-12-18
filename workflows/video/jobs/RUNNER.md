# Job runner (the event-fired scheduled session)

The user starts jobs from the LaunchBack app (Rescene tab: rescene jobs; Post tab: post requests). The app wakes this session through the scheduled task's API trigger the moment a job lands (`site/lib/fire.ts`; the fire text arrives as a `<routine-fire-payload>` block, which only names the job: the queue files are the truth). There is no hourly schedule. This session does every queued post request, then runs ONE rescene job with the full skill.
**No shortcuts:** the user asked for "no quality loss". Every job runs exactly like a /rescene chat would, as **autopilot**: no check-ins between agreed steps. It stops only at the rules' own stop points, which become `ask` below.

Work in `workflows/video`. The helper is `python3 -m jobs.q …` (see its docstring).

## 1. Read every rule first (CLAUDE.md, 12-12)
Read each of these in full:
- `CLAUDE.md`
- `workflows/video/REQUIREMENTS.md`
- `workflows/video/HANDOFF.md`
- `workflows/video/UX.md`
- `.claude/skills/rescene/SKILL.md`
- the reference file for each step, when you reach that step

Don't act from recall.

## 2. Post requests first (their own lane, a few minutes each)
- Run `python3 -m jobs.q posts`. It claims every queued request in `jobs/post_requests.json` (or prints `[]`).
- Do each one with `.claude/skills/metricool/SKILL.md` "App post requests": `create` schedules the uploaded reel (`url`, `at`) with the run's `caption.md`; `move` / `delete` change the Metricool post `postId`. The slide in the app was the user's ask for that one request: do nothing else.
- Then `python3 -m jobs.q post-done <id> "<Metricool post id / what happened>"`, or `post-fail <id> "<why, in plain words>"` (the app shows it). Update `workflows/video/posts.json` and the run's `posted.md` as the skill says, commit, push.
- If the Metricool connector isn't in this session, `post-fail` each with "Metricool connector not attached to the runner" and carry on.

## 3. Claim a rescene job
- Run `python3 -m jobs.q claim`.
- If it prints `{}`, there's nothing to do (or another session is running): **end the session** (after step 2, if it had work).
- If the job's log says "restarted after a lost session", read its `log` and resume from the last finished step; don't start over.
- Run `beat <id> "<step>"` at every step and at least every 30 min. Without that, another runner takes the job back after 3 h.

## 4. Set up
- If `/home/user/tpl` is missing, run `python3 -m kgl.tpl_backup restore`.
- Engine: run `npm ci` in `workflows/video`, plus `apt-get install -y ghostscript imagemagick`, if they're missing.

## 5. Run the job
| Job | What to do |
|---|---|
| `round == 0` | rescene SKILL batch flow, steps 0–5, for `job.set` (the Drive set id). This includes the preflight loop (2–5 passes, or the Opus no-change go) and the Opus advisor. Render the 540p. Colour the Drive folder red and update `planner_status.json` `drive`. |
| `want == "round"` and `round ≥ 1` | `python3 -m jobs.q pins <id> <dir>`. Read `<dir>/prompt.txt` (the user's numbered notes). A pin with `element` names the exact layer the user tapped or circled (`comp`, layer `i`, precomp `path`): edit THAT layer, with no resolving needed. A pin with `elements` (several) is ONE change the user grouped: apply it to every element listed. Only pins without `element` go through `edit_lab.md` "Apply edits" with `resolve_pins.py` on `<dir>`. Use Route A by hand, plus your own review fixes. Re-render ONLY the changed scenes at 540p (`--only … --reuse`) and re-stitch. |
| `want == "final"` | Full-res (1080×1920) on Kaggle AND local CPU (REQUIREMENTS "Final renders run twice"). Check it with ffprobe. Then rescene step 6 auto-save: `library_publish`, previews, `gen.embed`, `kgl.tpl_backup backup`, HANDOFF. Then `done`. No Edit Lab for the final. |
| `answer` is set | The user answered your last question: apply it, then carry on from where you asked. |

The two-try limit and check-twice still apply: never show a try that fails its own checks.

## 6. Hand back a round (every round except the final)
1. Make a folder `<dir>`.
   - Put in one 540p clip per scene, named `s01.mp4`, `s02.mp4`, …, in reel order, plus the stitched `reel.mp4`.
   - Add `summary.md`: a scene table (scene | score | flag | fix), what changed for each user note, and the limits line from the skill.
2. Element maps, so the user can tap exact elements in the app: `python3 edit_room/hitmaps.py /home/user/tpl/lib/<set> <dir> [--only <changed scenes>]`. It writes `sNN.hit.png` + `sNN.hit.json` next to the clips. For scenes you didn't re-render, copy last round's maps. It needs `<lib>/assets`: if they're missing, rebuild them with `extract.aep_harvest`.
3. Run `python3 -m jobs.q preview <id> <round> <dir>`. It uploads the clips to Blob and sets the job to `review`; the user sees it in the app.
   - The Blob token is a network secret of this cloud environment for host `blob.vercel-storage.com`. If the upload gets a 401/403, `ask` the user to re-save it, then end the session.
4. Don't send files in chat: nobody is watching this session. The app is the place they're seen.

## 7. Stop points: ask, then end the session
Each of these is `python3 -m jobs.q ask <id> "<short question, plain words>"`, then end the session:
- preflight pass 5 still has findings;
- missing fonts or footage;
- a user note that contradicts a rule (quote both);
- two tries failed;
- the Drive zip is corrupt.

## 8. Finish
- Every run: append a dated entry to `extract/BATCH_LEARNINGS.md` and ship one backlog fix (rescene step 7).
- Commit and push to `main`, merging `origin/main` first; never force-push.
- Run `python3 -m kgl.tpl_backup backup` if `/home/user/tpl` changed.
- If something broke beyond the rules, run `python3 -m jobs.q fail <id> "<what broke, what to do>"`.
