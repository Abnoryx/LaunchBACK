# link_loop: Brands Are Beliefs s17 with one twist, loops (user, 24 Dec: "Add a randomotion twist to it like make it loop using the skill")
- Read as: one surprise movement that makes the scene loop. Everything else kept: words, colours, timing, the original's own keys (frames 0-84). Muted, as asked in the message before.
- The twist: page and words spin away like a revolving door; edge-on at frame 96 the camera rig resets unseen; the other side of the page swings in and rises into the original's own first frame. 114 frames, 3.8 s, 30 fps (original 90).
- The site recording runs on by itself across the loop point (second page layer starts 3.8 s later in the timeline).
- Engine: new layer flag `near_clip` (a page that swings past the camera is clipped, not dropped). Only layers that set it are affected.
- Order: `build.py`, `gen.motion --comp "scene 11"`, `render.sh` (samples 1 for the untouched middle, 16 for frames 84-114 and 0-6).
- Still in the scene: "earnedits.com", their card titles, their green. Not for posting before that is swapped.
- Lesson: with motion blur, frame 0 samples a little before 0. Layers must start before 0 or the first frame is half dark (a flash on every loop).
- **Sent 24 Dec, 480p, muted:** 114 frames, `gen.motion` PASS with the video, no brightness jump at the loop point. Waiting for the verdict.
