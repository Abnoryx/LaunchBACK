# one_comment run log

One line per finished step: step | result | next | paths/jobs outside git.

- 2026-12-18 setup | tpl restore OK, npm ci, apt ghostscript+imagemagick, pip py_aep; biz assets re-harvested into /home/user/tpl/lib/biz/assets (zip -> extract.aep_harvest) | gen.groups | /home/user/tpl (restore: `python3 -m kgl.tpl_backup restore`, then re-harvest biz assets)
- 2026-12-18 groups/score | biz not resting; plan.json texts = approved script_scenes lines, s01-s11; gen.score OK | gen.slots | -
- 2026-12-18 slots | slots.json + scene_starts.json; starts match script_scenes within 0.01 s, no re-time | voice | -
- 2026-12-18 voice | ElevenLabs free plan blocks Jack John (4983 chars left, 0 spent); user will record all VOs at the very end (parent session msg) -> carry on without VO, silent/guide track for timing only, never a synthetic voice in the final | selects | -
- 2026-12-18 selects | selects.mp4 sent for info (autopilot, no sign-off wait) | asset swaps + build.py | selects.mp4 (gitignored)
- 2026-12-18 assets+build | assets.py -> work/red stand-ins (Twemoji CC-BY in library/assets/tw_*.png; code-drawn EXAMPLE poster, comment card, wallpaper; keyboard clip typed words painted out); build.py -> work/proj_01..11 + manifest.json, 11 scenes 27.2 s, no blank text | preflight pass 1 | work/ (gitignored): rerun `python3 gen/runs/one_comment/assets.py && python3 gen/runs/one_comment/build.py preview` from workflows/video
- 2026-12-18 preflight pass 1 render | Kaggle job KGL_NAME=render-one-comment, manifest work/manifest_proxy.json (270 px), out work/proxy1/, log work/proxy1.log; ref work/qc_ref.mp4 = biz reel 0-27.17 s | stitch + gen.preflight | resume: if work/proxy1/*.mp4 missing, rerun `KGL_NAME=render-one-comment python3 -m kgl.render_multi gen/runs/one_comment/work/manifest_proxy.json gen/runs/one_comment/work/proxy1`
- 2026-12-18 preflight pass 1 | FAIL (key colour swapped, 2 text overflows, 1 intended black); fixes in build.py + qc_allow.json, see preflight/log.md | pass 2 render | Kaggle KGL_NAME=render-one-comment, manifest work/manifest_proxy2.json (scenes 01 02 04 05 06 07 09), out work/proxy2/ (03 08 10 11 copied from proxy1), log work/proxy2.log; resume: rerun the same render_multi command if work/proxy2/ lacks those 7
