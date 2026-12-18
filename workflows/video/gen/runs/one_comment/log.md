# one_comment run log

One line per finished step: step | result | next | paths/jobs outside git.

- 2026-12-18 setup | tpl restore OK, npm ci, apt ghostscript+imagemagick, pip py_aep; biz assets re-harvested into /home/user/tpl/lib/biz/assets (zip -> extract.aep_harvest) | gen.groups | /home/user/tpl (restore: `python3 -m kgl.tpl_backup restore`, then re-harvest biz assets)
- 2026-12-18 groups/score | biz not resting; plan.json texts = approved script_scenes lines, s01-s11; gen.score OK | gen.slots | -
- 2026-12-18 slots | slots.json + scene_starts.json; starts match script_scenes within 0.01 s, no re-time | voice | -
- 2026-12-18 voice | ElevenLabs free plan blocks Jack John (4983 chars left, 0 spent); user will record all VOs at the very end (parent session msg) -> carry on without VO, silent/guide track for timing only, never a synthetic voice in the final | selects | -
- 2026-12-18 selects | selects.mp4 sent for info (autopilot, no sign-off wait) | asset swaps + build.py | selects.mp4 (gitignored)
