# Mobile Motion Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Phase 1 of a live, touch-first After Effects-style editor inside Edit Lab: our engine renders on the phone; tap to select a layer, drag/pinch to move/scale/rotate, edit any property, undo/redo, and Send → exact render.

**Architecture:** Every edit is an **op** applied to the in-memory project JSON by one shared module (`ops.js`), used both by the phone page and, in node, by `apply_edits.mjs` before the final render, so preview and final can't drift. Assets are captured by running the existing headless render once in a new **pack mode**, which records every URL the engine fetches. The phone page then serves those same URLs from the artifact's files, so it sees exactly the bytes the final render uses. The editor is a lazily loaded "Edit" mode of the existing Edit Lab page, published as a multi-file artifact.

**Tech Stack:** Plain ES modules (no framework, no bundler beyond copying files), WebGL engine `workflows/video/engine/*.js` + three.js, `node --test` for unit tests, Playwright for page tests, Python for build scripts (matching `edit_room/*.py`).

**Spec:** `docs/superpowers/specs/2026-12-06-mobile-motion-editor-design.md`

## Global Constraints
- No fork of the renderer: `engine/engine.js`, `gl.js`, `text.js`, `anim.js`, `gltf.js` are not edited. Only `engine/render.mjs` gains a `--pack` flag.
- Touch targets ≥ 44×44 px with gaps ≥ 8 px. Every drag has a tap/type alternative. No hover-only controls. SVG icons, no emoji.
- Phone layout is tested at 390×664. Desktop is tested at 1280×800.
- Theme: the existing Edit Lab tokens (`edit_room/template.html` `:root`), plus `--sel:#4c8dff` (selection) and `--key:#ffb020` (keyframes).
- Each press gives visible feedback within 100 ms. Respect `prefers-reduced-motion`.
- Edits autosave to artifact db doc `edit/ops` as `{by, base, ops, cursor, at}`. `base` = SHA-1 of the project JSON the ops apply to.
- Existing Edit Lab tests (`edit_room/tests/run.cjs`, run twice) must still pass.
- First test reel: `gen/runs/wrong_views/fx/wv_all.json` (≈320 layers, 2.7 MB).
- Success targets: ≥ 30 fps draft scrub on the user's phone (measured with the on-screen readout); final render vs phone preview SSIM ≥ 0.98 (`engine/ssim.py`).

## Review Focus
1. **Layer with a parent, or inside a precomp:** a drag must move it the same way on screen as under the finger (convert the screen delta through the inverse parent matrix). Test in Task 4.
2. **Animated property edited without auto-key:** AE behaviour, so a key is set or created at the playhead, never a silent overwrite of every key. Test in Task 1.
3. **Ops saved against an older project** (Claude re-rendered and republished): the page must not replay ops onto a different `base`. Show "edits from an older build" and offer to discard them. Test in Task 2.
4. **Footage frame the pack never recorded** (sub-frame time from motion blur at full quality): fall back to the nearest recorded frame, not a broken image. Test in Task 3.
5. **Two-finger gesture that starts on empty canvas:** zoom/pan the view, never transform the selected layer. Test in Task 4.

---

