---
name: motion
description: "Make movement in our reels look hand-animated instead of AI-made: motion plan, keyframe rules measured from human-made templates, and an automatic check. Use whenever anything is animated or re-timed (inside /gen, /rescene, a modified template scene, an original explainer), and when the user says motion looks AI, stiff, robotic, floaty, bouncy, busy or boring."
---
# /motion: movement that looks animated by a person

Why it exists: the user called one version "very stiff" and the next "very ai" (23 Dec 2026). Stiff = nothing has weight. AI = everything moves all the time. The fix for stiff is **weight**, never more wobble. Numbers and sources: `reference/evidence.md`.

## The seven tells (never ship one)
1. **Endless wobble.** Sine bobbing, breathing, floating, constant camera shake.
2. **Everything at once.** More than about 5 things moving; nobody knows where to look.
3. **The same spring on everything.** Overshoot is a spice: at most 1 or 2 moments a scene.
4. **Pop from nothing.** Scale 0 to 1 on every letter or prop.
5. **Even spacing.** Same delay, same length, same distance for every item.
6. **No cause.** A limb, cloth or camera moves with nothing pushing it.
7. **Rubber photos.** Squash and stretch on a photo cutout.

## Flow
1. **Motion plan before any key.** One table in `<run>/motion_plan.md`: beat | the ONE hero | what moves it | what rests. If two things are the hero, delay one.
2. **Key it** with the rules below.
3. **Check the file:** `python3 -m gen.motion <scene.json> --comp <name>` (from `workflows/video`). Must say PASS before any render. It takes seconds.
4. **Draft without motion blur** (every comp's `motion_blur` false), then `python3 -m gen.motion <scene.json> --comp <name> --video <draft> --ref <original>`. Then look at every 2nd frame.
5. Only then the preflight passes and the blurred 480p.

## Keying rules
| What | Rule |
|---|---|
| A move | 2 keys: start, stop. About 20 frames (10 to 32). Fast start, long soft stop. Leaving = the reverse, and shorter |
| After a move | It stops. Text rests fully still so it can be read (0.5 s or more for 2 words) |
| Starts | Uneven gaps, 2 to 24 frames. Never one fixed delay |
| Keeping a hold alive | The CAMERA does it: one slow push or a pan that is still easing out. Not the objects |
| Camera | 2-key moves that overlap a little. A shake only as one kick on one impact: 2 frames out, about 11 back |
| Text in | From behind an edge: a baseline mask, the horizon, an object. Not scaled up from zero, not faded |
| Falling | Constant gravity: height = h x (t/T)^2. A bounce of height b lasts 2T x sqrt(b/h). One bounce, and not for every object |
| Floating in space | Straight line, steady tumble. No bobbing |
| Characters | Pose to pose, one gesture per beat. Limbs trail when the body speeds up, swing past when it stops, settle once. Elbow 3 to 5 frames after the shoulder, boot after the knee |
| Heavy things | Land dead. The world reacts (dust, one camera kick, cloth swing that dies out) |
| Loops | Only what turns by itself (a planet). Wave a hand twice with uneven, shrinking strokes, then rest |

Existing template scenes: keep the original's own keys and only shift them in time. They are already human.
The standing one-ease rule (`gen/config.json` `ease`) still decides the curve for /gen text and props.

## When the user complains
| They say | Usually | Do |
|---|---|---|
| stiff, dead | no weight, rigid cutouts, holds with a parked camera | puppet the limbs, add follow-through, push the camera slowly |
| AI, busy, floaty | tells 1 to 3 | delete movement first, then add weight |
| boring | every move has the same speed | make the hero move faster and the rest slower |

Log what they said and what fixed it in `reference/evidence.md` under "Verdicts".
