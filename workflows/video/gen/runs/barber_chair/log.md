# barber_chair run log (checkpoint per step; newest last)

| When (UTC) | Step | Result | Next |
|---|---|---|---|
| 18 Dec | Setup | tpl restored (/home/user/tpl), npm ci, py_aep, rembg, ghostscript. brands assets re-harvested from zips/brands-are-beliefs.zip; s01 plate restored from Higgsfield history (gen f35046ad, free) | groups |
| 18 Dec | Groups/score | brands free (gen.usage); gen.score OK; gen.slots brands 1-13 = 29.93 s; starts match the draft within 0.02 s (script_scenes.json updated, words kept) | VO |
| 18 Dec | VO | ElevenLabs free plan: blocked, 0 chars spent. User records all 3 VOs at the very end (parent, 18 Dec). Never a synthetic voice in the final | build |
| 18 Dec | Assets | 4 Pexels clips (assets_real/CREDITS.md, not in git); frames + rembg cutouts in frames/ (not in git). vidIQ 1 credit spent (find_broll); Higgsfield 0 | build |
| 18 Dec 16:40 | Build | build.py proxy -> work/manifest.json (13 scenes, 29.93 s). Spot frames fixed: s01 pink box (accent on water) -> s01 keeps blue, hook white, leading 80; yellow boxes kept (bands 70-320); iPhone glb off; WAHL blur; earth gif -> round shop photo | preflight pass 1 |
| 18 Dec 16:45 | Preflight pass 1 render | Kaggle kernel render-barber-chair (detached; log work/kgl_proxy1.log). Resume: if proxy/*.mp4 missing, `python3 -m kgl.fetch` the kernel or re-run `KGL_NAME=render-barber-chair python3 -m kgl.render_multi gen/runs/barber_chair/work/manifest.json gen/runs/barber_chair/proxy` from workflows/video (rebuild first: `python3 gen/runs/barber_chair/build.py proxy`) | stitch 270:480 + gen.preflight --ref |
| 18 Dec 17:40 | Preflight pass 1 eye pass + fixes | see preflight/log.md (s01 template line + white VALUES; s02 planet effects; s12 barber montage on the original's cuts) | pass 2 render s01,s02,s12 |
| 18 Dec 17:45 | Preflight pass 2 render | Kaggle render-barber-chair, s01/s02/s12 only (work/manifest_p2.json -> proxy2/, log work/kgl_proxy2.log). Resume: re-run `KGL_NAME=render-barber-chair python3 -m kgl.render_multi gen/runs/barber_chair/work/manifest_p2.json gen/runs/barber_chair/proxy2` from workflows/video after `python3 gen/runs/barber_chair/build.py proxy` | copy into proxy/, stitch, gen.preflight --changed |