## File structure (all under `workflows/video/`)
| File | Responsibility |
|---|---|
| `edit_room/editor/ops.js` | Op schema, `applyOp`, property path resolution. Pure; works in browser and node |
| `edit_room/editor/history.js` | Op log with cursor (undo/redo) and db save/load |
| `edit_room/editor/viewer.js` | Creates the Engine on a canvas from a pack; `renderAt(t, quality)`; frame coalescing |
| `edit_room/editor/pick.js` | Layer screen quads and hit testing |
| `edit_room/editor/gestures.js` | Pointer events → tap / drag / pinch, with a pure core |
| `edit_room/editor/props.js` | Property tree panel, scrubby fields |
| `edit_room/editor/main.js` | Wires the editor UI: canvas, transport, sheet tabs, top bar |
| `edit_room/editor/editor.css` | Editor styles |
| `edit_room/apply_edits.mjs` | Node: replay `edit/ops` onto a project → edited project JSON |
| `edit_room/build_editor.py` | Assembles the lab output folder: page + editor files + engine + pack + project |
| `engine/render.mjs` (modify) | `--pack <dir>`: record every fulfilled request to `<dir>/files/` + `manifest.json` |
| `edit_room/template.html` (modify) | "Edit" button that lazy-imports `./editor/main.js` |
| `edit_room/tests/editor/*.test.mjs` | Unit tests (`node --test`) |
| `edit_room/tests/editor_page.cjs` | Playwright page test |
| `edit_room/tests/fixtures/mini_project.json` | Tiny project: one 1080×1920 comp, a red solid (2D), a parented text layer, a precomp, a 3D layer + camera |

---

### Task 1: Op model (`ops.js`) + node replay (`apply_edits.mjs`)

**Files:**
- Create: `edit_room/editor/ops.js`, `edit_room/apply_edits.mjs`, `edit_room/tests/fixtures/mini_project.json`
- Test: `edit_room/tests/editor/ops.test.mjs`

**Interfaces:**
- Produces:
  - Path: `{comp: <comp id>, layer: <layer.i>, prop?: [<match name>, ...]}` (match names `m`, walked through `c`; `layer` alone = a layer field).
  - Ops (all plain JSON):
    - `{op:'setAt', path, t, v}`: static prop → set `v`; animated prop (`k`) → replace the key value at `|key.t - t| < 1e-4`, or insert a key there. Its ease is copied from the neighbouring key on the left, else easy ease (`ie/oe = [[0,33.333]]` per dimension), and `in/out` copied likewise.
    - `{op:'setField', path, field, v}`: layer fields (`enabled`, `name`, `blending_mode`, `in_point`, `out_point`, …).
    - `{op:'setExpr', path, x}`.
  - `applyOp(project, op) -> inverseOp` (mutates `project` in place; the inverse restores the exact prior JSON, including deleting an inserted key).
  - `resolve(project, path) -> {comp, layer, prop|null}`. Throws `Error('bad path: …')` on a miss.
  - `apply_edits.mjs`: `node edit_room/apply_edits.mjs <project.json> <ops.json> <out.json>`. `ops.json` = the saved db doc. Replays `ops.slice(0, cursor)`; exits 2 if `sha1(project) !== base`.

- [ ] **Step 1: Write the fixture** `mini_project.json`, in the engine dump format (see `builder/ae.py` `P`/`G`). Comp id 1 "Main" 1080×1920 30 fps 3 s. Layer 0: red solid, static Position `[540,960,0]`. Layer 1: text "views" parented to 0, Position keyed `t=0 → [0,0,0]`, `t=1 → [100,0,0]`, bezier eases. Layer 2: precomp of comp 2. Layer 3: 3D solid. Layer 4: camera.
- [ ] **Step 2: Write failing tests** in `ops.test.mjs`:
  - `setAt static sets value`: `applyOp(p, {op:'setAt', path:{comp:1, layer:0, prop:['ADBE Transform Group','ADBE Position']}, t:0.5, v:[600,900,0]})` → `v` equals `[600,900,0]`.
  - `setAt animated replaces key at playhead`: layer 1 Position at `t:1` → key count stays 2, `k[1].v` is the new value.
  - `setAt animated inserts key between`: at `t:0.5` → 3 keys, sorted by `t`, middle key has the left key's `oe`.
  - `inverse round-trips`: for each op above, `applyOp(p, inv)` makes `JSON.stringify(p)` equal to the original.
  - `bad path throws`.
  - `apply_edits refuses wrong base`: spawn the script with a mismatched `base` → exit code 2.
