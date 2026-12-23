# nowhere_to_land: modified copy of Brands Are Beliefs scene 2 (user, 23 Dec: "do allat" + helmet zoom that loops)
Line: "Your followers are out there. They've got nowhere to land." 7.5 s (round 1: 8.0 s), 30 fps, loops.
- The bought scene is only read; `build.py <untouched scene.json> <out.json>` writes the modified copy. Scene, footage and renders stay outside git.
- Own props: `props.js` (question-bubble Earth, bubbles, flag that unfolds into a course page), rendered with `props.mjs` to PNG, then .mov (png codec). `plates.py`: suit flag patch -> LaunchBack mark, visor matte. `contact.png` = soft ellipse 600x140.
- Status: round 2 "very ai" (user). Round 3 re-keyed with the `/motion` skill: draft sent 23 Dec, blurred 480p rendering.
- `visor.mov` = comp "visor world" rendered once, frames 172-225 (nesting it live is 8x slower with motion blur).
- Land shapes: Natural Earth via world-atlas (public domain); topojson-client (ISC).
- Engine needs the private fonts folder only for other scenes: a scratch copy of the engine answers 404 for missing fonts.
- Never run more than 4 engine renders at once here: a 5th was killed for memory.
- Mux: the engine output is untagged BT.601; convert with `scale=in_color_matrix=bt601:out_color_matrix=bt709`, do not only tag it (the red turns orange).
- Round 2, why it was stiff (measured by optical flow): 14 % of frames moved under 2 px (original: 1 %), three dead holds, and every figure was a rigid cutout. Now 0 %, mean 27 px (was 20, original 23).
- Round 2 rebuild: `puppet.py` (arm, forearm, shins, boot, head of the floating astronaut), `props.js` (hopping globe bubbles, letters on springs, stronger cloth, dust), `build.py` (springs, low-gravity hops with squash, waving hand, hand-held camera drift + shakes that fade out before the loop point), `mix.py` re-timed at 96 BPM.
- Order: `plates.py`, `props.sh`, `build.py`, `render.sh visor`, `render.sh scene`, `mix.py`, `gen.master`. Draft without blur: set every comp's `motion_blur` to false (about 5 min instead of an hour).
- Round 3: sine wobbles, springs, camera shake and repeat hops removed. Plan in `motion_plan.md`, check with `python3 -m gen.motion`. `puppet.py` is now posed by keys (`actor`, `lander`). Draft: 5 things moving at once (limit 5), 0 wobbles (round 2 had 14), contrast 5.3 (original 5.7).
- Round 3 verdict: "no smoothness, weird stops, add micro movement after a movement". Round 4: every move ends in a slow drift the same way (`glide`), camera and ring turn rounded, limbs flow through their poses, flag astronaut leans past and settles. Draft sent 23 Dec, blurred 480p rendering.
- Round 4 blurred 480p sent, waiting for the verdict.
- Round 4 verdict: "This looks good". Full-res started 23 Dec. Blind test on the strips: message read correctly; odd points (toy-like planet, landed people keep the floating pose, small and brief page, upside-down "YOUR") are lessons in `motion/reference/refit.md`, not changed here.
- Full-res 1080x1920 sent 23 Dec: 225 frames, SSIM against the approved 480p at least 0.979 on every frame, `gen.motion` PASS, loop step 4.5 against 3.5 and 4.4 next to it, -14.1 LUFS, peak -2.5 dBFS, 18 stills looked at: clean. Saved as `nowhere_to_land/s01`.
