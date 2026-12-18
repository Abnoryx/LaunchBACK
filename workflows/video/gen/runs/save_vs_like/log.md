# save_vs_like run log (one line per finished step; newest last)

| When (UTC) | Step | Result | Next / where things live |
|---|---|---|---|
| 18 Dec 13:45 | Setup | tpl restore OK (Kaggle v23), npm ci, ghostscript, imagemagick, py_aep OK | - |
| 18 Dec 13:50 | Restore fix | Kaggle v23 (and v21-v22) LACK lib/noupfront + lib/stop (a 13 Dec backup overwrote them). Merged the missing files from dataset **v20** into /home/user/tpl (no overwrite of newer files). | New container: restore, then pull v20 extras (see HANDOFF "Setup") |
| 18 Dec 13:55 | Group | noupfront not resting; gen.groups ranks noupfront 1st (dist 1.02; biz 1.19, brands 1.21; others resting); gen.score OK | - |
| 18 Dec 13:56 | Slots | gen.slots noupfront 1-9: scene starts == script_scenes.json (no re-time) | slots_brief.md, slots.json, scene_starts.json |
| 18 Dec 13:58 | Voice | gen.voice: ElevenLabs free plan, Jack John blocked (0 chars spent). User records at the end (parent session, 18 Dec) | take -> Planner Audio tab -> gen.voice align |
| 18 Dec 14:00 | Selects | plan.json = approved s01-s09 lines; selects.mp4 sent for info (28.6 s) | not in git (renders) |
| 18 Dec 14:10 | Assets | noupfront assets re-harvested from the zip (30 linked, 0 missing; Benzin-ExtraBold -> Inter stand-in) | /home/user/tpl/lib/noupfront/assets |
| 18 Dec 16:40 | Build | make_assets.py -> library/assets/sv_*.png (code-drawn launch.back stand-ins for the template's third-party screenshots: profiles, scam chats, salary contract, follower poster, YouTube logo; no numbers, no readable comments). build.py (slots.json mapping, accent red) -> work/proj_01..09 + manifest (not in git) | proxy render running detached: `python3 gen/runs/michelin_gen/render_local.py gen/runs/save_vs_like/work/manifest.json gen/runs/save_vs_like/proxy 3 [labels]` (resume: pass only the labels missing in proxy/) |
| 18 Dec 16:25 | Preflight p1 (render) | 3 heavy scenes in parallel ran out of memory (WebGL context lost) -> render_chunks.py: 2 s chunks, 1-2 at a time, resumable. p1 eye check s01-s03: camera pan cropped 'Yo' of the hook -> NUDGE in build.py (hook centred on the original words) | resume: `setsid nohup python3 gen/runs/save_vs_like/render_chunks.py gen/runs/save_vs_like/proxy 1 01,02,03,05,06,07,08,09 > gen/runs/save_vs_like/proxy/chunks.log 2>&1 &` (from workflows/video; skips chunks on disk) |
| 18 Dec 16:55 | Preflight p1 (render) | Kaggle GPU took s06-s09 (proxy 270, kernel render-save-vs-like); CPU keeps s04-s05 chunks | fetch: `python3 -m kgl.fetch render-save-vs-like gen/runs/save_vs_like/proxy_k` (from workflows/video), then copy NN.mp4 into proxy/ |