- [ ] **Step 3: Run** `node --test edit_room/tests/editor/` → FAIL (module missing).
- [ ] **Step 4: Implement** `ops.js` and `apply_edits.mjs` (the sha1 is computed over the file bytes as read).
- [ ] **Step 5: Run** `node --test edit_room/tests/editor/` → PASS.
- [ ] **Step 6: Commit** `feat(editor): op model and node replay`.

### Task 2: History + db persistence (`history.js`)

**Files:** Create `edit_room/editor/history.js`; Test `edit_room/tests/editor/history.test.mjs`

**Interfaces:**
- Consumes: `applyOp` (Task 1).
- Produces: `class History { constructor(project, base, save) ; do(op) ; undo() -> bool ; redo() -> bool ; get canUndo ; get canRedo ; snapshot() -> {base, ops, cursor} ; static restore(project, saved, base, save) -> History | {stale:true} }`
  - `do` drops any redo tail, applies the op, stores `{op, inv}`, and calls `save(snapshot())` debounced 400 ms.
  - Consecutive `setAt` ops on the same path within 600 ms merge into one history entry (one undo per drag, not per frame). Keep the first `inv`.
  - `restore` with `saved.base !== base` returns `{stale:true}` and applies nothing (Review Focus 3).

- [ ] **Step 1: Failing tests:** do/undo/redo restore exact JSON; redo tail dropped after a new `do`; 10 rapid `setAt` on one path → 1 undo step; `restore` replays to `cursor`; stale base → `{stale:true}` and project unchanged; `save` called once after a burst (fake timers).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `node --test edit_room/tests/editor/` → PASS.
- [ ] **Step 5: Commit** `feat(editor): undo history with db snapshot`.

### Task 3: Asset pack (`render.mjs --pack`) + live viewer (`viewer.js`)

**Files:** Modify `engine/render.mjs`; Create `edit_room/editor/viewer.js`; Test `edit_room/tests/editor/pack.test.mjs`

**Interfaces:**
- Produces:
  - `node engine/render.mjs --project P --footage D --comp C --pack <dir> --preview 540` renders every frame (no mp4 needed) and writes each fulfilled request body to `<dir>/files/<sha1(url)><ext>` plus `<dir>/manifest.json` = `{"<url path+query>": "files/<name>"}`. `/` and `/project.json`/`/config.json` are excluded.
  - `viewer.js`: `async createViewer(canvas, project, manifest, base) -> {renderAt(t, quality:'draft'|'full') -> Promise<void>, setProject(project), comp, fps, dur, engine}`.
    - Builds the same `assetUrl`/`videoFrameUrl` URLs as `engine/page.html`, then maps them through `manifest` to `base + file`.
    - A miss on `/vid/<id>/<ms>.jpg` → the nearest recorded `<ms>` for that id (Review Focus 4). Any other miss → `null`, which the engine already warns on.
    - `draft` = `mbSamples 1, supersample 1`; `full` = the comp's motion blur with `mbSamples 8`.
    - `renderAt` coalesces: if called while a frame is rendering, only the latest request runs next.
- [ ] **Step 1: Failing test:** pack the fixture → the manifest has ≥ 1 font entry and one entry per solid/still asset, and every listed file exists.
- [ ] **Step 2: Failing test (Playwright, in `pack.test.mjs`):** load a tiny page that serves the packed dir over `file://` and calls `createViewer` + `renderAt(1,'full')`. Read the pixels and compare with `render.mjs --frames-dir` output at t=1 via `engine/ssim.py` → ≥ 0.98. Ask for a `/vid` time that wasn't packed → an image is returned, with no warning.
- [ ] **Step 3: Implement** the `--pack` recording as a wrapper around `route.fulfill` in `render.mjs`, and `viewer.js`.
- [ ] **Step 4: Run** `node --test edit_room/tests/editor/pack.test.mjs` → PASS. Also run the existing `engine/parity_render.sh` smoke render once to confirm normal renders are unchanged.
- [ ] **Step 5: Commit** `feat(editor): asset pack and live viewer`.

