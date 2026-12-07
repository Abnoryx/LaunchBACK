# Handoff: current state only (updated Mon 7 Dec 2026)

Read `REQUIREMENTS.md` (rules) and the skill you're using. History lives in git log and `gen/LEARNINGS.md`, not here.

## Setup in a new container
1. **Private templates:** `cd workflows/video && python3 -m kgl.tpl_backup restore`. This brings back the fonts, reels, zips, lib notes and previews into `/home/user/tpl`, from the private Kaggle dataset (`KAGGLE_USER` comes from the environment).
   - Without it, renders silently fall back to other fonts and `gen.check` fails.
   - Never run `backup` before `restore`; the script refuses.
2. **Engine:** `npm ci` in `workflows/video`. For local renders, also `apt-get install -y ghostscript imagemagick`.
3. **Batch dump:** `pip install py_aep`.
4. **Per chat, not in git:** the EarnEdits SFX pack (`earnedits-sfx-pack.zip`, ask the user), music beds, and any reel upload.

## Instagram @launch.back (PostZen, live check 5 Dec)
| When (ET) | Reel / run | Post id | State |
|---|---|---|---|
| Thu 4 Dec 12:30 pm | monkey_jar | m17968wvzh70y0bapwxg6zrz8x8karrc | published a week early; **the user deletes it** |
| Mon 7 Dec 6:00 pm | michelin_gen | m17403r668tv3r4jxkekq1r63s8k606x | scheduled (user: fine) |
| Wed 9 Dec 12:30 pm | forty_hours_sells | m178be6ha1rk7ptc7dw0xhzqjx8k7cc8 | scheduled. **Caption v2** (`gen/runs/forty_hours_sells/caption.md`) is waiting for the user's yes before the PATCH |
| Fri 11 Dec 12:30 pm | monkey_jar | m170rct3rfhgp5qx7r9m7cv2e98khp6r | scheduled |
| Mon 14 Dec 2:00 pm | wrong_views (final 1080p) | m174hbgc0m7yzrh2tdtnv2mnf98kkftg | scheduled (user: "Yes go on", 6 Dec) |

## Runs
| Run | Group | State | Next |
|---|---|---|---|
| **free_value** | stop | I-023 "Free value built your audience. It won't pay you." for **Wed 16 Dec 12:30 pm**. Built overnight Mon 7 Dec on the Stop set (17 scenes, 37.5 s). Script rewritten to Stop timing (`script_scenes.json`, one line per scene). r1 540p done with a **guide VO** (ElevenLabs premade Liam, `guide/vo_guide.mp3`), Higgsfield music bed (`audio/music_bed.mp3`), no SFX yet. gen.qc **PASS** (0 fail, 26 warn; allow-list `qc_allow.json`). Renders in `cpu/` + `free_value_r1_540p.mp4` (not in git). Edit Lab: https://claude.ai/artifact/VZMs4WSXGLBq2Szs51FnzY (v2, clips uploaded). | User: record `script.txt` to the guide timing, send EarnEdits SFX zip, optional real @launch.back IG screenshot for s06 (now a comments doc). Then: align, vo_plan, vo_place, sfx_mix, master, qc, full-res render, Edit Lab r2, approval, PostZen schedule, `gen.usage record stop free_value`. Known r1 notes: s10 cards magenta (green->red swap), s09 "at a" overlaps "one tip" (template), s01 DOF override is an engine gap. |
| course_outline | sells | **Dropped 7 Dec**: reused the sells scenes of forty_hours_sells. Superseded by free_value. Ignore Kaggle job render-course-outline. | none |
| wrong_views | psych | Script v2/v3, 3 takes, placements 1–4, mixes exist; quad_out restored 5 Dec | User picks a take, then align, place, render, qc, Edit Lab |
| forty_hours_sells | sells | Shipped (9 Dec) | Caption v2 yes/no |
| monkey_jar | hormozi | Shipped (11 Dec) | none |
| michelin_gen | gen | Shipped (7 Dec) | none |

**Groups resting** (7 days, `python3 -m gen.usage`): sells until 7 Dec, hormozi until 8 Dec. The user will add more EarnEdits sets.

## Accounts and limits (5 Dec)
- **ElevenLabs:** free plan, ~1,660 chars left, resets Tue 8 Dec. No API library voices, so the user records takes.
- **vidIQ:** ~125 credits.
- **Higgsfield:** low credits. Use copy-paste prompts.
- **Kaggle:** T4 queue can run 30 min to 2 h. Use local CPU for small re-renders.

## Engine cache gotcha (7 Dec)
`/tmp/engine-cache` caches stills by basename (`still_<name>.png`) and video footage by id (`v<id>_<ms>`, `all_v<id>`). After swapping an image, delete those for the swapped ids or the old image renders.

## Open items
- Every set in `/home/user/tpl/lib` (gen, hormozi, sells) has a reel posting 7-10 Dec.
- Stop set is now in `/home/user/tpl/lib/stop` (17 shots; rebuild: `python3 -m extract.rescene_batch <zip> <reel> stop --local --until 7`, bought, not in git). Used by free_value.
- `zz_site_test`: a throw-away template, to delete through the library site (`/site`, Vercel) as its first test.
- Delete test copies `sellsb` and `psychnew` from `/home/user/tpl/lib` if present (/gen picks up every folder there).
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
