> **ARCHIVED / DROPPED (user 2026-12-06 "Forget texturing"). Do not use.**

# Texturing (standing spec, user 2026-12-05/06)

Textures are decided per reel by the **Opus advisor** (`gen/runs/<run>/tex_plan.json`), shown to the user on before/after sheets
(`gen/preview_sheet.py`), and the user can add, swap, remove and tune any of them in the Edit Lab. **Nothing is rendered until the user approves the sheets.**

## Rules
1. Opus decides whether and where to texture: background and text/assets separately, or neither. Not every reel gets textures.
2. Coloured textures are neutralised first (Tint, saturation 0). The class (dark / light / neutral) is measured on the neutralised image.
3. Blend by class: dark -> Screen / Lighten, light -> Multiply / Darken, neutral -> Overlay / Soft Light / Hard Light.
4. **Opacity is never changed** unless the user asks. **Curves** (AE-style) is the only strength control.
5. Textured text/assets: a textured copy above the layer, matted by the layer's alpha, plus a Displacement Map on the layer with its own texture as the map.
6. Optional animation: position + rotation keys, 3 more poses every 5-10 frames, then back to the first; all HOLD; `loopOut("cycle")`.
7. Look the user likes: halftone / detailed textures at realistic scale. Dislikes: big harsh folds.
8. Source: texturelabs.org (Opus-sourced). Licence: no redistribution, and the repo is PUBLIC -> `tex_tl_*` and `tex_user_*` are gitignored, never commit them.

## Code
- `gen/tex.py`: library, stats/class, `texture_layer`, `apply`, `targets` (what the lab may texture), `control_defs` (14 controls per use).
- `gen/params.py` + `gen/apply_params.py`: the lab's Params tab values -> build. User-added uses live in `params_overrides.json["__uses"]`.
- `gen/tex_sync.py`: pulls the user's lab uploads (`texlib/*`) into `library/assets/tex_user_*`.

## Edit Lab live preview (v2)
`gen/lab_plates.py <run dir>` renders, per scene S1-S5 and frame (360x640, 30 fps, engine `--serve`, 3 workers), one packed mp4 (`edit_room/plates/<S>.mp4`):
left half = the untextured frame, right half = a grey **label map** (0 background, 16 content, 32+16*j layer j; painted bottom to top from per-layer `only` renders, so the
topmost layer wins and props such as the receipt are content, never background). The lab plays that clip as the scene clip, hidden, and composites the textures per pixel
over the **playing** video in a canvas on the stage (blend LUTs, Curves LUT, size X/Y, position, rotation, animation poses with the same `_rng` as `tex.py`). Tap a scene in
the rail; the "Textures on/off" chip compares. No re-render for edits.
A layer's cover is its own alpha (the real textured copy is track-matted by it), so full-frame rectangles such as flame video or graph paper are labelled as rectangles. Honest limits: Displacement Map and motion blur/effect passes show only in the real render; the preview is 360x640.
