# nowhere_to_land: modified copy of Brands Are Beliefs scene 2 (user, 23 Dec: "do allat" + helmet zoom that loops)
Line: "Your followers are out there. They've got nowhere to land." 8.0 s, 30 fps, loops.
- The bought scene is only read; `build.py <untouched scene.json> <out.json>` writes the modified copy. Scene, footage and renders stay outside git.
- Own props: `props.js` (question-bubble Earth, bubbles, flag that unfolds into a course page), rendered with `props.mjs` to PNG, then .mov (png codec). `plates.py`: suit flag patch -> LaunchBack mark, visor matte. `contact.png` = soft ellipse 600x140.
- Status: stills sent 23 Dec; sound mixed (`mix.py`, -14.2 LUFS, loops); motion check pass 1 running. Found and fixed: "TO" covered "NOWHERE" while the camera settled. Then the 540p.
- `visor.mov` = comp "visor world" rendered once, frames 186-240 (nesting it live is 8x slower with motion blur).
- Land shapes: Natural Earth via world-atlas (public domain); topojson-client (ISC).
- Engine needs the private fonts folder only for other scenes: a scratch copy of the engine answers 404 for missing fonts.
- Never run more than 4 engine renders at once here: a 5th was killed for memory.