### Task 4: Select + on-canvas transform (`pick.js`, `gestures.js`)

**Files:** Create `edit_room/editor/pick.js`, `edit_room/editor/gestures.js`; Test `edit_room/tests/editor/pick.test.mjs`, `gestures.test.mjs`

**Interfaces:**
- Consumes: `viewer.engine` (`worldOf(comp, L, t, cache)` → `{m}`, `sourceSize(L)`, `cameraOf(comp, t, cache)`), `History.do`.
- Produces:
  - `layerQuads(engine, comp, t) -> [{i, quad:[[x,y]×4]}]`, ordered topmost first, active layers only, in comp pixels. 3D layers are projected through the camera.
  - `pick(quads, x, y) -> i | null` (point in convex quad).
  - `gestureCore(start: Pointer[], now: Pointer[]) -> {kind:'drag'|'pinch', dx, dy, scale, rot}` (pure). `attachGestures(el, handlers{tap, dragStart, drag, dragEnd, viewPinch})`: tap = < 8 px movement and < 300 ms.
  - `dragToOps(engine, comp, L, t, gesture) -> op[]`: Position delta through the inverse of the parent world matrix (Review Focus 1); pinch → Scale × `scale` and Rotation + `rot` degrees.
- [ ] **Step 1: Failing tests:** `pick` on the fixture at t=0.5 hits layer 1 over layer 0 where they overlap and misses empty space. A drag of +50 px on screen moves the parented layer +50 px on screen (re-run `layerQuads` after `applyOp`, check the quad centre moved 50 ± 0.5). `gestureCore` with two pointers spreading 2× → `scale 2`. Two pointers starting on empty canvas → `viewPinch`, no op emitted (Review Focus 5).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(editor): tap-select and touch transform`.

### Task 5: Props panel (`props.js`)

**Files:** Create `edit_room/editor/props.js`; Test `edit_room/tests/editor_page.cjs` (props section)

**Interfaces:**
- Consumes: `resolve`, `History.do`, current `t`.
- Produces: `renderProps(container, project, path, t, onOp)`. A collapsible tree of the layer's props (`n` as the label), each leaf by value type:
  - number / vector → scrubby fields: horizontal drag on the label changes the value at 1 unit/px (Shift or two-finger = ×10); tap opens a numeric input.
  - colour (`v` length 3/4 in 0..1, match name containing `Color`) → colour input.
  - text document → content, font (from the engine's font list), size, tracking.
  - expression `x` → a monospace textarea → `setExpr`.
  - Keyed props show an amber ◆ when a key sits at the playhead.
  - Layer fields above the tree: name, enabled, blend mode (names from `builder/ae.py` BLEND).
- [ ] **Step 1: Implement** `renderProps`. Its page-level checks (scrub → one history entry, tap → numeric input, ◆ on keyed props) live in Task 6's `editor_page.cjs`, because the panel needs the shell to mount.
- [ ] **Step 2: Unit test** `props.test.mjs`: `scrubValue(v, dxPx, fine)` (exported pure helper) returns `v + dx` and `v + 10·dx` in coarse mode, applied per vector component. Run `node --test` → PASS.
- [ ] **Step 3: Commit** `feat(editor): properties panel`.

### Task 6: Editor shell + Edit Lab integration + build/publish (`main.js`, `editor.css`, `build_editor.py`)

**Files:** Create `edit_room/editor/main.js`, `edit_room/editor/editor.css`, `edit_room/build_editor.py`; Modify `edit_room/template.html` (Edit button + lazy import); Test `edit_room/tests/editor_page.cjs`

**Interfaces:**
- Consumes: everything above; `window.claude.use('db')` (`doc(p).set`, `collection(c).onSnapshot`) and `window.claude.use('comments').sendToClaude(text)`, as in `template.html`.
- Produces:
  - Layout as in the spec sketch: top bar (undo, redo, build no., Send); canvas fitted 9:16; transport (step −1/+1 frame, play, timecode with tap-to-type, ◆ placeholder disabled until phase 2); bottom sheet with Layers + Props tabs (Timeline/Graph tabs present but marked "soon"). Sheet snaps peek/half/full with `--spring`.
  - Draft while touching or playing; `full` render 250 ms after the last interaction. A debug fps readout appears with `?fps=1`.
  - Stale ops banner (from `History.restore` `{stale:true}`): "Edits from an older build — Discard / Keep for Claude".
  - Send: flush save → `sendToClaude("Apply my edits (<run>): <n> changes")`, the same text format the lab already uses.
  - `python3 edit_room/build_editor.py <room.json> <project.json> <pack dir> <out dir>` → `<out dir>/index.html` (the existing lab page from `build.py`), plus `editor/`, `engine/`, `nm/three/...`, `pack/`, and `project.json`. Publish with `publish_files` (mode replace) to the run's URL from `labs.json`, with capabilities `{db:{}, assets:{}, comments:{}}`.
- [ ] **Step 1: Failing page test** `editor_page.cjs` (fixture pack, phone 390×664 and desktop):
  - Open Edit → canvas shows a non-blank frame.
  - Tap the red solid → Layers tab highlights it.
  - Drag 100 px → the canvas changes and `__docs['edit/ops'].ops.length === 1` after save.
  - Undo → the pixels match the pre-drag frame (SSIM ≥ 0.999); redo re-applies it.
  - Reload → ops restored and the frame still edited.
  - Props: scrub the Opacity label 30 px → the value changes and a single history entry is added.
  - Every button's box ≥ 44×44.
  - No page errors.
- [ ] **Step 2: Run** `node edit_room/tests/editor_page.cjs <out dir>/index.html` → FAIL.
- [ ] **Step 3: Implement** main.js, editor.css and build_editor.py, then add the Edit button to template.html.
- [ ] **Step 4: Run** the editor page test → PASS. Then run the existing lab test twice: `python3 edit_room/tests/make_fixture.py <room.json> <tmp>` and `node edit_room/tests/run.cjs <tmp>/page.html` (×2) → PASS.
- [ ] **Step 5: Real reel check:** build for wrong_views, publish, and send the user the link. The user checks the fps readout and the feel on their phone.
- [ ] **Step 6: End-to-end:** make one edit on the phone → Send → `node edit_room/apply_edits.mjs …` → `render.mjs` → compare the edited frame vs the phone preview: SSIM ≥ 0.98.
- [ ] **Step 7: Docs:** add the "Edit mode" section and ship steps to `edit_room/README.md` and `.claude/skills/gen/reference/edit_lab.md`; update `workflows/video/HANDOFF.md` with the state.
- [ ] **Step 8: Commit + push to main** `feat(editor): Edit mode in Edit Lab (phase 1)`.

---

## Phases 2–4 (outline; each gets its own detailed plan after phase 1 ships)
- **Phase 2 — Timeline:** new ops `moveKeys{path,keys,dt}`, `delKeys`, `trim{layer,in,out}`, `shiftLayer`. Timeline tab with layer bars, diamonds, long-press multi-select, frame snapping with haptic ticks (`navigator.vibrate(5)`), and pinch to zoom time. The auto-key toggle makes `setAt` always key, and enables the ◆ button.
- **Phase 3 — Graph:** op `setEase{path,key,ie,oe,in,out}`. Speed graph via `anim.js` `ease1`, 44 px bezier handles, preset chips from `builder/ae.py` EASES plus linear/hold, numeric speed/influence fields.
- **Phase 4 — Layer ops:** `addLayer` (text/solid/shape), `duplicate`, `delete`, `reorder`, effect enable/disable, track matte. Up/down buttons beside the drag handles.
