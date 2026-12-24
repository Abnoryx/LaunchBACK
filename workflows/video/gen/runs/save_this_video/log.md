# save_this_video: No Upfront Payment s09 with ONE change (user, 24 Dec: "I meant keep everything the same just do what I said")
The change: the phone no longer slides off to the left; it twists into landscape and the last text ("to always Remember") lands on its screen.
- Same: green look, texts, fonts, letter animation and their times, phone, bookmark, first 0.7 s, length (2.24 s, 25 fps), the reel's own audio.
- Needed by the change: "Save this video" stays (it used to leave with the slide), the old screen picture dims behind the words, the bookmark turns upright and moves over.
- The original JSON is only read. Order: `build.py`, `gen.motion --comp "save the video"`, `shots.sh` (look), `render.sh`, `finish.sh`.
- `finish.sh` = the set's finishing pass (grunge, smoke, vignette, grain, reel audio); textures from `lib/noupfront/batch/final/tex.py`. Checked against the saved clip on two untouched frames.
- Speed: the engine loads every file the project lists. Leaving out unused footage and hidden layers took a still from over 2 minutes to about 20 s.
- **Lesson:** the first answer to this ask was `saved_to_start` (new line, new colours, new ending). Rejected. A single instruction about a scene means that change only.
- The phone's own video is the slow part: `inner.sh` renders it once (`build.py ... <out> inner` then uses the clip). Same picture, frame time from about 150 s to under a minute with blur.
- **Sent 24 Dec, 480p:** 56 frames, 8 blur samples, `gen.motion` PASS with the video (no frozen frames), -14.4 LUFS, peak -1.9 dBFS. Waiting for the verdict.
