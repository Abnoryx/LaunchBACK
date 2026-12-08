# /gen build, audio, final (flow steps E–F in detail)

## Creative direction (the Michelin way; for brief.md)
One-line concept; visual spine = 2 recurring props + 1 motif (LaunchBack arrow), they meet at the turn, the end pays off into the logo sting. Kinetic type is the hero (most watch muted), phone-first big type, safe margins. The template's own pacing and look stay; we change words, props, colours.

## Build each scene
- Run `python3 -m extract.aep_template apply <shot_NN.json> <params.json> <out.json>`. Params:
  - `texts`: every layer showing the same original string gets the same new text.
  - `accent`: red.
  - `ease`: from `gen/config.json`, currently `quad_out`.
  - `footage`: the swaps (see `assets.md`).
- **Content-fit is automatic.** Holders hug the words, followers move, and free words copy-fit.
  - A `WARNING ... too long for this box` means shorten that slot's words.
  - `"fit": false` is for comparison only.
  - Run-level `HOLDERS` lists are no longer needed.
- **3D-camera scenes:** font size doesn't predict screen width, so check stills and size by hand.
- **White words on a bright photo:** dim the photo, or move it low so the words sit on the dark top.
- Render every scene over its FULL window, in the original order, with no extra effects and no texture or blend passes.
- **A still standing in for moving footage** gets a slow push-in so the shot never freezes.
- **Pop-in check:** anything that jumps in one frame in ours but not in the original is a bug.
- `gen/slots.py` writes `scene_starts.json`, which `gen.vo_plan` needs.

## Render
| What | Where | Command |
|---|---|---|
| Up to 6 scenes, 540p | local CPU (~15 min) | `python3 -m extract.rescene_batch … --local --only …`, or the engine directly |
| Preview v1/v2 | Kaggle | `python3 -m kgl.render <project> <out.mp4> <comp> --extra "--samples 1 --preview 540" --shots shots.json [--only s01,s06] --name render-<run> [--max-wait 20]` |
| Final | Kaggle | `python3 -m kgl.render_multi` (set `KGL_NAME=render-<run>`; ~1.5 h for 17 scenes) |
| Final backup (ALWAYS, same time) | local CPU | `python3 gen/runs/michelin_gen/render_local.py <run>/work/manifest.json <run>/cpu_final 2 <scenes>`; scenes that share a video slot id (SWAP_N) last, one at a time. Use whichever finishes first and is complete. User rule 2026-12-08: 'run on Kaggle as well as CPU for backup'. |

- `--max-wait N`: when the queue runs past N minutes, stop waiting and collect later with `python3 -m kgl.fetch <name> <out>`.
- Give each run its own `--name` so parallel chats never overwrite each other.
- **Stitch:** `stitch.py <dir> <out> 1080:1920`. Its default is 540:960, so always pass the size. Then ffprobe it before calling it 1080p.
- **Encode finals** with `-movflags +faststart` and BT.709 colour tags.

## Audio, in this order
1. **VO placement:** `python3 -m gen.vo_plan words.json script_scenes.json scene_starts.json placement.json`.
   - Each line starts as its scene comes in.
   - The take is cut only where it already breathes.
   - Then run `python3 gen/vo_place.py <vo> placement.json vo_placed.wav <dur>`.
   - Video timing never changes: no time-warp. No pauses inside a sentence. No word-sized chops. Sentence gaps stay around 1 s.
2. **SFX:** the user's EarnEdits pack is in git at `workflows/video/library/sfx/EarnEdits-SFX Pack/` (user, 8 Dec: saved so no chat asks for the zip again). In the cue sheet set `"dir": "../../../library/sfx"` and `f` as `EarnEdits-SFX Pack/<folder>/<file>.mp3`. Never ask for the zip.
   - Write the cue sheet `sfx_cues.json`, then run `python3 gen/sfx_mix.py sfx_cues.json vo_placed.wav mix.wav <dur>`.
   - Whooshes land on cuts (`peak:true`). Hits go on slams. Clicks or marimba go on reveals. Ticks go under clocks.
   - Levels: −14 to −26 dB.
   - Synthesized SFX were rejected.
3. **Music:** a subtle original instrumental (Higgsfield `elevenlabs_music_v2_5`, force_instrumental, ~11 credits for 2 takes).
   - In the cue sheet as `music` at −36 dB RMS, with a 6 dB duck under the voice.
   - Epidemic Sound is blocked here.
4. **Master:** `python3 -m gen.master mix.wav mix_m.wav`. It targets −14 LUFS with a true peak at least 1 dB under 0.
   - Don't use one-pass `loudnorm`: it undershot to −16.5 LUFS.
5. Mux the audio onto the video.

## Voice
- **Generate:** `python3 -m gen.voice <script.txt> <run>`.
  - It checks the ElevenLabs plan first. On the free plan, or with too few characters left, it stops.
  - Then ask the user to record the script in the ElevenLabs studio.
- **User's take:** `python3 -m gen.voice align <take.mp3> <script.txt> <run>/words.json`.
  - A high loss means the take doesn't match the script. Tell the user; don't guess.
- If the build changed any on-screen words, update `script_scenes.json` to match **before** the VO is recorded.
- Never time a VO that reads a different text.
