# What the Monkey & Jar run taught us (proposed, not yet in main's rules)

Run: `gen/runs/monkey_jar/`, Hormozi group, 30 Nov – 1 Dec 2026. Each item says what happened, then the proposed rule or fix.
Items marked **[done]** are already in the code on main; the rest wait for your OK.

## 1. Script and voice
- **Script cut to a reel's pacing works.** I mapped every line of your script onto one Hormozi scene and its cut. 105 words over about 37 s
  (≈2.8 words/s) fit the 13 scenes. Your ElevenLabs read landed at 39.6 s against the reel's 39.2 s.
  → Proposed: /gen step 2 always writes `script_<reel>.md`: a time table (scene, cut type, line, on-screen words), a list of what changed from
  your draft, and reading notes.
- **VO scripts in a copyable block, with ElevenLabs v4 [bracket] tags.** **[done]**: REQUIREMENTS.md and memory.
- **Word timings for your own VO:** ElevenLabs speech-to-text (`/v1/speech-to-text`, `scribe_v1`, word timestamps) works through the
  connected key. It also catches tags like [sighs].
  → Proposed: add to `gen/voice.py` as `--align <vo.mp3>` so a VO you send gets `words.json` + `vo_lines.json` automatically.
- **Your read drifts behind the reel's cuts** (up to about 3 s by the end), because the reel's on-screen text runs ahead of the speech.
  → Proposed: cut the VO per line and place each line on the scene that shows its words (`mix.py STARTS`), with gaps of at least 0.2 s.
  This keeps the scenes at full length and in their original order. Downside: the breath before a line is dropped (here the [sighs]).

## 2. Assets: real-first works if we fetch through Kaggle
- From this machine, Wikimedia answers 429, Unsplash 403, and rawpixel, stocksnap and wordpress don't connect.
  **Openverse (`api.openverse.org`) search works** and returns licence, creator and source page.
- **A Kaggle CPU job downloads anything** (≈2–3 min): `kgl/jobs/url_fetch.py` **[done]** takes direct URLs plus Commons searches, filtered to
  free licences, and writes `fetched.json` with credits.
  → Proposed: make this the standard /gen §5 path. Search on Openverse here, fetch through Kaggle, and write credits to `assets_real/CREDITS.md`.
- **Conform every replacement to the original footage's exact size and length** (cover-crop; loop the video to the original duration), then
  swap it by footage id. The original animation then plays unchanged on the new asset (`make_assets.py`).
- **Cut-outs:** key the object off a plain studio background and place it inside the original PNG's visible box (the coin stack replaced
  bitcoin; the glass jar replaced the wine bottle). Crop tight before keying, or highlights leave a box.
- **Logos and app icons:** take the original icon grid's shapes and fill them with red tiles carrying a white LaunchBack mark. A red mark on a
  red tile is invisible.
- **Still missing (needs you):** a real screenshot of the launch.back Instagram profile and posts. Real monkey photos stand in for them in v1.

## 3. Engine and template bugs found
- **[done] Keyers kept their key colour through the accent swap.** `extract.aep_template apply` recoloured Keylight's green-screen colour
  to red, so the play-button clip showed as a green box. Keyers are now skipped.
- **Color Balance (HLS) hue shifts break under the accent swap.** The original turns teal into green with −50°; on our red the same shift
  gives magenta. Fixed per run in `build.py` (hue set to 0).
  → Proposed: move this into `aep_template apply` (a hue shift on a layer whose colours were swapped becomes 0).
- **The reverted WIP engine fixes (commit dd280e1) do work for Hormozi s07, s08, s10 and s11.** On the current engine those scenes render as
  a flat grey-green; with the fixes they show the fire glow and hands, the grid paper with big type, and the video plates.
  I used them only from a side copy (`/tmp/claude-0/wip/engine`) for those 4 scenes.
  → Proposed: in the new chat, run the Sells/Stop/Gen regression renders with dd280e1. If they hold, merge it into the engine for good.
- **Short word slots overflow.** The tweet's per-word layers ("“Alex", "Hormozi”", "once", "said") don't reflow, so longer words overlap
  ("Notstuck." also). → Proposed: `gen.score` flags a slot whose new text is more than about 1.3× the original's length; put a whole
  phrase in the first slot and blank the rest when they don't fit.
- **The 3D model layer (GLB wine bottle) can't be swapped like footage:** turn it off and let the 2D swap carry the beat.

## 4. Group / reel rules
- **The Hormozi reel ends with the creator's ad** ("comment EDITORS, we will send you the AEP file", ≈35.4–39.2 s).
  → Proposed: per-group "end before" times in the catalog, so /gen never renders a creator's call to action. Our logo sting replaces it.
- **The logo sting** is still cut from `renders/michelin_v2_quad_1080p.mp4` (50.95–54.7 s) because the logo PNGs aren't in git.
  → Needs you: send the logo PNG once so `logo_reveal` can render it properly.

## 5. Sound
- **Music:** Higgsfield ElevenLabs Music v2.5 makes a 40 s royalty-free instrumental for 5.82 credits (vidIQ needs credits we don't
  have). Prompt: dark minimal hip-hop, 95 BPM, ends on a hit.
- **SFX:** the Hormozi zip carries a full SFX project (`sfx earnera 10th reel (converted).aep/sfx/`: woosh, low hit, kaching, typing, paper,
  stamp, glitch). Used for a whoosh on each cut plus beats on the slams.
- **Mix:** VO lines placed per scene, music −14 dB with −9 dB ducking under the voice, SFX at −8 to −18 dB, loudnorm to −14 LUFS
  (tested at −14.3) (`mix.py`).
  → Proposed: make `mix.py` a shared `gen/mix.py` that takes a cue list.

## 6. Infrastructure
- **The container runs out of memory with 2–3 engine renders in parallel** (exit 137, restarted twice tonight; Hormozi's fire/particle scene
  is the heaviest, ≈15 s/frame). → Proposed: local renders run **one at a time**. Commit after every step, because a restart loses running
  jobs but keeps files.
- **`npm ci` works here; `pip install py_aep` was refused** by the auto-mode check. → Proposed: add both to the environment's setup script
  so new chats have them.
- **Private Hormozi files:** the library chat backed up `lib/hormozi` (dump and templates) to Kaggle. The harvested `assets/` folder is not in the
  backup (562 MB): rebuild it with `extract.aep_harvest` from the zip in `/home/user/tpl/hz/` (from the `mega-fetch` kernel output).
  → Proposed: include `lib/<reel>/assets` in `kgl.tpl_backup`, or make restore re-harvest automatically.
- **`rescene_batch --until N`** **[done]**: stop after a stage (e.g. 7 = templates only, no render).

## 7. Open for v2 (after you see v1)
- s03: the journal list's two overlapping text copies read "grabshe rice". Shorten the line or blank the second copy.
- s05: the Instagram post's photo area renders dark. Check the lyrics comp inside it.
- The real launch.back profile screenshot and the logo PNG (see above).
