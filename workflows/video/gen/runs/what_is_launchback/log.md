# what_is_launchback: 10 s original brand explainer (user ask, 23 Dec 2026)
- No EarnEdits scenes: all original three.js (`scene.js`, `page.html`), rendered on local CPU by `render.mjs`. 100 BPM, one beat = 18 frames.
- Beats: hook 0-1.6 s | no where 1.9-3.4 | dive through the "o" 3.4-3.9 | 12 bubbles become a course page 4.0-5.3 | course / community / product 5.4, 6.0, 6.6 | arrow launch 7.3 | logo + DM BUILD 7.8-9.6 | bubble into the lens = frame 0.
- Sound: `mix.py`, EarnEdits SFX pack + our own bed (barber_chair) at 100 BPM, drop on the launch. No voice.
- Build again: `node render.mjs --out x.mp4 --w 1080 --n 64 [--from A --to B]`, `python3 mix.py mix.wav`, `python3 -m gen.master mix.wav master.wav`, mux.
- Passes: 1 (style frames: pink reds, right edge, tile seams) | 2 (every frame: focus jump f98, holds too short, bubbles over text) | 3 (Opus reviewer: headlines under IG top UI, "So we" touching "build it", DM/BUILD cramped, hook bubbles, seams), all fixed.
- Final (23 Dec): 1080x1920, 30 fps, 300 frames, bt709, AAC 48k, -14.2 LUFS, true peak -2.3 dBFS. Preflight PASS (no `--ref`; the 1 "cut" at f109 is the dive through the "o"). All 300 full-res frames viewed on contact sheets, no fix needed. Sound checked by measurement only.
