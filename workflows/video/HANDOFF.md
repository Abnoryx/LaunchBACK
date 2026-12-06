# Handoff: current state only (updated Sat 5 Dec 2026)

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

## Runs
| Run | Group | State | Next |
|---|---|---|---|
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

## Open items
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

## Texturing + Edit Lab preview (2026-12-06)
- Method/rules: `library/texturing.md`. wrong_views plan: `gen/runs/wrong_views/tex_plan.json`; before/after sheets sent, **awaiting the user's approval before any render**.
- Lab (https://claude.ai/artifact/2fVvU6L9ufHJUHT9nbxpDL, v4): Textures tab (library, upload, add/swap/remove, 14 controls per use) + live animated preview over the playing video (tap a scene in the rail; "Textures on/off" chip). Plates: `python3 gen/lab_plates.py gen/runs/wrong_views` (~15 min, gitignored mp4s; restore by re-running), upload mp4s as artifact assets, put urls in `edit_room/plates/urls.json`, rebuild with `edit_room/build_page.py`, republish. Displacement/motion blur render-only.
- Still unbuilt in the lab: keyframe/expression editor, effect stack, per-channel Curves graph, presets; reel (full) has no overlay.

## Mobile motion editor (2026-12-06)
- Edit mode phase 1 is built (`edit_room/editor/`, `edit_room/build_editor.py`, README "Edit mode"); tests: `node --test 'edit_room/tests/editor/*.test.mjs'`, `node edit_room/tests/editor_page.cjs <tmp>/index.html`. Next: publish the wrong_views lab with Edit mode (comp WV), user checks fps/feel on the phone, end-to-end SSIM check; then phase 2 (Timeline). Plan: `docs/superpowers/plans/2026-12-06-mobile-motion-editor.md`.
