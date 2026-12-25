# Handoff: current state only (updated Mon 7 Dec 2026)

Read `REQUIREMENTS.md` (rules) and the skill you're using. Replies follow `UX.md` (since Fri 11 Dec: header bar, buttons, `gen.state` home/resume/board). History lives in git log and `gen/LEARNINGS.md`, not here.

## Setup in a new container
1. **Private templates:** `cd workflows/video && python3 -m kgl.tpl_backup restore`. This brings back the fonts, reels, zips, lib notes and previews into `/home/user/tpl`, from the private Kaggle dataset (`KAGGLE_USER` comes from the environment).
   - Without it, renders silently fall back to other fonts and `gen.check` fails.
   - Never run `backup` before `restore`; the script refuses.
2. **Engine:** `npm ci` in `workflows/video`. For local renders, also `apt-get install -y ghostscript imagemagick`.
3. **Batch dump:** `pip install py_aep`.
4. **Per chat, not in git:** the EarnEdits SFX pack (`earnedits-sfx-pack.zip`, ask the user), music beds, and any reel upload.

## Planner (live 12 Dec)
- **LaunchBack app** (renamed 14 Dec; the old Library page and its delete/notes/upload routes were removed, the user rarely used them): the Planner is the home page at launchback.vercel.app (`/planner` forwards to `/`). Tabs: Next, Plan, Library, Ideas, Rescene, Audio, Post. UI is Material 3 Expressive (`site/planner/src/m3.tsx` + `index.css`); liquid glass removed 13 Dec (it lagged). Animate only transform/opacity/radius, never blur or filters. Reads the idea bank, calendar, `gen/usage.json` and `planner_status.json` live from main; every tap is one commit (`planner: <action> ...`).
- Source `site/planner/` (Vite). After UI edits: `cd site/planner && npm ci && npm run build`, then commit `site/public/planner/index.html`. API: `site/app/api/planner/route.ts`, parsing in `site/lib/planner.ts` (`node --test site/lib/planner.test.ts`).
- Deploy: Vercel project `launchback` (id `prj_DMuMjP9LTEXsI3DpJOsF6PFieRk5`) is linked to this repo (root `site`); every push to `main` auto-deploys to launchback.vercel.app. The old launchback-library.vercel.app forwards there (308). Login cookie is per domain.
- **Rescene tab + job queue** (13 Dec): the app queues jobs in `workflows/video/jobs/queue.json` (`site/lib/jobs.ts`, `/api/jobs`). The scheduled task "Rescene queue runner" (`trig_01UACX8yV9NLKZFNY7891BQS`, hourly at :21, fresh session) follows `workflows/video/jobs/RUNNER.md` with helper `python3 -m jobs.q` (tests: `python3 -m unittest jobs.test_q`). Previews go to the Vercel Blob store `launchback-previews` (`store_rwdMNB7VMQY4rnof`, linked to the project as `BLOB_READ_WRITE_TOKEN`); runner sessions need that token saved as a network secret for host `blob.vercel-storage.com`. The scheduled task has no connectors (the org can't attach them), so Drive goes through the download URL. Plan: `docs/superpowers/plans/2026-12-13-rescene-from-app.md`.
- **Annotate review (Edit Lab in the app)** (13 Dec): `site/planner/src/annotate.tsx`. Tap or circle an element in a preview: it is outlined from the scene's hit map; notes are numbered and sent as pins (element id, layer, time, spot, circle) plus a prompt like `1. Headline (L1) in s02 at 1.20s: "glow pink"`. Hit maps come from `workflows/video/edit_room/hitmaps.py` (engine `--serve`, per-layer alpha). Brands s02 took about 12 min (19 elements). It needs `npm install` in `workflows/video` (fontsource) and `<lib>/assets` (rebuild with `extract.aep_harvest` if missing).
- **Edit Lab test job** (13 Dec): `rs-test-brands` in the queue (`demo: true`: notes are recorded only, no runner, no full-res, "Remove test job" button). Its preview and hit map are in Blob (`rescene/rs-test-brands/r1/`). The Blob network secret was saved 13 Dec and uploads work.
- **Audio tab (Phase 3, 13 Dec):** `/api/audio` + `site/planner/src/audio.tsx`. Per run: copy the script, upload the user's own take (committed as `takeN.mp3`, under 3 MB), pick music/SFX, star sounds. Saved to `gen/runs/<run>/audio.json`; /gen step D/E reads it. VO stays the user's own: the ElevenLabs free plan can't use library voices via the API.
- **Ideas tab (13 Dec):** suggested ideas (`suggested (proposed Mon 21 Dec)` in the bank) show Accept / Save / Reject, labelled by funnel level. Fixed: every Planner save crashed on an undeclared `say` since the M3E switch.
- **Idea pool of 50 (13 Dec):** bank I-036..I-085, all `new`: 21 TOFU / 18 MOFU / 11 BOFU, 10 carousels (8 MOFU, 2 BOFU). Evidence reuses the 7 Dec vidIQ outliers: Apify refused with "Too many outstanding invoices" (user must clear billing) and vidIQ has 1 credit until 2 Jan. Refresh evidence once either works.
- **Deploy trap:** Vercel's Ignored Build Step is `git diff --quiet HEAD^ HEAD -- .` (root `site`). A merge commit on main whose first parent already has the site change gets CANCELED. Then deploy with the CLI: `git archive HEAD site` into a folder with `.vercel/project.json`, then `npx vercel deploy --prod --yes --token dummytoken`.
- **Post tab** (Metricool since 18 Dec): lists `workflows/video/posts.json`, runs with a caption.md not yet posted, the next free Mon/Wed/Thu slots and "N of 20 this month". Schedule = pick the mp4 on the phone (client upload to Blob `posts/`, up to 500 MB), pick a slot, slide to confirm. That queues a request in `jobs/post_requests.json` and wakes the runner, which schedules it through the Metricool connector (Metricool's free plan has no API, so the app can't post itself). Move/delete the same way; PostZen-era posts are read-only. Each ask appends to the run's `posted.md` with "via Planner". API `site/app/api/post/route.ts`, helpers `site/lib/posts.ts` + `site/lib/post.ts` (`node --test site/lib/*.test.ts`), runner wake-up `site/lib/fire.ts`. Plan: `docs/superpowers/plans/2026-12-13-studio-hub.md` (phases 2-5 still to plan).
- Posted / scheduled come from `posts.json` (synced from Metricool by any session that posts, and by the runner; matched to calendar slots by date, the post's time wins). Unsynced = the Planner says so and falls back to the calendar file. `POSTZEN_API_KEY` on Vercel is no longer read.
- **Job runner wake-up (18 Dec):** the "Rescene queue runner" routine has no schedule; `/api/jobs` and `/api/post` fire its API trigger when a job lands (env `RUNNER_FIRE_TOKEN`, optional `RUNNER_ROUTINE_ID`, on Vercel). Without the token the app still queues and says it isn't woken; run `RUNNER.md` by hand then. Post requests: `python3 -m jobs.q posts|post-done|post-fail`.
- Only the user picks ideas (12 Dec): skills and automations set `suggested (proposed <slot>)` at most.
- `planner_status.json`: template previews, Drive set status (`next` = rescene first), `early` (groups released from cooldown), `scores` (idea fit, written by /gen). Empty scores = Planner shows "Soonest free".

## Next week's reels (Fri 18 Dec; the user picked all three in chat)
| Slot (ET) | Run | Idea | Group (proposed) | Length | State |
|---|---|---|---|---|---|
| Mon 21 Dec 2:00 pm | `save_vs_like` | I-087 MOFU | noupfront s01-s09 | 28.6 s | **SCHEDULED** Metricool 479131103, Mon 21 Dec 2:06 pm ET, auto-publish (user 'Schedule it'). Final Blob posts/save_vs_like_1080p-SbKVlh0DIoRQUgTusDjBImwyHMh5Ky.mp4, qc --final PASS; s08 20.36-25.16 s = 540p scaled up (Kaggle CPU slices render-svl-s08-cpu0-4 late). Credits spent: 0 |
| Wed 23 Dec 12:30 pm | `barber_chair` | I-089 TOFU (was I-086 until 19 Dec) | brands s01-s13 | 29.9 s | I-089 **script v3** (20 Dec; user: v2 story was confusing -> one message: people follow the person, not the tips -> personal brand -> build yours). User VO take2.mp3 aligned + mixed (-14.7 LUFS); preflight v3 PASS; **v3 final 1080p done 20 Dec**: out/barber_chair_1080p.mp4 (not in git; gen.qc --final PASS; Kaggle job render-barber-chair-final-v3 queued, ignore). v2 final kept as out/barber_chair_1080p_v2.mp4 (not posted). Caption v3 in caption.md. Metricool connector now in this session: **SCHEDULED** Wed 23 Dec 12:30 pm ET, Metricool 476906459 (auto-publish, first comment set; posted.md). Re-render: build.py final + render_local.py (comma labels) |
| Thu 24 Dec 12:30 pm (optional) | `one_comment` | I-088 MOFU | biz s01-s11 | 27.2 s | **SCHEDULED** (20 Dec): Metricool 476654309, auto-publish, first comment set; final in Blob (`posted.md`); usage recorded. Music = reused original bed (no credits for a new track) |
- Each run has `plan_context.md` (5 hooks, fixes applied), `script.txt` (v4 tags), `script_scenes.json` (one line per scene, timed from `library/catalog.json`), `caption.md` (DRAFT, not vidIQ), `brief.json`.
- **Blocked in the 18 Dec session:** network did not allow www.kaggle.com (template restore), api.elevenlabs.io, blob.vercel-storage.com, so no `gen.groups/score/slots`, selects, renders or uploads. vidIQ had 1 credit (renews Sat 2 Jan), so no vidIQ captions or analytics. Metricool not connected: nothing scheduled.
- Next session: restore tpl, score the three groups (`gen.score`), re-time `script_scenes.json` with `gen.slots` if the scene starts differ, send selects, then VO (user records) and build.
- Job 1 fixes (account review): `content/calendar/cycle-01_2026-12-07.md` "Account review Fri 18 Dec"; rules in `.claude/skills/content-plan/reference/monthly.md` (reel shape) and `research.md` (Account data, E1/E2/E6).
- **Build sessions (LaunchBACK env, started 18 Dec):** save_vs_like session_011miDLwHBH6RDQ29wxZKHvB, barber_chair session_011miDLxuA1tgU5VgRxtNxiu, one_comment session_011miDLuCipzhvY6o68YLpCP. Each logs its steps to `gen/runs/<run>/log.md`. Resume checks run every 2 h and each turns itself off when its final is delivered.
- **Profile audit (18 Dec):** pins and bio/name/link fixes P1-P5 are in strategy spec §10. The user does these by hand in the app.
- **Friday content brief routine:** its 18 Dec run (W52 brief + bank I-086..I-100, commit 656ded1) could not push, because abnoryx/launchback isn't in the routine's sources. Its Mon 21 / Wed 23 / Thu 24 picks (I-010..I-012) are stale: the user picked I-086..I-088 in chat. Its idea IDs collide with those. Add the repo to the routine's sources before the 25 Dec run.

## Rescene from video only: scream (PARKED by the user, 25 Dec)
- EarnEdits reel "The Scream", no .aep: 12 scenes rebuilt in `gen/runs/scream` (`build.py`, `plates.mjs`, `assets.py`, `track.json`, `motion_plan.md`), measurements in `extract/runs/scream`. Assets are private in `/home/user/tpl/lib/scream` (not in git).
- State: preflight pass 5 automatic PASS with 4 allowed differences; 480p round 1 in `/home/user/tpl/lib/scream/round_1` (silent). **All 12 scenes are under the SSIM bar** (mean 0.552, `extract/runs/scream/parity_r1.md`). Aligning our frames to the reel changes a scene by only -0.02 to +0.07, so the gap is assets and texture, not position or timing. Edit Lab: `edit_room/lab.py get scream` (room built by `gen/runs/scream/make_room.py`). Transition previews are drafts, exported again each run with a wrong `invert`: delete it.
- User verdict (25 Dec): "actually really good", but lacking textures and movements, so less polished; stick to .aep for now, maybe retry with a later model. Nothing pending. Not in the library. To resume: better pictures (painter at the easel, full-length Munch, brush hand, WW photos), wall textures and small secondary movement, then re-render those scenes.
- Engine: opt-in `mb_fit` on a comp scales motion-blur samples to the movement; sets without it are unchanged.

## Original brand explainer (Wed 23 Dec, user ask)
- `gen/runs/what_is_launchback`: 10 s, all-original three.js (no EarnEdits scenes), music + SFX, no voice. **Final 1080p sent to the user in chat 23 Dec, waiting for their verdict**; not posted, not scheduled. The mp4 is not in git (re-render from the run folder). Rebuild steps in its `log.md`, caption is a draft.

## Modified template scene: send_it_loop (Thu 24 Dec)
- `gen/runs/send_it_loop`: s17 where a gust rips the cards off the wall as simulated paper, past the camera; a sheet covering the lens hides the loop cut. 4.07 s, muted. **Approved at 480p 24 Dec ("Yea looks good"); method added to `/motion` as `reference/simulate.md`.** Not for posting (EarnEdits' name and cards).

## Modified template scene: parcel_loop (Thu 24 Dec, skill test)
- `gen/runs/parcel_loop`: link_loop plus one original movement: the ink of "Link" becomes a thread, ties a card as a parcel and launches it past the camera; its kick starts the loop spin. 4.33 s, muted. **Verdict 24 Dec: "kinda meh and still kinda aiiey".** Replaced by send_it_loop. Not for posting.

## Modified template scene: link_loop (Thu 24 Dec)
- `gen/runs/link_loop`: Brands Are Beliefs s17, everything kept, one twist: the page spins like a revolving door back into the first frame, so it loops. 3.8 s, muted. **480p sent 24 Dec, waiting for the verdict**; see its `log.md`. Not for posting (still EarnEdits' own name and cards).

## Modified template scene: save_this_video (Thu 24 Dec) = the one the user meant
- `gen/runs/save_this_video`: No Upfront Payment s09, everything kept, one change: the phone twists into landscape and "to always Remember" lands on its screen. 2.24 s, 25 fps, 480p with the reel's finishing pass and audio. Waiting for the verdict.
- `saved_to_start` below was REJECTED (too many changes). The Launch as a signature move has no verdict of its own yet; don't add it anywhere.

## Modified template scene: saved_to_start (Thu 24 Dec)
- `gen/runs/saved_to_start`: copy of No Upfront Payment scene 9, "They save your videos. Give them somewhere to start." 5.8 s. First use of **the Launch** (proposed signature move: a save turns red, dips, shoots off at the logo's angle, drags the phone into landscape, opens the course). Blurred 480p with sound goes to the user; **waiting for the verdict**. If they like the Launch, add it to the `motion` skill (specs in the run's `log.md`). Not for posting unless they say so.
- Found on the way: baked keys in `nowhere_to_land/build.py` have speed 0 too (tiny pause on every frame). Fixed only in saved_to_start; the approved nowhere_to_land is unchanged.

## Modified template scene: nowhere_to_land (Wed 23 Dec, user ask "do allat")
- `gen/runs/nowhere_to_land`: Brands Are Beliefs scene 2 rebuilt as a loop ("Your followers are out there. They've got nowhere to land."): question-bubble Earth, flag unfolds into a course page, zoom into the visor back to frame 0. The saved template is untouched (`build.py` writes a copy). **Stills sent 23 Dec**; Round 1 (23 Dec): user said it is very stiff, wants it lively, and rounds at 480p. Round 2: user said "the movement looks very ai". Round 3 (`/motion` skill): "no smoothness, weird stops". **Round 4** adds micro movement after every move; user: "This looks good" (23 Dec). **Full-res DONE and sent 23 Dec** (`/home/user/tpl/lib/nowhere_to_land/final/nowhere_to_land_final_1080p.mp4`, local CPU ~80 min, no second Kaggle render). In the library as `nowhere_to_land/s01` (approved; scene, footage and sound in `lib/nowhere_to_land/`). Kaggle backup v25 done 23 Dec (3.1 GB, private). **It is a test: the user is not posting it (24 Dec).** The fit rules learned here are in `.claude/skills/motion/reference/refit.md`. Not posted, not scheduled. Details in its `log.md`.
- **Restore fixed 23 Dec:** the backup is over 2 GB, so Kaggle no longer zips the whole dataset (404 "No gcs url found"). `tpl_backup restore` now downloads `tpl.tgz` itself (~2 min). `gen.embed` needs `pip install "tokenizers<1" onnxruntime` in a new container (1.0 removed `encode`).

## Instagram @launch.back (posted through PostZen before 18 Dec; all published; media copies in Blob `posted/`)
| When (ET) | Reel / run | Post id | State |
|---|---|---|---|
| Thu 4 Dec 12:30 pm | monkey_jar | m17968wvzh70y0bapwxg6zrz8x8karrc | published a week early; **the user deletes it** |
| Mon 7 Dec 6:00 pm | michelin_gen | m17403r668tv3r4jxkekq1r63s8k606x | scheduled (user: fine) |
| Wed 9 Dec 12:30 pm | forty_hours_sells | m178be6ha1rk7ptc7dw0xhzqjx8k7cc8 | scheduled. **Caption v2** (`gen/runs/forty_hours_sells/caption.md`) is waiting for the user's yes before the PATCH |
| Fri 11 Dec 12:30 pm | monkey_jar | m170rct3rfhgp5qx7r9m7cv2e98khp6r | scheduled |
| Mon 14 Dec 2:00 pm | wrong_views (final 1080p) | m174hbgc0m7yzrh2tdtnv2mnf98kkftg | scheduled (user: "Yes go on", 6 Dec) |
| Wed 16 Dec 12:30 pm | free_value (final 1080p, CPU render) | m172rnzcngtcdqz9darhrq15518kpdt8 | scheduled (user: "Yes", 8 Dec) |
| Mon 28 Dec 2:00 pm | `trend_vs_demand` | I-069 MOFU, CTA Save (takes the slot of the I-013 carousel, which needs a new date) | joker s01-s07 | 26.73 s | **SCHEDULED** Metricool 483650346, auto-publish, first comment set (posted.md). Final 1080p, all scenes full-res, gen.qc --final PASS; Blob https://rwdmnb7vmqy4rnof.public.blob.vercel-storage.com/posts/trend_vs_demand_1080p-xQ1hWocqCG7qKuOWxIV207SZ9Iyt88.mp4. VO take 2 (Nathaniel C). Encoder note: the engine writes BT.601, so the final is converted to BT.709 and capped at 22 Mbps. |

## Runs
| Run | Group | State | Next |
|---|---|---|---|
| **free_value** | stop | **Scheduled Wed 16 Dec 12:30 pm ET** (post m172rnzcngtcdqz9darhrq15518kpdt8, see `posted.md`). Final 1080p rendered on local CPU (`cpu_final/`, s12 trimmed to 41 frames; Kaggle job render-free-value sat queued 6 h+). gen.qc --final PASS. Usage recorded. Not in git: renders. | none (posted reel in PostZen) |
| course_outline | sells | **Dropped 7 Dec**: reused the sells scenes of forty_hours_sells. Superseded by free_value. Ignore Kaggle job render-course-outline. | none |
| wrong_views | psych | Script v2/v3, 3 takes, placements 1–4, mixes exist; quad_out restored 5 Dec | User picks a take, then align, place, render, qc, Edit Lab |
| forty_hours_sells | sells | Shipped (9 Dec) | Caption v2 yes/no |
| monkey_jar | hormozi | Shipped (11 Dec) | none |
| michelin_gen | gen | Shipped (7 Dec) | none |

**`joker`** (Why Joker Is Better Than Batman, 8 scenes, 430 f @15 fps): **DONE 22 Dec.** User approved round 1 ("Looks good"). Full-res master `/home/user/tpl/lib/joker/batch/final/joker_1080p.mp4` (local CPU, ~1 h; not in git or the Kaggle backup). In the library, all 8 scenes approved; Planner preview in Blob. The Kaggle job `render-joker-final` was still queued: ignore it.
Open with the user: (1) keep or remove the project's brightness flicker (about 2 % every frame, all scenes; the reel is steady), see `extract/BATCH_LEARNINGS.md`; (2) optional clean Joker reel (theirs has captions over the bottom 23 %). Stand-in fonts: Montserrat Black (Newscrash), Holtwood One (Goudy Stout). The user colours the Drive folder red (no edit right from here).

**Groups resting** (7 days, `python3 -m gen.usage`): sells until 7 Dec, hormozi until 8 Dec. The user will add more EarnEdits sets.

## Accounts and limits (5 Dec)
- **ElevenLabs:** free plan, ~1,660 chars left, resets Tue 8 Dec. No API library voices, so the user records takes.
- **vidIQ:** ~125 credits.
- **Higgsfield:** ~3.7 credits left (11 Dec). MAGI-2 = cheapest image-to-video (2.5 cr/s); Seedance 2.5 7 cr/s.
- **Kaggle:** T4 queue can run 30 min to 2 h. Use local CPU for small re-renders.

## Engine cache gotcha (7 Dec)
`/tmp/engine-cache` caches stills by basename (`still_<name>.png`) and video footage by id (`v<id>_<ms>`, `all_v<id>`). After swapping an image, delete those for the swapped ids or the old image renders.

## Open items
- Every set in `/home/user/tpl/lib` (gen, hormozi, sells) has a reel posting 7-10 Dec.
- Stop set is now in `/home/user/tpl/lib/stop` (17 shots; rebuild: `python3 -m extract.rescene_batch <zip> <reel> stop --local --until 7`, bought, not in git). Used by free_value.
- noupfront ("No Upfront Payment = No Project", Drive folder red): `/home/user/tpl/lib/noupfront` (10 scenes, 25 fps, not in git). Round 1 540p done; user asked 2026-12-11 to make it look exactly like the posted reel -> engine fixes (see extract/LEARNINGS 12-11), r2 re-render done: `batch/r2/noupfront_540p_r2.mp4` (chunks in `batch/r2/parts`, 25 frames each, resumable; chunks 575-725 re-rendered after the CC Spotlight cone x3 fix, old copies in `parts/old_spot`). r3 (gamma-correct Deep Glow, user asked for the reel's glow/smoke) DONE 2026-12-12 and sent: `batch/r3/noupfront_540p_r3.mp4` (783 frames; parts in `batch/r3/parts`; s08/s09 chunks 475/500/650/675 must render ALONE, pairs lose the WebGL context). Remaining gaps vs reel: "scams" glitch colours (Digital Glitch comp effects), ring glow a bit weak. FINAL sent 2026-12-12: `batch/final/noupfront_540p_final.mp4` = r3 + ffmpeg post pass (user re-opened texturing for this reel: grunge texture x0.45, procedural smoke screen 7%->25% from 29.2 s, vignette PI/4.4, luma grain 13, reel audio); textures + `tex.py` in `batch/final/`. 1080p FINAL sent 2026-12-12 (user asked for full res): r4 = `--preview 1080` chunks in `batch/r4/parts` (heavy 475-700 run alone, ~60-90 s/frame), same post pass with textures scaled -> `batch/final/noupfront_1080_final.mp4` (1080x1920, 781 frames, 310 MB). Not fixable from the .aep: tree, smiling masks, credits/barcode/smoke, green s10 bg, Benzin-ExtraBold (paid font). Not built yet: Puppet, Digital Glitch comp effects, Smart Bounce / Mister Horse expressions. In the library 2026-12-13 (user approved): all 10 scenes `approved`, scores vs reel from the 1080p final in `batch/pub/batch.md` (SSIM 0.49-0.73; s08/s06 lowest), previews cut from the final, embed + Kaggle backup done (restored first, newer local files merged back). `lib/stopb` (manifest only, from Kaggle) looks like a test copy; not deleted. Model scale in `lib/noupfront/modelopts.json`.
- brands ("Brands Are Beliefs", Drive folder red): DONE 2026-12-12. User approved round 1; full-res final `/home/user/tpl/lib/brands/batch/final/brands_1080p.mp4` (540p in `batch/r1`). In the library: all 17 scenes approved (s01 low SSIM = generated water plate, s02 = star grain). Previews + embed + backup done. s01 water = Higgsfield plate (`assets/s01_plate_magi.mp4`, patch `notes/s01_plate_patch.py`). Missing paid fonts: Tusker Grotesk, ROUND8-FOUR, JMH Typewriter, AdobeHandwriting. S_DistortChroma not implemented.
- biz ("Your Business Doesn't Need You", Drive folder red): DONE 2026-12-13. Full-res final `/home/user/tpl/lib/biz/batch/final/biz_1080p.mp4` (CPU; the Kaggle backup job render-biz-final was still queued, ignore it). Mean SSIM 0.896; all 12 scenes in the library as approved (s06 0.73 = grain only). s07 dynamic island layer removed (user). s12 grade = real MB Looks LUT + baked Colorista/Shoulder + `vig` in `assets/luts.json[1675|1]` (fitted copy `luts.fitted.json`). Open: outro icon glow weaker than the reel (Deep Glow output bug, all sets: extract/LEARNINGS 12-13). Missing: nothing.
- `zz_site_test`: a throw-away template (the library site that could delete it was removed 14 Dec; delete it in git if wanted).
- Logo PNGs (`library/assets/logo/*.png`) are missing, so there's no logo sting. Ask the user to re-send them.
- Leftovers from the audit (`reports/SKILL_AUDIT_2026-12-05.md`): slots keyed by string (B21), and the alignment-loss threshold.

## wrong_views FX tests (2026-12-05)
- Reel is at round 5 (`renders/wrong_views_r5_540p.mp4`); nothing posted or scheduled.
- `gen/runs/wrong_views/fx.py` + `build.py fx=<name> [first5]`: radial, mblur, matchcut, swipe, texture, heat, dolly (video 6), `fx=all`. Project JSONs in `fx/`, renders via `fx/render_all.sh` (CPU, 4 chunks, resumable; stitch manually with ffmpeg concat if `out/` is empty).
- Engine additions: blend ids 9001-9004, Radial Blur quality (0004), `ADBE Motion Blur` directional blur.
- Approximations: heat = Turbulent Displace (no displacement-map pass); texture strength via opacity/blend; dolly = real camera + whole-scene focus-pull blur (no per-depth DOF).
- Renders in `fx/out/` (540p, scenes 1-5 each; `all_audio.mp4` = full video with VO+SFX).

## Texturing + Edit Lab preview (2026-12-06) - TEXTURING DROPPED by the user 2026-12-06 ("Forget texturing"); do not continue. New standing rules: `library/transitions_motion.md` (box cuts + heavy motion blur on all transitions, depth effect).
- Method/rules: `library/texturing.md`. wrong_views plan: `gen/runs/wrong_views/tex_plan.json`; before/after sheets sent, **awaiting the user's approval before any render**.
- Lab (https://claude.ai/artifact/2fVvU6L9ufHJUHT9nbxpDL, v4): Textures tab (library, upload, add/swap/remove, 14 controls per use) + live animated preview over the playing video (tap a scene in the rail; "Textures on/off" chip). Plates: `python3 gen/lab_plates.py gen/runs/wrong_views` (~15 min, gitignored mp4s; restore by re-running), upload mp4s as artifact assets, put urls in `edit_room/plates/urls.json`, rebuild with `edit_room/build_page.py`, republish. Displacement/motion blur render-only.
- Still unbuilt in the lab: keyframe/expression editor, effect stack, per-channel Curves graph, presets; reel (full) has no overlay.
