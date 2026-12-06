# Edit Lab (the Edit Room page)

**Rule (user, 2026-11-26; scope fixed 2026-12-05):** every version ships with the Edit Lab, **except the final full-res**.
The full checklist is in `workflows/video/edit_room/README.md`. This is the short form.

## Ship a version
1. Cut a preview clip per scene plus the whole reel.
   - Upload them (Artifact `asset:true`) and write `edit_room/clips.json`.
2. Build the page.
   - **/gen:** `python3 gen/runs/<run>/edit_room/build_page.py out.html`.
   - **/rescene:** `python3 edit_room/room_from_templates.py <lib>/templates clips.json room.json "<title>"`, then `python3 edit_room/build.py room.json out.html`.
3. Test it:
   - Run `python3 edit_room/tests/make_fixture.py room.json <tmpdir>`.
   - Then run `node edit_room/tests/run.cjs <tmpdir>/page.html`.
   - It must pass.
4. Publish with capabilities `{db:{}, assets:{}, comments:{}}`.
   - Publish to **the same artifact URL for that run**: one lab per run, registered with `python3 edit_room/lab.py get|set|list`.
   - Use a scratch HTML file per run.
5. Send the link with the render.
   - Don't ask the user to describe scenes in chat; they point with pins.

## Apply edits
1. Edits come in when the user taps **Send to Claude** (a comment arrives) or says "apply my edits".
2. Read `pins/*` and `scenes/*` with ArtifactData.
3. Resolve the pins:
   - Run `python3 edit_room/resolve_pins.py <dir> --run gen/runs/<run> --out resolved.json`.
   - **Auto pins:** about 15 s per scene. **Frame pins:** free.
4. Apply the edits.
   - Re-render only the scenes that have a pin or changed words.
   - Re-stitch, then republish to the same URL.
   - Write `resolved:{label,bbox}` back to each pin.
5. Limits:
   - **Auto** sees layers, not baked pixels. A pin on baked footage is treated as Precise.
   - Kill the engine with `kill`, not `terminate`: it ignores SIGTERM.

## Pin modes
- **Auto:** the thing under the pin.
- **Precise:** the exact point.
- **Frame:** the whole frame (zoom, colour, pacing).
- Pins can be grouped into one change (A, B…) with a shared note.
- A pin within 0.3 s of a cut offers: end of scene N, start of N+1, or the transition.

## Textures in the lab (2026-12-06)
- Textures tab: library (Texturelabs + your uploads), add/swap/remove a texture on the background or any text/asset layer; each use has 14 controls (size X/Y, position, rotation, displacement H/V, blend, Curves, animation).
- Live preview: tap a scene in the rail; the textures are composited over the playing video from the packed plate clips (`gen/lab_plates.py`, see `library/texturing.md`). Re-run `lab_plates.py` after the build changes, upload `plates/*.mp4` as artifact assets, put their urls in `plates/urls.json`, rebuild the page.
- Displacement and motion blur show only in the real render.

## Edit mode (2026-12-06, phase 1)
- Live engine editor behind the lab's **Edit** button: select/drag/pinch layers, Layers (eye toggle), Props (scrub, type, colour, text, blend, expressions), undo/redo, play/step/timecode. Edits save to db `edit/ops` `{by, base, ops, cursor, sizes, at}` (base = SHA-1 of the shipped project.json).
- Ship: `render.mjs --pack <dir>` for the edited comp (same look flags as the final render), then `python3 edit_room/build_editor.py room.json project.json <pack> <out> [--comp C]`, test with `node edit_room/tests/editor_page.cjs <tmp>/index.html` + run.cjs twice, publish the whole `<out>` folder (publish_files, mode replace, same run URL, `{db:{}, assets:{}, comments:{}}`).
- Apply: `edit/ops` -> `ops.json` -> `node edit_room/apply_edits.mjs project.json ops.json edited.json` -> render -> republish. Old-build ops the user kept are in `edit/stale`.
- Full steps: `workflows/video/edit_room/README.md` "Edit mode".
