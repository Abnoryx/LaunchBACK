# Evidence behind /motion

## Measured on a human-keyed reel (Brands Are Beliefs project, 23 Dec 2026)
From 413 animated properties:
- 84 % of properties have exactly 2 keys. Median move 20 frames; the middle 80 % run 5 to 49.
- 22 of 413 (5 %) ever change direction. Five `wiggle()` expressions in the whole project: two are light flicker, one a transition shake, one a gentle camera (2.3 per s, 8 px), one a slow astronaut drift (1 per s, 20 px).
- Position is the most used property (164), then text reveal offset (70). Scale only 28.
- Things moving at once (camera rig = 1): median 0 to 4 per scene, peak 9.
- Gaps between starts are uneven: 2, 4, 5, 7, 9, 10, 12, 17, 24 frames (deciles).

## The version the user called "very ai" (nowhere_to_land round 2), same scene
| | human original | round 2 |
|---|---|---|
| properties moving at once, median / max | 5 / 9 | 15 / 28 |
| keys per property, median | 2 | 63 |
| properties with 4+ quick direction changes | 0 | 14 |

Mistake to remember: after "stiff" I set "0 % still frames" as the goal. That number rewards wobble. It is not a goal any more.

## Outside sources
- github.com/b-editor/beutl issue 5641 (a motion skill for agents; its numbers are proposals): same ease, distance and stagger on everything is the anti-pattern; visible overshoot on 1 or 2 hero moments per film; hold before a payoff.
- github.com/kylezantos/design-motion-principles README: AI tells = pulsing, blur on every entrance, stagger-spam, bouncy springs, uniform fades, `scale(0)` starts, decorative animation by default.
- github.com/LottieFiles/motion-design-skill (MIT): at most a third of the elements active at once; stillness after a resolution; ambient at most 20 % of the main motion; children lag 50 to 150 ms.
- Double Fine on Raz's jump: launch, float and fall tuned as separate phases.
- NASA study covered by Scientific American: Apollo hopping came partly from stiff suits, so a stiff torso is plausible.

## Limits of the check
`gen.motion` reads keys, so it can't see movement inside prop clips (letters, puppets) or expressions (`wiggle`). Its limits come from one project; re-run `--profile` on each new bought set and adjust. PASS means "no tells found", not "looks good": the eye pass decides.

## Verdicts
- 23 Dec, nowhere_to_land round 1 (rigid cutouts, dead holds): "It feels very stiff".
- 23 Dec, round 2 (sine wobble and springs on everything): "The movement looks very ai".
- 23 Dec, round 3 (2-key moves that stop dead): "There's no smoothness... weird stops, add micro movement after a movement". Measured: after "TO" landed the picture fell to 8 % of its normal movement for 5 frames; the human scene's quietest 5 frames are 24 %. Round 4 adds the settle (21 %). The check now has "quietest moment / normal", and moves slower than 1.2 % of their range per frame count as settling, not as busy. With that count the human scenes have at most 3 things moving (median), so the limit is 4.
- 23 Dec, round 4 (micro movement, overlapping settles, motion blur): "This looks good". This is the reference for what passes: quietest moment 27 %, 4 things at once, 0 wobbles.
- 24 Dec, parcel_loop (a drawn-on thread ties a card with a bow, the card flies out): "Looks kinda meh and still kinda aiiey", although `gen.motion` passed. Our own reading of why: the first idea anyone would have (line draws itself), tiny and in a corner while the frame rests, a rigid rectangle on a smooth curve, two gimmicks in one ending. Tried next: one full-frame physical move, simulated bending paper (`gen/runs/send_it_loop`). Verdict: see the next line.
- 24 Dec, send_it_loop (cards ripped off the wall as simulated paper, full frame): "Yea looks good". Method: `reference/simulate.md`.
