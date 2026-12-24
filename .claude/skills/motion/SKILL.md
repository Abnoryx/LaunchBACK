---
name: motion
description: "Make movement in our reels look hand-animated instead of AI-made, and refit template scenes that don't suit the idea with our own assets, action and movement: fit test, motion plan, keyframe rules measured from human-made templates, and an automatic check. Use whenever anything is animated or re-timed (inside /gen, /rescene, a modified template scene, an original explainer), when a template scene doesn't match its script line or looks odd or weird, and when the user says motion looks AI, stiff, robotic, floaty, bouncy, busy or boring."
---
# /motion: movement that looks animated by a person

Why it exists: the user called one version "very stiff", the next "very ai", the third "no smoothness, weird stops" (23 Dec 2026). Stiff = nothing has weight. AI = everything moves all the time. Weird stops = moves that end at a wall. The answer is **weight and a soft ending**, never more wobble. Numbers and sources: `reference/evidence.md`.

## The seven tells (never ship one)
1. **Endless wobble.** Sine bobbing, breathing, floating, constant camera shake.
2. **Everything at once.** More than about 4 things moving fast; nobody knows where to look.
3. **The same spring on everything.** Overshoot is a spice: at most 1 or 2 moments a scene.
4. **Pop from nothing.** Scale 0 to 1 on every letter or prop.
5. **Even spacing.** Same delay, same length, same distance for every item.
6. **No cause.** A limb, cloth or camera moves with nothing pushing it.
7. **Rubber photos.** Squash and stretch on a photo cutout.

**The opposite mistake: the dead stop.** Everything arrives and freezes on the same frame. Every move needs a settle.

## Scene doesn't fit the idea, or looks odd?
Refit it (user, 23 Dec): add our own assets, action and movement until it does. Read `reference/refit.md`: fit test (5 questions), the smallest level that fixes it, build it so it belongs, blind test. Do this BEFORE the motion plan.

## Paper, cards, cloth?
Simulate the movement instead of keying it: `reference/simulate.md`. Read it when the hero of a beat bends, flaps or tumbles.

## Flow
1. **Motion plan before any key.** One table in `<run>/motion_plan.md`: beat | the ONE hero | what moves it | what rests. If two things are the hero, delay one.
2. **Key it** with the rules below.
3. **Check the file:** `python3 -m gen.motion <scene.json> --comp <name>` (from `workflows/video`). Must say PASS before any render. It takes seconds.
4. **Draft without motion blur** (every comp's `motion_blur` false), then `python3 -m gen.motion <scene.json> --comp <name> --video <draft> --ref <original>`. Then look at every 2nd frame.
5. Only then the preflight passes and the blurred 480p.

## Keying rules
| What | Rule |
|---|---|
| A move | One stroke, about 20 frames (10 to 32). Quick start, long soft stop. Round the start and end over 2 to 4 frames. Leaving = the reverse, and shorter |
| After a move | **Micro movement:** the last 5 to 10 % of the way is a slow drift in the SAME direction that runs out over 15 to 40 frames (`glide()` in `gen/runs/nowhere_to_land/build.py`). Never backwards, never repeating. Text drifts so little that it still reads |
| Baked keys (one per frame) | Each key carries the real speed in `oe`/`ie` (distance per second, influence 33.3), see `every()` in `gen/runs/saved_to_start/build.py`. Speed 0 makes the move pause on every frame and the blur show doubled copies |
| Settles overlap | Slide, tilt, limbs and camera run out at different times, so the picture never freezes at once |
| Starts | Uneven gaps, 2 to 24 frames. Never one fixed delay |
| Keeping a hold alive | The CAMERA does it: one slow push or a pan that is still easing out. Not the objects |
| Camera | Moves flow into each other: the next one starts while the last is still easing out. A shake only as one kick on one impact: 2 frames out, about 11 back |
| Text in | From behind an edge: a baseline mask, the horizon, an object. Not scaled up from zero, not faded |
| Falling | Constant gravity: height = h x (t/T)^2. A bounce of height b lasts 2T x sqrt(b/h). One bounce, and not for every object |
| Floating in space | Straight line, steady tumble. No bobbing |
| Characters | Pose to pose, one gesture per beat. Limbs trail when the body speeds up, swing past when it stops, settle once. Elbow 3 to 5 frames after the shoulder, boot after the knee |
| Heavy things | The feet stop on the hit; the body leans past, comes back and runs out. The world reacts (dust, one camera kick, cloth swing that dies out) |
| Loops | Only what turns by itself (a planet). Wave a hand twice with uneven, shrinking strokes, then rest |

Existing template scenes: keep the original's own keys and only shift them in time. They are already human.
The standing one-ease rule (`gen/config.json` `ease`) still decides the curve for /gen text and props.

## When the user complains
| They say | Usually | Do |
|---|---|---|
| not smooth, weird stops | no settle, everything ends together, or a draft without motion blur | add the micro movement, overlap the endings, send the blurred version |
| stiff, dead | no weight, rigid cutouts, holds with a parked camera | puppet the limbs, add follow-through, push the camera slowly |
| AI, busy, floaty | tells 1 to 3 | delete movement first, then add weight |
| weird, random, doesn't fit | the picture doesn't do what the line says | `reference/refit.md` |
| meh, still AI, though the check passes | the obvious idea, small and in a corner, a rigid card on a smooth curve | a bigger single idea over the whole frame; `reference/simulate.md` if it can bend |
| boring | every move has the same speed | make the hero move faster and the rest slower |

Log what they said and what fixed it in `reference/evidence.md` under "Verdicts".
