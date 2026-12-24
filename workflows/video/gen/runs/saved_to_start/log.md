# saved_to_start: modified copy of No Upfront Payment scene 9 (user, 23 Dec: random pick, "have the phone twist into landscape for the last piece of text")
Line: "They save your videos. Give them somewhere to start." 5.8 s, 30 fps. First use of **the Launch** (proposed signature move, waiting for the user's verdict).
- The bought scene is only read; `build.py <untouched shot_09.json> <out.json>` writes the copy (comps `SV` and `SV phone`). Scene, footage and renders stay outside git.
- Kept: phone model, letter-by-letter text animation, grade, fonts, bookmark idea. Ours: chef clip on the screen (runs/michelin_gen), four saves, the Launch, the twist, the course player, dark wall, red glow.
- **The Launch, as built:** dip 44 px over 7 frames against the direction while grey turns red; off at 48 degrees (our logo's arrow), 15 frames, last 4 % drifts; tapered red streak whose tail starts 5 frames later; camera chases over 23 frames; the phone is dragged from frame +3, turns 90 degrees in 17, leans 5 degrees past and comes back once; the red box opens where it landed. Sound: click, large whoosh, bass hit (`mix.py`).
- Order: `props.sh`, `build.py`, `gen.motion` on both comps, `draft.sh`, `render.sh`, `mix.py`, `gen.master`, mux with the BT.601 to BT.709 conversion.
- `chef/` = frames of `michelin_gen/assets_gen/out/broll_chef.mp4` from 2 s, 860x1864 (`ffmpeg -ss 2 ... scale=-1:1864,crop=860:1864:60:0`), not in git.
- Phone model needs `modelopts.json`; at scale 100 it is 397 x 827 px, the screen layer 383 x 811.
- This template has no automatic blur samples (`fx2` missing): `render.sh` sets them per frame range. 4 blurred renders at once ran out of memory on 24 Dec; use `JOBS=3`.
