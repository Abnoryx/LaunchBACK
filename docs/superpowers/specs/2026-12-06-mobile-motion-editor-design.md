# Mobile motion editor (Edit Lab "Edit" mode) — design

Date: 2026-12-06 · Status: waiting for the user's approval

## Intent
The user wants After Effects-level control of /rescene and /gen reels **on their phone**: every layer, keyframe, ease and property, edited **live** (drag a layer and it moves right away; scrub and see the frame right away), with a polished, pro-tool feel. The final render must still match the preview exactly.

## Goals
- Live preview on the phone, drawn by **our own engine**, so preview = final.
- Direct manipulation on the canvas: tap to select, drag to move, pinch to scale/rotate.
- Full property access: transform, opacity, text, effects, blend modes, mattes, camera, precomps.
- Keyframes: add, move, delete, multi-select, retime, plus an auto-key mode (like AE's stopwatch).
- Graph editor for eases (AE speed/influence model), with presets.
- Undo/redo, and edits that are never lost.
- One tap hands the edits to Claude, which runs the exact render and republishes.

## Non-goals
- New effect types the engine can't already draw.
- Audio editing (VO, SFX, music stay in /gen).
- Export to an AE .aep (separate project).
- Offline use, and live multi-user editing (last write wins, as Edit Lab does today).

## Anti-goals (fails even if it "works")
- A preview that doesn't match the final render.
- Drags that lag behind the finger.
- Tiny, fiddly touch targets, or drag-only controls.
- Edits lost on reload or on a bad connection.

## Constraints
- It lives inside the existing **Edit Lab** artifact for each run (same URL, one per run, `edit_room/labs.json`). Pins, notes and Send to Claude keep working, and the existing tests (`edit_room/tests/run.cjs`) must still pass.
- The engine (`workflows/video/engine/*.js`, ES modules + three.js) runs as-is in the page. No fork of the renderer.
- Assets (fonts, footage, 3D models, LUTs) are uploaded as **private** artifact assets for that run. The limit is 32 MiB per file, so big footage gets a preview proxy. The final render uses the originals.
- Reel size to plan for: wrong_views is about 320 layers in a 2.7 MB project file.
- Rendering the final needs this Claude session (the cloud container) to be awake. Edits made while it sleeps stay saved and get applied on the next Send.

## Approaches considered
| | Approach | Verdict |
|---|---|---|
| **A** | Run our engine in Edit Lab on the phone and build the editor UI around it | **Chosen.** The only option that is both live and exact |
| B | Convert to Lottie and use an existing web editor (Lottie Creator) | Dropped. It loses 3D cameras, blurs, glow and textures, and isn't touch-first |
| C | The cloud renders frames after each edit and streams them to the phone | Dropped. Not really live, and dies when the session sleeps |

## Data flow
1. Build step (Claude): the project JSON + asset manifest are uploaded with the lab, and the engine is bundled into the page.
2. On the phone, every edit becomes an **op** on a property path (`set`, `addKey`, `moveKey`, `delKey`, `setEase`, `reorder`, `toggle`, `trim`, `duplicate`, `delete`). Ops are applied to the in-memory project and the frame is redrawn right away.
3. The op log autosaves to the artifact db (doc `edit/ops`, tagged with the base project hash). Undo/redo is just moving back and forth through the log.
4. **Send to Claude** → `edit_room/apply_edits.py` replays the ops onto the project JSON → the existing `engine/render.mjs` makes the exact render → the lab is republished as a new build.

## UI / UX
Portrait phone first. On tablet/desktop the same panels sit side by side.

```
┌──────────────────────────┐
│ ↶ ↷   build 12   Send ▸  │  top bar: undo/redo always visible
├──────────────────────────┤
│                          │
│     live 9:16 canvas     │  tap = select top layer under finger
│      ┌───────┐  ⟳        │  drag = move · pinch = scale+rotate
│      │ TEXT  │◎ anchor   │  2 fingers on empty space = zoom/pan the view
│      └───────┘           │  double-tap a precomp = step inside
├──────────────────────────┤
│ ◀▮ ▶ ▮▶  00:02:14  ◆ ⏺   │  frame step, timecode (tap to type), add key, auto-key
├──────────────────────────┤
│ Layers  Timeline  Props  Graph │  bottom sheet: drag to peek/half/full
│ ▸ TEXT "views"   ◆   ◆   │
│ ▸ CAM 1        ◆      ◆  │
└──────────────────────────┘
```

- **Layers:** tree with precomps; eye/solo/lock; rename; reorder by drag **plus** up/down buttons; duplicate/delete; blend mode; track matte.
- **Timeline:** layer bars with trim handles; keyframe diamonds; tap to select, long-press to multi-select; drag to retime with frame snapping and a light haptic tick; pinch to zoom time.
- **Props:** the full property tree including effects. Scrubby number fields (drag the label sideways, like AE) **and** tap to type. Colour picker; text content/font/size/tracking; expressions shown and editable as text.
- **Graph:** speed graph of the selected keys; bezier handles with 44 px hit areas; preset chips from `builder/ae.py` EASES (snap, whip, smooth, easy ease) plus linear and hold; numeric speed/influence fields.
- **Feel:** keeps Edit Lab's monochrome dark theme (tokens in `edit_room/template.html`) and adds **one** selection colour and **one** keyframe colour (my call: blue for selection, amber for keys). Spring easing on panels (already in the theme), no layout jumps, every press gives feedback within 100 ms, and reduced motion is respected.
- **Accessibility:** 44×44 px minimum targets, 8 px gaps, every drag has a tap/type alternative, no hover-only controls, SVG icons (no emoji), and safe areas respected.
- **Draft quality:** while dragging or scrubbing, the preview drops to half resolution with heavy effects off, then switches to full quality once you let go. A toggle can force either.

## Phases (each one ships and gets tested on the phone)
1. **Live viewer + select + move/scale/rotate + Props + undo + Send→render.** Proves the engine runs on the phone at an acceptable speed.
2. **Timeline:** keyframes, auto-key, trims, retiming.
3. **Graph editor:** eases.
4. **Layer ops:** add (text/solid/shape), duplicate, delete, reorder, effects on/off, mattes.

## Success checks
- On wrong_views, a phone draft preview runs at ≥ 30 fps while scrubbing, and a selection drag stays under the finger.
- An edited frame in the final render matches the phone preview (SSIM ≥ 0.98 using `engine/ssim.py`).
- Reloading mid-edit keeps every op, and undo/redo works across the reload.
- Edit Lab's existing tests pass, plus new tests for ops, gestures and the phone layout (390×664).

## Calls I made (check these)
- First test reel: **wrong_views** (the biggest current project).
- Gestures written by hand on pointer events (no gesture library).
- Ops stored as a log, not a whole edited project copy (makes undo and merging simple).
- Selection blue + keyframe amber on top of the existing theme.

## Left to the builder
- How three.js gets bundled into the page.
- Exact sheet heights and breakpoints.
- How preview proxies get encoded.
