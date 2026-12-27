# Refit: make a template scene fit the idea

User rule (Wed 23 Dec 2026): "If a certain scene from any template doesn't fit the idea or looks odd or weird, add your own movements, assets and everything to make the scene fit the given idea."
So: do it without asking for permission each time, list it in the scene table, and never ship a scene that only fits because its words were swapped.

What stays fixed: the script, idea and group are the user's picks. The saved template is never edited; every change lives in the run's own copy. Licence, spend and asset-order rules still hold.

## 1. Fit test (every scene, before building)
Write the line, then answer yes or no:

| # | Question | A "no" looks like |
|---|---|---|
| 1 | **Mute:** cover the words. Does the picture still point at this line? | A brain in a tyre story |
| 2 | **Verb:** does something on screen DO what the line says? | "nowhere to land", and nobody tries to land |
| 3 | **Jobs:** can you name what each visible thing stands for? | A logo, prop or clip left over from the old topic |
| 4 | **World:** does it look like the scenes next to it (look, light, detail)? | A toy prop among real photos |
| 5 | **Odd:** would a stranger ask "why is that there"? | An empty slot, a holder too big for its word, a pose with no reason |

All yes = use it as it is. Never refit a scene that already works. A set we used before also keeps its scenes; only its pictures and its background or lighting change (`../../gen/reference/unique.md`, user 27 Dec).
Three or more "no" on the same scene = first check whether the LINE is the problem. No picture saves a confusing line; say so to the user. If the line is clear (it passed the clarity test), keep it and change the scene (user, 25 Dec).

**Did the user name the change themselves? Then do exactly that and skip this whole file** (24 Dec: "keep everything the same just do what I said").

## 2. Pick the smallest level that turns every "no" into a yes
| Level | Change | Fixes |
|---|---|---|
| 1 Words | Our text, holders hugged to it, marks and highlights re-fitted | 5 |
| 2 Props | Swap what is off-topic for a thing from OUR idea, in the same slot | 1, 3 |
| 3 Action | New movement: the thing now performs the line's verb | 2 |
| 4 Payoff | New ending or link: the scene turns into the next thought, or loops | 2, weak endings |
| 5 New scene | Keep only the camera, timing and handoffs; everything else is ours | 4 or more "no" |

Level 5 too weird as well? Drop the scene (only when sure, and say which and why) or use the one allowed filler scene.

## 3. Design it
1. **One sentence first:** "We see [who] [verb] [thing], so the viewer gets [the line]." If you can't write it, don't build it.
2. **List the scene's parts** and mark each: keep, swap, re-animate, remove. Keep the strongest part: usually the camera and the one image people remember.
3. **Stay inside the scene's own picture.** Find the idea in the world that is already there before adding a new one. One metaphor per scene, and it must not clash with its neighbours.
4. **Find the verb:** land, leak, stack, wait, break, chase, unlock, copy. Let the hero do it.
5. **Offer three ideas to yourself** and drop the first obvious one if it is a cliche (light bulb, rocket, handshake). Take the one a stranger gets fastest, not the cleverest.
6. **Every new part has a job.** Can't name it? Leave it out. Interesting extras that don't serve the line pull attention away from it.

## 4. Build it so it belongs
- **Assets, in this order:** real screenshot or photo > free-licence footage or photo > our library > generated (quote credits first). Build it in code or 3D only when it can't exist as a photo (a planet made of question bubbles, a flag that is a course page). Never code natural things such as water, skin or smoke; the user rejected that.
- **Same slot:** put the new asset on the original's layer when possible, so the human movement carries it. New movement follows the `motion` skill: motion plan, micro movement, `gen.motion` PASS.
- **Match the neighbours:** light direction, shadow where it touches something, sharpness and blur at that depth, grain, perspective, colour (our red), and **level of detail**: photo with photo, drawing with drawing.
- **Poses need a reason:** someone who lands must stand, kneel or bounce, not keep the floating pose.
- **Timing:** the new thing moves on the word it explains, not before.
- **Handoffs:** first and last frames still match the scenes before and after.
- **Sound:** a new action gets its own SFX from the user's pack.
- **Read time:** the payoff is big enough for a phone and stays about 1 s before the next move.

## 5. Check
1. Run the fit test again: five yes.
2. **Blind test:** give a frame strip, and nothing else, to one fresh Opus advisor. Ask: what does it say in one sentence, what does each thing stand for, what looks odd or pasted in?
   - Its sentence must match the line. If not, go back to step 3 of this file.
   - Each "odd" is fixed, or told to the user with the reason it stays.
   - It judges stills only: it can't judge movement. That is `gen.motion` and the eye pass.
3. Then the normal preflight.

Show the user, per refitted scene: the line, what didn't fit, what changed (level). One table row, no essay.

## Example: nowhere_to_land (Brands Are Beliefs scene 2)
Line: "Your followers are out there. They've got nowhere to land."
| Part | Original | Ours | Why |
|---|---|---|---|
| Moon, camera moves, astronauts | - | kept | already says "out there" |
| Earth | plain planet | planet made of question bubbles | followers with questions |
| Labels | their words | our words, boxes hugged to them | level 1 |
| Floating astronaut | rigid cutout | limbs trail, looks down at "to" | he has nowhere to go |
| Flag | someone else's logo | our mark, unfolds into a course page | the place to land |
| Landing | nothing lands | people touch down beside the flag | performs the verb |
| Ending | cut to the next scene | zoom into the visor, back to the first planet | loops |

It took four rounds, and all three rejected ones failed on MOVEMENT, not on the idea. Do the motion plan with the first build.
Blind test (23 Dec): the reader gave the line back almost word for word. It also found: the bubble planet looks like a toy next to real astronauts (question 4), the landed people keep the floating pose, the page is small and shows only briefly, "YOUR" hangs upside down for most of the clip. The user liked the scene, so it stays; the next refit avoids these four.

## Sources
Our own notes count most: `gen/LEARNINGS.md` (brain in a tyre scene, slots with nothing to show, holders that don't fit, AI-looking stills, a confusing story).
Outside sources were read as search summaries only (the sites are blocked in this container), so treat them as pointers:
- Irrelevant but interesting extras hurt understanding: Mayer's coherence principle. Not every study finds it: link.springer.com/article/10.1007/s10648-016-9388-9
- Picture and spoken word at the same moment: 8 of 8 tests, median d = 1.31 in Mayer's own studies; other reviews find smaller effects.
- One metaphor, fully carried, written as a scene; one idea per scene: agent.vizard.ai (single-metaphor explainer), creativebloq.com/advice/storyboard-tips
- Light, contact shadow, grain, perspective, focus: junoschool.pages.dev (compositing checklist)
- One palette, one light, one level of detail when mixing assets: bugnet.io/blog/how-to-avoid-the-asset-store-look
These are about lessons, explainers, film and games; none was tested on Instagram reels.
