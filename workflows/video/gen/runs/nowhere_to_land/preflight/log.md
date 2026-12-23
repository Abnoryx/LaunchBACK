# Preflight log (270 px, every frame, no original to compare with: the checker only warns)
- Pass 1: checker PASS. Eye pass, 4 findings, all fixed in build.py: "TO" covered "NOWHERE" while the camera settled; "LAND" came in at double size and cropped; the flag covered the globe's ring words (globe now rises above the flag); label scraps hung at the right edge on the swing back.
- Pass 2 (frames 100-119 and 130-239 re-rendered): checker PASS. Eye pass on every changed frame plus the whole-video strips: clean, nothing changed. 540p started.
## Round 2 (drafts without motion blur, every frame)
- Pass 1 (270 px): 0 % dead frames. Fixed: NOWHERE over THEY'VE GOT, helmet over the label's first letter, caption shadow ahead of its letters, faint dust, landers cropped at the right.
- Pass 2 (480 px): fixes hold. Two leftovers fixed and checked on 8 frames: NOWHERE touching the label above for 3 frames, THEY'VE GOT too close to the right edge.
- Last pass = the blurred 480p itself, before it is sent.
## Round 3 (480p drafts without motion blur, every 2nd frame)
- Pass 1: `gen.motion` PASS, loop step 4.9 against 4.7 and 6.3 next to it. Fixed: TO crossing NOWHERE, falling astronauts crossing the globe's words.
- Pass 2: the changed frames are clean. The blurred 480p gets the last full look before it is sent.
## Round 4 (480p draft without motion blur)
- Pass 1: no dead stop left (quietest 21 % of normal, was 8 %). Fixed: the word ring started turning at full speed.
- Pass 2: `gen.motion` PASS with video; changed frames clean, loop step 2.9 against 2.8 and 4.0 next to it. The blurred 480p gets the last full look.
- Pass 3 (blurred 480p, every 2nd frame): clean, nothing to fix. `gen.motion` PASS, quietest 27 % of normal, loop step 3.1 against 2.5 and 3.0 next to it, -14.1 LUFS, peak -2.5 dBFS. Sent.
