# Transitions: box cuts, heavy motion blur, depth (standing spec, user 2026-12-06)

Applies to every reel (`/gen`, `/rescene`). Transition vocabulary stays limited to reel DVR92iPjRIw (`library/transitions/DVR92iPjRIw/`); these rules say HOW every one of them is executed.

## 1. Box cuts on ALL transitions
**Interpretation (assumed, user to confirm):** a "box cut" = the cut happens through a hard-edged rectangle/square mask (box wipe / shape reveal / mask zoom), not a dissolve or fade. No web source defines the term, so it is read as the DVR92iPjRIw `shape_reveal` / `mask_zoom` family: a box opens, the next scene is inside it, the box grows to fill the frame (or the old scene shrinks into a box and leaves).
- Every scene change uses a box cut. Allowed variants: box grows from a point/centre, box slides in from an edge, old scene collapses into a box. Edges stay hard (no feather); corners square unless the template reel shows rounded.
- Never a cross-dissolve, fade, or soft wipe. A plain hard cut is allowed only where the voice-over beat needs zero motion, and it still gets the blur below.
- The box edge lands on a VO word onset or an SFX hit (QC checks cut vs. VO/SFX alignment already).
- Box size/position comes from the next scene's focal element, so the eye is already there when the box opens.

## 2. Heavy motion blur on ALL transitions
- Every transition carries visible heavy blur: a directional blur along the box's travel direction (`ADBE Motion Blur` / `ADBE Directional Blur`) plus the radial blur adjustment layer from `fx.py` (amount about 24, lead 0.12 s, tail 0.3 s, quality 48).
- Layer motion blur switch ON for every moving layer in the transition; shutter angle 360 (`fx.py: mblur`), not the film default 180, because 180 reads as light blur on a 0.2 s move.
- Render with `--samples 4` or more (about the same cost as 1 on the local CPU path). High shutter plus too few samples leaves echo ghosts on fast moves; if echoes show, raise samples before lowering the shutter.
- Blur peaks at the cut frame and eases off over the tail (ease-out), so the new scene settles sharp.
- Blur is in the transition only, not on resting text.
- QC: check the cut frames visually (frame strip) for echo/stepping; heavy blur must look continuous.

## 3. Depth effect
- Scenes are flat cards in a 3D camera (`fx.py: dolly`): after each cut the camera dollies back (about 450 px, 0.6 s, ease-out).
- Real depth of field (`ADBE Camera Depth of Field`, aperture about 90, blur level 100): focus follows the card carrying the point of the scene; cards behind/in front soften. Focus-pull blur about 14 over 0.4 s right after the cut, so each scene "racks into focus".
- Depth is per object (Z spread of cards/props), never a whole-frame blur used as a fake. The engine currently approximates with a whole-scene focus-pull blur where per-depth DOF is not wired (HANDOFF note); per-depth DOF is the target.
- Keep text on the in-focus plane; only props and backgrounds go soft.
- Parallax comes from Z offsets between cards while the camera moves, not from layer scaling.

## Research notes (2026-12-06)
- Shutter angle sets blur length (exposure = angle / 360 of the frame time); 180 is the film default, higher is heavier. After Effects samples-per-frame ceiling was raised (up to 64); low samples at high shutter produce echoes on fast motion; adaptive sample limit helps complex motion. Sources: Adobe community/AE docs on motion blur and shutter angle; Pro Video Coalition "motion blur".
- Whip-pan transitions are classically a Motion Tile plus directional blur between two layers (Creative COW, Carl Larsen).
- Depth of field in AE: camera Enable Depth of Field, Focus Distance (can link to a layer), Aperture (how blurry out-of-focus gets), near/far blur level, Focus Area Width; raise quality when animating focus to avoid rippling. Source: Adobe help "Enable in-engine Depth of Field in Advanced 3D".
- "Box cut" is not a standard term in the sources found; kept as the assumption above.
