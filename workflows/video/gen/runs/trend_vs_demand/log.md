# trend_vs_demand run log (checkpoint per step; newest last)

| When (UTC) | Step | Result | Next |
|---|---|---|---|
| 23 Dec | Script | approved by the user ("Go ahead"); script.txt. User records the VO | art + build |
| 23 Dec | Art | 19 public-domain posters/tarot/portraits in assets_real/ (CREDITS.md; the jpgs are not in git, re-download from the table), cut and fitted by make_assets.py -> work/art | stills |
| 23 Dec 06:56 | Stills s01-s07 vs original | fixed: hook on s01 (engine stacks by layer `i`, so an added layer needs a fractional i), hook in black ink, s04 line lifted above the globe, s05 label two lines, s06 words swapped to ASKED? / THAT'S DEMAND (follows the VO), clown matte (chest, shoes), Kellar hat, s07 tiles black. gen.textfit now knows the joker fonts | preflight pass 1 |
| 23 Dec 06:58 | Preflight pass 1 render | Kaggle render-trend-vs-demand (all 7 -> proxy_k/) and CPU (all but s03 -> proxy/). Resume from workflows/video: `python3 gen/runs/trend_vs_demand/build.py proxy`, then `python3 -m kgl.fetch render-trend-vs-demand gen/runs/trend_vs_demand/proxy_k` or `KGL_NAME=render-trend-vs-demand python3 -m kgl.render_multi gen/runs/trend_vs_demand/work/manifest.json gen/runs/trend_vs_demand/proxy_k` | stitch 270:480, gen.preflight --ref joker_1080p cut to 26.73 s |
| 23 Dec 08:12 | Preflight 1a | six scenes read, hat fixed (preflight/log.md). s03 is ~70 s/frame here: rendering locally in parts (work/s03/02,03) and on Kaggle CPU `render-tvd-s03-cpu` -> proxy_c/ (`python3 -m kgl.fetch render-tvd-s03-cpu gen/runs/trend_vs_demand/proxy_c`); GPU job render-trend-vs-demand still queued | put s03 in proxy/, stitch, pass 1 for s03, pass 2 |
