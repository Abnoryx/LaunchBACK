# nowhere_to_land: modified copy of Brands Are Beliefs scene 2 (user, 23 Dec: "do allat" + helmet zoom that loops)
Line: "Your followers are out there. They've got nowhere to land." 7.5 s (round 1: 8.0 s), 30 fps, loops.
- The bought scene is only read; `build.py <untouched scene.json> <out.json>` writes the modified copy. Scene, footage and renders stay outside git.
- Own props: `props.js` (question-bubble Earth, bubbles, flag that unfolds into a course page), rendered with `props.mjs` to PNG, then .mov (png codec). `plates.py`: suit flag patch -> LaunchBack mark, visor matte. `contact.png` = soft ellipse 600x140.
- Status: round 1 "very stiff" (user). Round 2: 7.5 s at 480p, draft sent 23 Dec, blurred render running.
- `visor.mov` = comp "visor world" rendered once, frames 172-225 (nesting it live is 8x slower with motion blur).
- Land shapes: Natural Earth via world-atlas (public domain); topojson-client (ISC).
- Engine needs the private fonts folder only for other scenes: a scratch copy of the engine answers 404 for missing fonts.
- Never run more than 4 engine renders at once here: a 5th was killed for memory.
- Mux: the engine output is untagged BT.601; convert with `scale=in_color_matrix=bt601:out_color_matrix=bt709`, do not only tag it (the red turns orange).
- Round 2, why it was stiff (measured, `motion.py`): 14 % of frames moved under 2 px (original: 1 %), three dead holds, and every figure was a rigid cutout. Now 0 %, mean 27 px (was 20, original 23).
- Round 2 rebuild: `puppet.py` (arm, forearm, shins, boot, head of the floating astronaut), `props.js` (hopping globe bubbles, letters on springs, stronger cloth, dust), `build.py` (springs, low-gravity hops with squash, waving hand, hand-held camera drift + shakes that fade out before the loop point), `mix.py` re-timed at 96 BPM.
- Order: `plates.py`, `props.sh`, `build.py`, `render.sh visor`, `render.sh scene`, `mix.py`, `gen.master`. Draft without blur: set every comp's `motion_blur` to false (about 5 min instead of an hour).
