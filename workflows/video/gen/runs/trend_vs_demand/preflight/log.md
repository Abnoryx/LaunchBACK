# Preflight log

- **pass 1a (23 Dec, 6 of 7 scenes; s03 = original as placeholder, still rendering):** auto FAIL, all flags read by eye.
  - `cuts` at 52/54, 76, 438, 520, 644, 800: the ref is 15 fps, ours 30, same moves 1-2 frames apart. Benign.
  - `cuts` at 149/154, 164/170, 188 (s02): the house ease quad_out starts moves faster than the original's slow-start curves, so VIEWS/LIKES/SHARES arrive about 0.2-0.5 s earlier. Re-check against the VO take (cards must not land before their word).
  - `pop` 410 (s04): nothing visible.
  - Eye: Kellar's black hat vanished on the black sky (s06) -> lifted to brown-grey, s06 re-rendered.
  - Kept on purpose: ASKED? stands in front of the clown (behind him the middle letters are unreadable). The booth is empty for one frame, as in the original (two frames).
- **still to do for pass 1:** s03 strips, then pass 2 (s03 + s06 changed).
- **pass 2 (23 Dec, first whole reel, all 7 scenes; s03 scaled from its 540p render):** auto FAIL, all 7 strips, cuts and flags read by eye: nothing to fix.
  - `cuts`: 3 found against 11 in pass 1a. Not a lost cut: the threshold is 8x the median frame change, and the real s03 (30 fps motion) raises the median over the placeholder's (held 15 fps frames). The change still peaks on the scene boundaries 222, 438 and 578. The other listed frames are inside moves, 15 vs 30 fps stepping.
  - `cuts` 154/170/188: s02 quad_out timing, as in pass 1a. STILL OPEN until the VO take: cards must not land before their word.
  - `pop` 410 (s04): frames 408-412 side by side, nothing visible.
  - s03: cards-in-frame handoff, FOR ONE POST inside the circle, eye zoom, portrait and chains good (220-337). s06 hat good.
- **pass 3 (23 Dec, whole reel from the 540p files, s04 changed):** all 7 strips, cuts and flags read: nothing to fix. THE WAVE PASSES whole in front of the cloud and clear of the globe. `pop` 410: frames 406-413 side by side show no jump -> qc_allow.json. `cuts` as in pass 2. Open: s02 card timing against the VO.
- **pass 4 (23 Dec, whole reel with sound, s01/02/04/05 re-timed to VO take 2):** all 7 strips, cuts and flags read by eye: nothing to fix, so this is the last pass. Auto FAIL only from `cuts` (15 vs 30 fps stepping, as in pass 3) and `pop` 410 (allowed, seen in pass 3). VIEWS / LIKES / SHARES, THE WAVE PASSES and SAME QUESTION now land with the voice.
  - gen.qc PASS, 0 failures. Warning: SAME QUESTION 2.6:1 at 16.93 s = the arm sweeping over the label, after it has rested in the clear for frames 495-504.
