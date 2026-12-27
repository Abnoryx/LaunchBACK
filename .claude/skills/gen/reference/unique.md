# Reusing a template set: same scenes, new pictures and light

User rule (Sun 27 Dec 2026, replaces the 26 Dec version of this file): "Bro not replace everything else / Just replace the assets and bg or lighting In a way that it looks different / It does not look good rn it looks very airy generated". Asked if the rule in the repo should change to that: "Yes change it".
It still answers his 26 Dec ask: "always when reusing a video make it look unique using the skills so it doesn't look repeated".

**When:** every time a set is used that any earlier reel of ours used, also after its 30 days of rest. The rest rule stays. Do it without being asked.

**The bar:** put the new scene next to the old one, sound off. Anyone can tell it's the same scene from the same set. Nobody would think it's the same video.

## What stays and what changes
| Stays | Changes |
|---|---|
| The scenes themselves: layout, where the words sit, the type | **The pictures and props:** real photos, scans or footage that fit the new script, in the same slots |
| What the props do (pinned, slides in, flies past) | **The background or the lighting:** a new main colour and light, the same one through the whole reel |
| Camera moves, scene lengths, cuts, ease | The words (always ours) |

Don't build new scenes. Don't add a new "world", new action or new props the set doesn't have. A scene that can't say its line even with new pictures: swap it for another scene of the same set, or refit it (`../../motion/reference/refit.md`), and say so.

## Pictures: real, never drawn
- Order in `assets.md`. Never code-drawn or AI-looking pictures: that is what got preview 1 of free_show rejected.
- Same kind of thing in the same slot: a wall of faces stays a wall of faces, a book stays a book.
- Free sources that worked: Art Institute of Chicago API (public-domain paintings, `api.artic.edu`, CC0), Wikimedia Commons single files (CC0; throttles fast). Note title, maker and licence in the run's brief.md.
- Take out the set's own brand names and filler text (film-frame print, mat logo, newspaper filler that can be read).

## How, in order
1. Open a frame sheet of the original set and of every reel of ours that used it.
2. Pick the new light and main colour, different from both. Red stays for the marks and key words.
3. Swap the pictures slot by slot (copy the slot sizes: `forty_hours_sells/build.py`, `free_show/build_v2.py`).
4. Render 3 to 4 key scenes and show them next to the old reel. Build the rest only after the user's okay.

## Check before the user sees it
- Side by side with the old reel, scene by scene: same scene, different pictures and light. Two yes.
- Does any picture look drawn or generated? Replace it.
- Words still readable on the new pictures; nothing collides or crops that didn't before.
- Preflight runs with `--ref` (the set's preview of the same scene), so cuts, pops and movement are compared with the original.
