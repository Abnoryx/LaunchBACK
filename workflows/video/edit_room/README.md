# Edit Lab (the Edit Room page) — one shared editor for /gen AND /rescene

**Standing rule (user, 2026-11-26): every version of a /gen or /rescene render ships WITH this lab, the exact current template, until the user approves the final version.** Never ship a render without the lab link; never ship a reduced or older copy.

## Ship checklist (every render version)
1. Preview clips per scene + whole reel -> upload (Artifact `asset:true`) -> `clips.json`.
2. Build: /gen `python3 gen/runs/<run>/edit_room/build_page.py out.html` (writes room.json then calls `build.py`); /rescene `python3 edit_room/room_from_templates.py <lib/<reel>/templates> clips.json room.json "<title>"` then `python3 edit_room/build.py room.json out.html`.
3. **Test twice, both must pass:** `python3 edit_room/tests/make_fixture.py room.json <tmpdir>` then `node edit_room/tests/run.cjs <tmpdir>/page.html` (run it two separate times). It covers load, pin drop, ghosts, grouping, group cards, notes, delete/reset/undo, drag after undo, scene<->reel pins, late snapshot merge, legacy migration, echo, phone 390x664 layout, pre-db saves.
4. Publish with capabilities `{db:{}, assets:{}, comments:{}}` (comments powers the **Send to Claude** button), to the SAME artifact URL for that run (never a new link per version). Header shows the build number.
5. Give the user the link with the render. Stop attaching the lab only after the user approves the final version.

## Handing edits over
Edits autosave. The page's **Send to Claude** button (top right) flushes saves, then posts a comment "Apply my edits (<run>): …" that wakes the session watching that lab; fallback: the user types "apply my edits" in chat. On a phone the video area folds away while the keyboard is open (body.typing) and no field is auto-focused on touch.

## Working on several runs in parallel (labs never mix)
- **One artifact per run**, registered in `edit_room/labs.json` (`python3 edit_room/lab.py get|set|list`). A run's first version publishes a NEW artifact; every later version republishes to that run's URL. Never publish run B to run A's URL.
- The page data (pins, notes, words) lives in that artifact's own db, so two labs can never see each other's data. The header shows the run id so you can tell labs apart.
- Everything on disk is per run: `gen/runs/<run>/` (room.json, clips.json, work/), test fixtures in their own temp dir, `resolve_pins.py --run gen/runs/<run>` (own manifest, own free port, own engine cache `/tmp/engine-cache-<run>`), so resolvers for different runs can run side by side.
- Use a separate scratch HTML file per run when publishing (e.g. `<scratch>/<run>_lab.html`), not a shared `edit_room.html`.
- Two chat sessions on the SAME run still share one lab: last write wins per document, so coordinate or use separate runs.

## Data model (so nothing "disappears")
- ONE pin store, `pins/reel`, in reel time (+ `groups`, one note per Change). Scene clips are windows onto it: a pin dropped on a clip lands in the reel store; every view shows every pin (dim ghost away from its moment, clickable only near it).
- Old per-scene docs `pins/sNN` are folded into `pins/reel` once and marked `migrated`.
- Writes carry a client id (`by`) and are never applied back to the writer; the first update after load is merged by id (union), later ones replace only if newer and no write is in flight.
- Resolver: `python3 edit_room/resolve_pins.py <dir> --run gen/runs/<run>` reads `pins/reel` (+ legacy sNN).

## Edit mode (live layer editor, phase 1)
The lab's **Edit** button (top bar) opens a full-screen editor that runs our engine on the phone: tap a layer to select it (also from the Layers tab), drag it with one finger, pinch/twist to scale/rotate, two fingers on empty canvas (or the + / - buttons) zoom the view; Props tab = scrubby numbers (drag the label, tap to type), colours, text, blend, expressions; undo/redo; frame step, play, tap the timecode to type a time. Draft while touching or playing, full quality 250 ms after. `?fps=1` shows an fps readout. Timeline/Graph tabs are phase 2/3.
- Edits autosave to db doc `edit/ops` = `{by, base, ops, cursor, sizes, at}`; `base` = SHA-1 of the shipped `project.json`; `cursor` counts ops (apply_edits replays `ops.slice(0, cursor)`); `sizes` = ops per undo step (one drag/pinch gesture = one step). Ops made on an older build show a banner: **Discard**, or **Keep for Claude** (moved to `edit/stale`, apply them by hand); nothing saves and Send stays off until one is chosen.
- Edit mode's **Send** posts "Apply my edits (<run>): N changes in Edit mode…".

Ship (instead of step 2's `build.py`, for a run that should have Edit mode):
1. Pack the comp the user edits, with the SAME look flags as the final render (`--luts/--blurk/--modelopts` if used):
   `node engine/render.mjs --project <project.json> --footage <footage dir> --comp <comp> --samples 1 --preview 540 --pack <scratch>/<run>_pack --cache /tmp/engine-cache-<run>` (whole comp range: the pack only holds frames it rendered).
2. `python3 edit_room/build_editor.py <room.json> <project.json> <scratch>/<run>_pack <scratch>/<run>_lab [--comp <comp>]` clears `<run>_lab` (an empty folder or an earlier build only), then writes `index.html` (the lab) + `editor/ engine/ nm/three/ pack/ project.json`. It prints the file count, size and base SHA-1, and refuses files over 32 MiB.
3. Test: `node edit_room/tests/editor_page.cjs <scratch>/edfx/index.html` (rebuilds the fixture lab there every run; phone + desktop: select, drag, undo/redo SSIM, reload, props scrub, 44 px targets, Send, stale banner), plus run.cjs twice as above.
4. Publish the whole `<run>_lab` folder with `publish_files` (mode replace) to the run's URL, capabilities `{db:{}, assets:{}, comments:{}}`. More than 256 files: send the rest in later republishes (patch mode).

Apply Edit-mode edits: read `edit/ops` (ArtifactData) into `ops.json`, then
`node edit_room/apply_edits.mjs <project.json> ops.json <edited.json>` (exits 2 if the project is not the doc's base) -> render `<edited.json>` with the usual render command -> republish (a new build: the edited project becomes the new base).
Limits: Draco-compressed .glb models do not load in Edit mode (the decoder path is absolute); audio-spectrum layers need their `/pcm/` file in the pack.
