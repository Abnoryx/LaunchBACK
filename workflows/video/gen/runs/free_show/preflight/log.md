# Preflight (270 px, 30 fps, no original to compare with: every picture is ours)
- Pass 1 (26 Dec): auto PASS. Eye pass found and fixed: s02 wall was mostly one painting; double picture on the frame of each camera cut inside s05, s06, s17 (camera now switches between two shutters); s06 looked empty (pots now pull paint strokes open); s11 first word cut at the top; s12 "He" cut at the left; s16 looked like the poster scene of forty_hours_sells (now painted canvases). Samples 2 to 4, whips showed echoes.
- Pass 2 (26 Dec): auto PASS. Fixed: first frame of ten scenes was a double picture (no camera before 0 s); lens blur off in s09.
- Side by side with forty_hours_sells: only the poster scene looked alike, redone.
- Blind test (one fresh Opus advisor, stills only): gave the story back right, incl. who it is for. Its complaints, all fixed: s06 bars looked like sliders and showed nothing (now weekly paintings + hearts), s16 showed no class (now the class plan lands on the empty easel), s15 read as a wall (boards turned, mat with fringes, bigger prints), s07 patch too faint, s12 words too small, s04 half-painted canvases looked like pictures that didn't load.
- Pass 3 (26 Dec): auto PASS, eye pass over all frames strips and cuts: nothing to fix. One repeated frame at 16.97 s sits between two moves in s06. 480p render started.

# Preflight v2 (27 Dec): the set's own scenes with our real pictures and blue light. Look test on s01, s12, s09, s16 only
`--ref` is the reel the set came from, cut to the same scenes. 270 px, 30 fps, 4 samples.
- Pass 1: s12 auto PASS, book title too faint on the painting (now a plain cream cover top). s09 FAIL, 5 pops: our faces changed one at a time, the original flips all at once (now the same frames). s16 auto PASS, but its tiles stood still where the original's flip and move (now ten paintings on the original's flip frames, a real TV, bigger THEM / MAKE / CLASS words).
- Pass 2: s12 auto PASS and eye pass clean, nothing to fix. s09 flips now line up with the original by eye; the check still flags those flips as pops because ours are in colour. Found: the original ends on a crowd of small faces, ours stayed on big ones (now splits into 16 at the same frame).
- Pass 1 (s01): eye pass, red underline was as long as the old "Just to sell" (now as long as "for free."). 2 pops at frames 62 and 66 are the set's own picture flipping edge-on, same frames, allowed.
- Pass 3 (s09): crowd split was one flip late (fixed, last 8 frames redrawn). Every flip compared frame by frame with the original: same frames. The 5 pops at 9 to 18 are those flips, allowed. Clean.
- Pitfall: a test copy of the picture script overwrote two finished backgrounds with half-done ones (blue board went grey). Caught by comparing a still with the last pass. All pictures are now rebuilt from scratch and match.
- Pass 2 (s01, second half redrawn after the underline fix): auto PASS, clean, blue matches pass 1.
- Pass 2 (s16): auto PASS, eye pass: one snowy painting vanished on the pale paper (swapped for a haystack at sunset). Pass 3, those frames redrawn: clean.
- All four clean on 27 Dec, 480p started after that.

## The other nine scenes (27 Dec, after the okay on the look)
- Motion check: 8th reel PASS on all nine. Inside the scenes, s02, s04, s05 and s17 are flagged exactly like the untouched template (same movement, not ours).
- Pass 1: s08, s15, s11 auto PASS. s07 flagged for one extra cut at frame 53: that is the set's own white line-art handoff, visible now because our background is pale blue, allowed. s04 auto PASS, but by eye the captions were half as long as the set's and "your page." was too small (both fixed). The film edge on s04, s07 and s08 still had the film maker's name (now launch.back). s15 was too dark, then washed out (deeper blue curve).
- Pass 1, rest: s02 auto PASS, eye pass clean, matches the original move for move. s05 auto PASS, but "Your free posts" had been shrunk to fit its box and was hard to read (back to the set's size). s06: 3 pops at frames 3, 4 and 45 are the set's own balls splitting, same frames, allowed; by eye the words left a gap, the wall was murky and the balls were flat (bigger letters, bluer wall, the set's own ball shading in our colours). s17 flagged "black" for 0.23 s: pure screen blue is almost black to the eye (all blues moved to #1F5EFF's hue), small pill ran to the frame edge (now hugs its words). s15 picture still murky (more contrast, own colours kept).
- Pitfall: swapping green for pure blue makes everything darker, because blue counts for a tenth of brightness. Lift the green part to about 0.37 of the blue.
- Pitfall: on the pale balls the Fill effect is switched off, so recolouring it does nothing. Recolour the shape's own gradient.
- Pass 2: s08, s07 (frame 53 allowed, see above), s04 and s06 clean, nothing to fix. s15 auto PASS but still murky, regraded. s05 words fixed, but its glow was half as bright as the set's (raised). s17 flagged "black" again at 2.7 s: background lifted from near black to deep navy.
- Pass 3: s15 and s05 auto PASS, eye pass clean.
- Pass 3: s17 auto PASS, eye pass clean.
- Whole reel, all 13 scenes in our order next to the original cut the same way: every handoff falls on the same frame. The check lists cuts at 126, 166, 205 to 237: those are the hard cut into s12, the zoom inside s12 and the s09 face flips, all present in ours on the same frame, only softer because our pictures are in colour (looked at one by one). Found: in s11 "more," touched "they want" (moved clear), s11 goes round again.
- s11 again: auto PASS (steady left-edge band is the set's own frame), eye pass clean, nothing touches. All 13 clean on 27 Dec, 480p started.
480p whole reel without voice (27 Dec): 849 frames, 28.3 s, gen.qc PASS (0 failures; pops at 66, 207-216 allowed with reasons). Layout check skipped by the tool (no work/manifest.json in this run). Voice checks and virality check wait for the take. Edit Lab built, tests passed twice, registered.
Pitfall: the Edit Lab tests time out while a render uses all cores. Run them after the render.
1080p final (27 Dec): local CPU, 28 parts, --samples 4, 3 at a time, 1 h 30 min (s01, s02, s06 about 40 s a frame). 849 frames, SSIM 0.989 to the approved 480p, gen.qc --final PASS, -14.4 LUFS, peak -2.0. Kaggle GPU sat queued the whole time.
