# Simulate it instead of keying it
For things that bend, flap or tumble: paper, cards, cloth, flags. Approved once: `send_it_loop`, 24 Dec ("Yea looks good"); the keyed version of the same ending was "meh and still kinda aiiey". Not tried on anything else yet.

## Use it when
- The hero is a soft or light thing and the line gives it a push ("send it", "gone", "dropped").
- Not for text, UI, characters or camera: those stay keyed.

## Before building: is the idea good enough?
1. Not the first idea anyone would have (a line that draws itself, a gift bow).
2. It takes the whole frame, not a corner while the rest stands still.
3. One idea per ending. Delete the older gimmick, don't stack a second one on it.
4. The words say it: "we'll send it" -> the cards get sent.

## How (copy `workflows/video/gen/runs/send_it_loop`)
| Step | File | Note |
|---|---|---|
| Who leaves when | `sheets.json` | uneven release frames, a different corner each, aim points close to the lens so they cross the frame |
| Physics | `sim.py` | points held by distance and bending limits, wind, and a pull on the whole sheet; without the pull they fly off sideways |
| Drawing | `page.html`, `sheets.mjs` | the scene's own camera, light from one side, 32 blur samples. Check that the front of the sheet faces us |
| Scene underneath | `build.py` | an empty place on the wall under each thing that leaves, below the words |
| Put together | `finish.sh` | sheets on top, colours BT.601 -> BT.709 |

A cut can hide where the sheets cover the lens: measure the cover per frame, cut on the fullest one (99.9 % there).

## Check
- `gen.motion` on the scene file does NOT see the sheets. Only its `--video` part does (contrast, quietest moment, frozen). A PASS says nothing about the paper: look at every frame of the move.
- Print the mean brightness per frame: one sheet flashed the whole frame white for one frame and had to go.
