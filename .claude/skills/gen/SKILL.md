---
name: gen
model: opusplan
description: "Turn a full video script into a finished LaunchBack reel: creative direction, shot list from the template library, reused or generated props, voice-over in the user's cloned voice, render, two-pass check, send — the way the Michelin reel was made, and smarter every run. Use whenever the user types /gen with a script, pastes a script and asks for a video/reel/short, or asks to make a video from a script — even if they don't say 'gen'."
---

## Always land on main
**All pushes go to `main` unless the user says otherwise (user rule, 2026-12-01).** Everything this skill produces or changes (code, runs, learnings, library entries, renders, skill edits) must be
committed and pushed to `main` — not left on a side branch. Merge any work from other branches into `main` as well.

# /gen — script in, finished reel out, better every run

Everything lives in `workflows/video/` (`gen/` = this skill's code). Follow the repo rules in
`workflows/video/REQUIREMENTS.md` over anything here: one job at a time, check twice before showing, Kaggle for
renders, quote credits first, short status block at the end of every reply, original-touch picks 1/2/3/4/6.

## Models — required
Run /gen with `/model opusplan` (user rule, 2026-12-04) and the **latest Sonnet** (currently `claude-sonnet-5-5`) as the main model; **all creative direction comes from the latest Opus** (currently **Opus 5.5**,
`claude-opus-5-5`) as the creative advisor. If the session isn't on the latest Sonnet, say so and switch before
starting. Consult the advisor (an Opus 5.5 subagent via the Agent tool, `model: opus`, or `/advisor`) at the
creative decision points — don't skip them, and don't hand it the mechanical work:
- §2: sanity-check the beat sheet and any tighter script wording.
- §3: write or critique the concept, visual spine and brief.
- §4: review the shot list before the sign-off table goes to the user.
- §7: when a user note or rejected shot needs a creative read on what to change.
Sonnet does everything else (voice, scoring, assets, build, render, checks, learning). Give the advisor the script,
brief and `gen/LEARNINGS.md` as context; treat its output as advice, the decisions and the files stay Sonnet's.

## The first-try flow (user, 2026-12-01: "gen first try") — follow it in this order, every run
Plan and evidence: `workflows/video/IMPROVEMENTS_2026-12.md`. Two approvals from the user (idea, script) and one before posting;
everything else runs on its own and must pass the gate before the user sees it.
A. **Brief, asked ONCE** (AskUserQuestion; save the answers in `gen/runs/<name>/brief.json`, reuse next time): voice (Jack John via
   the API, or the user records in ElevenLabs), pacing (template's original — default), SFX (EarnEdits pack — default), music bed
   (on — default), posting slot (PostZen best-time / Tue–Thu 12:30 ET).
B. **Ideas from vidIQ — top 5.** Give vidIQ the WHOLE context pack `workflows/video/gen/vidiq_context.md` (mission, ask, context —
   all of it, never a one-line topic): `vidiq_instagram_tiktok_outlier_search` (concept, IG+TikTok, the ICP as audienceQuery: e.g.
   `Culture/Region: US/UK/CA/AU English-speaking; Global: false; Demographics: expert creators 20k-100k followers who teach a skill;`)
   for what's breaking out now (5 credits), plus `vidiq_youtube_video_idea` when a YouTube channel exists. Rank 5 ideas (hook, message,
   evidence, CTA keyword) and show them; **wait for the user to pick one.**
C. **Template first, then the script that fits it.** Pick the group/scenes for the idea (selects preview as before), then
   `python3 -m gen.slots <group> <first>-<last> gen/runs/<name>` -> `slots_brief.md` (per scene: length, word budget at the original
   VO's 2.9 words/s, the on-screen strings in order) + `slots.json` skeleton. Call `vidiq_before_scripts_outlines_and_edits` with the
   request = the context pack's script ASK + the approved idea, sources = the context pack and `slots_brief.md` (kind text), the
   duration as a limit; write the script one line per scene so each line USES its scene's slots; check it with
   `vidiq_before_stating_script_length`. Save `script_scenes.json` ([{scene, line}]) and fill `slots.json` from the lines.
D. **Show the script for approval** in a copyable code block, with ElevenLabs v4 [bracket directions] inline (e.g. [short pause],
   [slightly thoughtful], [confident], [beat]) and delivery notes outside the block. Ask: "record it in ElevenLabs, or shall I generate
   it with Jack John?" — Jack John - Conversational and Upbeat is in the user's ElevenLabs library (`gen/config.json`, eleven_v4):
   `python3 -m gen.voice <script.txt> gen/runs/<name>` (check `/v1/user/subscription` first: free plan = 10k characters/month).
   A take the user records: `python3 -m gen.voice align <take.mp3> <script.txt> gen/runs/<name>/words.json` (ElevenLabs forced
   alignment; a high loss means the take doesn't match the script — say so, don't guess).
E. **Build + place:** build the scenes (content-fit is automatic in `aep_template apply`; a "too long for this box" WARNING means
   shorten that slot's words), then `python3 -m gen.vo_plan words.json script_scenes.json scene_starts.json placement.json` (each line
   starts as its scene comes in, cut only where the take breathes) -> `gen/vo_place.py` -> SFX cue sheet + music (`gen/sfx_mix.py`) ->
   `python3 -m gen.master mix.wav mix_m.wav` (-14 LUFS, true-peak safe) -> mux.
F. **The gate:** `python3 -m gen.qc <reel.mp4> --run gen/runs/<name> --ref <original reel on the same timeline> [--final] --vo
   placement.json --words words.json --script script_scenes.json --caption caption.txt` must PASS before anything is sent: file
   (1080x1920 for finals, 30 fps, audio), loudness, every script word in the take, VO gaps <= 1.4 s, caption numbers said, no new
   freeze/black/pop-in vs the original, text overlaps and Instagram safe zone vs the original, legibility warnings. A flagged moment
   judged to be template design goes in `gen/runs/<name>/qc_allow.json` WITH its reason (shown in every report). Then self-critique:
   look at a frame strip of every scene against its line before sending (the gate's numbers cover motion; eyes cover taste).
G. Send the render + Edit Lab (§6b). Caption from the FINAL script (postzen skill); post as a PostZen draft / scheduled post only after
   the user's yes; say the exact date back ("Wed 9 Dec, 12:30 ET").
Not built yet (say so when it matters): taste model from approved/rejected picks (CLIP previews exist; needs the verdict log first),
pixel-exact overlap lint via engine layer isolation (today: geometry from the fit graph), TransNetV2/OCR/font-ID for /rescene video-only,
a second GPU backend.

## 0. Load what earlier runs learned
Read `REQUIREMENTS.md`, `ROADMAP.md`, `gen/LEARNINGS.md` and `gen/rules.json`. Name the run: `gen/runs/<name>/`; save
the script there as `script.txt`.
**The whole library is approved and auto-included** (user rule): `python3 -m gen.library` lists every shot it finds
(`library/templates/*.py`, `library/catalog.json`, bought .aep scenes in `/home/user/tpl/lib/*/templates`) and every
asset — nothing to register or tag; files added later are picked up on the next run. Then
`python3 -m gen.previews` renders (Kaggle, 540p) only the shots that have no preview yet, exactly as stored, and
describes them with CLIP (`gen.embed`). Ours land in `library/previews/` (commit them); bought scenes in
`/home/user/tpl/previews/` (private, backed up to Kaggle by the script, never git).

## 1. Voice (see the first-try flow, step D)
The voice comes AFTER the script is fitted to the template and approved: Jack John via `python3 -m gen.voice` (ElevenLabs API,
eleven_v4, word timestamps) or the user's own ElevenLabs take, timed with `python3 -m gen.voice align`. ElevenLabs is connected
(key injected by the proxy for api.elevenlabs.io; never ask for it in chat). Higgsfield placeholder voices only if ElevenLabs is down.

## 2. Beat sheet
`python3 -m gen.beats gen/runs/<name>/script.txt [--words gen/runs/<name>/words.json] > gen/runs/<name>/beats.json`
1–5 on-screen words per beat (text = VO), hook first, payoff last. Check the script shape: hook ≤10 words with a
curiosity gap, short setup, 3–5 punchy points, payoff. Suggest tighter wording to the user if it's weak (never rewrite
silently).

## 3. Creative direction (the Michelin way) -> `gen/runs/<name>/brief.md`
- One-line concept; **visual spine**: 2 recurring props that carry the story (e.g. tyre = money, red book = audience)
  + 1 motif (LaunchBack arrow marks); where they meet = the turn; the ending pays them off into the logo sting.
- World flips paper <-> dark every 1–3 shots; ≤3 invert flashes on world flips; camera never still; a new element
  every ≤0.5 s; kinetic type is the hero (most viewers are muted); phone-first big type and safe margins.
- Brand kit (picks): red accent, one font pairing + one caption style, arrow whip transition, logo sting, own finish.
- Brand care: commentary words only — no third-party logos, mascots or marks.

## 4. Pick ONE group, plan its exact scenes -> `gen/runs/<name>/plan.json` + selects video + sign-off
**User rule (2026-11-28): never build two reels in a row from the same source reel's shots.** A reel used by a previous run is blocked for 7 days (`gen/config.json` `group.cooldown_days`); the ledger is `gen/usage.json` (`python3 -m gen.usage` shows it and what is blocked). `gen.groups` skips blocked reels by itself (and warns if you force one; `--ignore-cooldown` only if the user says so). After a run's reel is delivered, record it: `python3 -m gen.usage record <group> <run>`. Reels become available again after a week.
**User rule (2026-11-24): a reel is built from ONE group of scenes, never a mix.** A group = one rescened video (`python3 -m
gen.groups` lists them: `sells`, `gen`, `stop`, `psych` = our rebuild of the Psychology Trick). Use its scenes in order from the start, as many as the script fills (`gen/config.json`
`group.min_scene_use` is only a planner hint); **scenes after the voice-over ends are cut from the end, never filled with made-up captions** (user, 2026-11-28: "if it's not used remove it from the end"), the EXACT shots, in the ORIGINAL order, so the cuts, handoffs and transitions
between scenes come straight from the original video (mixing scenes from different videos gave bad cuts and transitions).
**User rule (2026-12-01): drop an original scene our story doesn't need** ("if a shot or scene from the og is not needed in our recreation
then don't use it, only if you're sure"). If a scene has no line of our script to carry, or would only repeat the beat before or after it,
leave it out (the remaining scenes keep their order and handoffs) and say which and why in the scene table. Only when sure; if in doubt, keep it and ask.
Also cut a creator's own call to action/ad at the end of an original (e.g. Hormozi's "comment EDITORS" tail).
```bash
python3 -m gen.groups gen/runs/<name>/script.txt --out gen/runs/<name>/plan.json     # ranks groups, plans the best (--group G to force)
python3 -m gen.score gen/runs/<name>/plan.json                                       # group rules: one group, >=80% of scenes, original order, the ease
```
Ranking = text capacity vs script words + group runtime vs spoken length + share of scenes too dense to read (> 4 words/s). It is a
heuristic: the planner prints the ranking and the per-scene text allotment (first pass, flags scenes that are too fast to read);
fit the allotment to each scene's original text slots by hand, have the advisor review it, and show the user the group choice.
Only if the group has a real gap (no scene for a needed beat) fall back to `gen.shotlist` for ONE filler scene, and say so.
Between scenes keep the original handoff. If a cut or transition must be ADDED, use only the user's transitions reel set
(`library/transitions/DVR92iPjRIw/`: swipe, mask zoom, shape reveal, match cut, hard cut; difference glitch at most once).
**Ease:** every bezier ease in every scene becomes the ONE graph in `gen/config.json` `ease` (`quad_out` now; named graphs in
`library/style.py` `EASE_GRAPHS`, more to come from the user) so scenes look like one creator's. **No texturising** (user, 2026-11-24:
no texture, blend-mode or displacement passes). Then `python3 -m gen.selects gen/runs/<name>/plan.json` -> `selects.mp4`: the
group's scenes exactly as stored, in order (don't commit it if it holds bought scenes). **Always SEND the selects video to the user** (`SendUserFile`, display render; user, 2026-11-28: "I can't see it" — a path in the repo is not visible to them). Send it with the scene table (scene, seconds,
allotted text) and the brief. **No spend and no build before the user signs off.**

## 5. Assets — REAL first, generated only when no real one exists (user rules 2026-11-25 and 2026-11-28)
**Real-world screenshots and B-roll are mandatory whenever one is available.** The Instagram page, profile, post, phone UI, browser/desktop UI and any footage of a real place, person, food or product must be a REAL image or clip, not an AI-looking recreation (user, 2026-11-28: "even the insta page looked AI, you could have gone and got a real image"). Order of preference for every visible asset: (1) a real screenshot or photo of the actual thing (our own real launch.back Instagram page/posts/profile, real app screens, real product shots: ask the user for or capture these; never fabricate a "screenshot" of a real platform with generated art), (2) real free-licence footage, photos and After Effects/motion assets found online (user, 2026-11-28: "use everything you can find online legally": free-licence/CC0/public-domain/free-to-use-commercially sources; keep licence + credit in `brief.md`) (Wikimedia Commons public-domain/CC0, Unsplash `images.unsplash.com`, user-supplied files; check the licence, keep the credit in the run's `brief.md`), (3) a library asset, (4) only then a generated one. A generated asset is a last resort, and must never imitate a real screenshot or real footage. Fetch real assets EARLY in the run and politely (one request at a time, cache them under `gen/runs/<run>/assets_real/` and `library/assets/`): Wikimedia rate-limits this machine hard (429 on upload.wikimedia.org, even its API) when you search many times; pexels.com/pixabay.com answer 403, mixkit/archive.org do not resolve. If nothing real can be fetched, STOP and ask the user for a clip/screenshot instead of silently falling back to generated art, and list every generated stand-in in the version's notes.

### If Higgsfield is unavailable (user rule, 2026-12-02)
If the Higgsfield subscription has lapsed or the credits are gone, give the user a DETAILED copy-paste prompt per needed asset instead
(subject, style matching the reel, framing, exact size or 9:16, background such as flat magenta for cut-outs, lighting, lens, what to avoid,
file name and which slot it fills), so they can generate it elsewhere and send it back. Same for music. Use vidIQ (fullest context) for posting copy,
titles, hashtags, timing and outlier research.

### Generated assets (only when no real one exists; user rule 2026-11-25)
The scenes of a group come with the original video's assets (wallpapers, photos, B-roll, logos, icons, badges). **Do not leave them as-is, and
never leave a slot empty** (blank slots killed the scene's animation and left nothing to show). For every visible asset that is third-party,
off-topic for the script (a brain in a tyre scene), plain "og stuff", or has no personality, make a NEW one that fits the script's topic:
`gen.shotlist --assets` first (our library: `library/assets/m_*.png` tyre, book, map, toque, pump, cloche, bed, `launchback_mark.png` = the LaunchBack mark lifted from the logo sting; `needle_logo.png` is the creator's "e", NOT ours), otherwise **generate with Higgsfield** (`generate_image`, default `gpt_image_2_6`, ~0.75 credits each; a 5 s video is ~35 credits, so
prefer a generated still animated in our engine over generated video). Tips: stickers/icons on a flat magenta background, keyed out, then a white
die-cut outline; iconic wallpapers/B-roll as 9:16 stills; one consistent look per reel. Quote the total first, keep within the project budget
(hard cap 100 credits), downloads work (host allowed). Fill the exact slots the original animates (footage ids in the scene's template) so the
original animation plays on the new asset. **Handle/brand text:** the user's Instagram handle is `launch.back`: it replaces every creator
watermark/handle (`earnera.co`, post names, profile cards); the LaunchBack mark (`library/assets/launchback_mark.png`) replaces creator logos/avatars (ask the user for the original logo PNG).
UI chrome (notifications, posts, profiles) gets our badges, names and personality, never blank or third-party.

## 6. Build, check, render
Build per scene with `python3 -m extract.aep_template apply <shot_NN.json> <params.json> <out.json>`; params = `texts` (every layer showing the same
original string gets the same new text), `accent` (red), `ease` (`quad_out`, from config), `footage` swaps (blank for third-party imagery: logos,
phones, film stills, people; after swapping video footage run `rm -rf /tmp/engine-cache`, the engine caches video frames by id+time). Render each scene
over its FULL window (never trimmed), keep the original order and handoffs, no extra effects.
**Content-fit is automatic now (2026-11-30):** `extract.aep_template apply` reflows every template from its stored `fit` graph (holders hug the words, morph between word states, followers move, free words copy-fit, screen-limited); a `WARNING ... too long for this box` means shorten the words or pick another template; pass `"fit": false` only to compare. Run-level `HOLDERS` lists (forty_hours_sells) are no longer needed.
**Layout must hold with our words (user, 2026-11-28: 'overlapping stuff', 'holder larger than the stuff inside'):** a replaced word may not
be wider than the word it replaces — `gen/textfit.py` (`fit`) shrinks it to the original's width (paragraph boxes wrap instead). Pills,
bubbles and buttons are resized to the new words, never left at the template's size (`HOLDERS` + `fit_holders` in
`gen/runs/forty_hours_sells/build.py`; things beside the word — a logo, the Follow pill — move with it). 3D-camera scenes: font size can't
predict screen width, so check stills and set the size by hand. White words on a bright swapped photo: dim it, or put the photo low and give the
words the dark top (`bottom` fit). Before sending, run the pop-in check against the original reel's same scenes: anything that jumps in
one frame in ours but not in the original is a bug (e.g. white docs swapped into a card that flips images every few frames read as flicker
-> dark-mode docs). (The older per-shot build below still describes our own code templates.)
`gen/runs/<name>/build.py` in the `scratch/michelin.py` pattern (one template build per shot -> master comp, VO
timings). Strip-check each shot with CPU stills first. Render with `python3 -m gen.render <project.json> <out.mp4>
<comps...>` (backend from `gen/config.json`; today Kaggle, ~15–45 min). Check twice: every 3rd frame + every cut at
full rate (text readable and on screen, props right, transitions clean, nothing static). Fix, re-render. Add VO +
whoosh per cut + own SFX, mix to −14 LUFS. Commit (force-add the render) and send.

## 6a. Voice, SFX, music, final (learned on forty_hours_sells, 2026-11-28..30)
In this order; every step is a user rule in REQUIREMENTS.md.
1. **Script follows the video.** Once the reel is built, rewrite the VO script to say exactly each scene's on-screen words, in on-screen
   order, at about the original template VO's word count per scene (~2.9 words/s; the template's lines are in the group's BREAKDOWN.md §3.1).
   Give the user ONE copy-paste paragraph (for ElevenLabs) plus a per-scene table. They record it themselves; don't time a VO that reads a
   different text (ask instead).
2. **Place the take on the template's ORIGINAL pacing.** Video timing never changes (the user rejected time-warping). Cut the take only at
   its own silences (`silencedetect` + a syllable count per stretch to map stretches to lines; no transcription model is reachable here), put
   each sentence where its scene's words come in (`gen/vo_place.py` + `vo_*_placement.json`; read reveal times from timestamped frame
   strips). Never add pauses inside a sentence or at the ending; never chop lines into word-sized pieces; keep sentence gaps around 1 s.
3. **SFX = the user's EarnEdits pack** (`earnedits-sfx-pack.zip`, unzip into the run's `sfx_pack/`, never commit): cue sheet `sfx_cues.json`
   for `gen/sfx_mix.py` — small whooshes landing on cuts (peak-aligned), a hit on slams, clicks/marimba on word reveals and chat bubbles,
   ticking under clocks, mouse click on button presses, -14..-26 dB. Synthesized SFX were rejected.
4. **Music:** a subtle original instrumental (Higgsfield `elevenlabs_music_v2_5`, force_instrumental, ~11 credits for 2 takes), `music` in
   the cue sheet at -36 dB RMS + 6 dB duck under the voice (= ~10 dB under it in gaps). Epidemic Sound downloads are blocked here.
5. **Master:** `loudnorm=I=-14:TP=-1.5` on the mix, then mux.
6. **Final video:** `build.py final` (samples 4, full res) -> `python3 -m kgl.render_multi` (Kaggle, ~1.5 h for 17 scenes; the CPU is
   ~16x slower at final quality), then `stitch.py <dir> <out> 1080:1920` (its default is 540:960!) and ffprobe the deliverable before
   calling it 1080p. A still photo standing in for moving footage gets a slow push-in so the shot never freezes (`ZOOM` in build.py).
7. Copy to `workflows/video/renders/<run>_1080p.mp4`, send, Edit Lab.

## 6b. EVERY version ships with the Edit Lab (user rule, 2026-11-25/26)

**Mandatory:** the first render AND every later round come with the Edit Lab (the Edit Room page, current shared template in `workflows/video/edit_room/`, full checklist in `edit_room/README.md`) until the user approves the final version. **One lab (artifact) per run**, registered in `edit_room/labs.json` via `edit_room/lab.py`; parallel runs never share a lab, a scratch file or a resolver port/cache (see `edit_room/README.md`). Test it TWICE (`node edit_room/tests/run.cjs`, both runs must pass) before publishing, republish to the same artifact URL, and hand the link over with the render. Don't ask the user to describe scenes in chat, let them point.
Data model: ONE pin store in reel time (`pins/reel`); scene clips are windows onto it; nothing disappears when switching views. Pins on any view are dim ghosts away from their moment. Delete: × on every row, Delete on a change, Reset pins (two taps, undoable).
1. Cut per-scene preview clips + the whole reel, upload them (Artifact `asset:true`), write `edit_room/clips.json`, `python3 gen/runs/<run>/edit_room/build_page.py out.html` (writes room.json, then the SHARED builder `workflows/video/edit_room/build.py` + `template.html`), publish with capabilities `{db:{}, assets:{}, comments:{}}`. The same page serves /rescene (`edit_room/room_from_templates.py`). Layout: scene rail | viewer | inspector (Pins / Words / Project), transport + timeline with scene blocks and pin markers; on a phone the viewer and timeline stay pinned. Keys: Space, ←/→ frame, ⇧ 1 s, [ ] scene, P pin tool, 1/2/3 mode, Del.
2. The page has **pins** on the reel and on every scene clip. Each pin has its own mode (changeable and deletable per pin):
   - **Auto** = selects the thing under the pin (the flying guy, a text card, a badge).
   - **Precise** = exactly the tapped point, no snapping.
   - **Frame** = the whole frame (zoom, colour, pacing).
   Pins are tap-to-select, then act on the selection (action bar): set mode, **Group as one change** (letter A, B…; shared note, dashed link on the video and a span bar on the timeline), Add to an existing change, Ungroup, Delete. Select by checkbox, Shift/Ctrl-click, the Multi toggle (touch), or clicking timeline markers. A change's **+ Pin** keeps adding pins to that change until Done. Pins are draggable (selection moves together); Ctrl/Cmd+Z / Shift+Z undo and redo; G group, U ungroup, N/Shift+N next/previous pin, 1/2/3 mode, Esc clears. Pin mode is explicit (tap = play/pause otherwise); activation is on release and only if the finger didn't travel. Writes carry a client id so a saved-doc echo never overwrites newer local pins. Auto pins morph into the layer's box once resolved. Motion rule for the page: one spring (CSS `linear()`, 2% overshoot) on everything that moves, shapes morph (size/radius) instead of popping, persistent elements updated in place (never rebuilt per frame), our own morphing loader instead of the browser's grey play icon (transparent `poster`), thumbnails load two at a time after the main clip.
   A pin dropped within 0.3 s of a cut gets target chips: end of scene N / start of scene N+1 / the cut itself (transition). Reel pins are mapped to a scene by the running total of scene durations (`DATA.cuts`).
3. When the user says "apply my edits": read `pins/*` and `scenes/*` with ArtifactData (out_dir), then `python3 edit_room/resolve_pins.py <dir> --run gen/runs/<run> --out resolved.json`. Auto pins are resolved exactly, not guessed: the engine's serve mode shows ONE layer at a time (`setOnly`, cameras and parents stay on), the top-most layer with alpha at the pin pixel wins, recursing into precomps; full-frame backdrops (>80% coverage) are skipped. Output per pin: layer chain, bbox, and the text slot / footage swap it belongs to (so the fix goes to `slots.json` / SWAP in build.py). Takes ~15 s per scene with Auto pins; Frame pins cost nothing.
4. Apply the edits, re-render ONLY scenes that have a pin or changed words, re-stitch, republish. Write `resolved:{label,bbox}` back to each pin doc (ArtifactData update) so the page shows the box.
5. Limits: Auto sees the project's layers, not baked pixels — a pin on baked footage returns "nothing owns this pixel" and is treated as Precise. The adjustment-layer shake is off during hit-testing, so boxes can be a few px off in shaky scenes. Optional pixel fallback (not built): SAM 2 on the rendered frame.
Kill the engine with `kill`, not `terminate` (it ignores SIGTERM and hangs the wait).

## 7. Learn — automatic, EVERY run (don't skip, don't wait to be asked)
Learning works through the user's notes turning into rules — never through popularity stats (they don't rank shots).
- `python3 -m gen.learn pick <name>` once the plan is built (logs the picks in the run).
- Every user note: `python3 -m gen.learn note <name> "<note verbatim>" "<what I changed>"`; when it can be checked
  automatically add `--rule "<python expr over s, a shot dict>" --why "<rule>"` (e.g. `--rule "s.get('text_px',99)<80"
  --why "text too small on phone"`) so `gen.score` catches it next time.
- Verdicts: `python3 -m gen.learn shot <name> <template> approved|rejected`, then `outcome <name> approved|rejected`
  (logged in the run; `gen.check` keeps approved plans passing).
- Before keeping any change to /gen itself: `python3 -m gen.check` (all past approved plans must still pass).
- New shots/props: just put the file in the library — the next run finds it, renders its preview and describes it.
- Commit + push `gen/runs/<name>/`, new `library/previews/`, and the updated rules and learnings.

## 8. Post (once the user says so)
Use the `postzen` skill: caption written for the user's ICP (`.claude/skills/postzen/icp.md`) as one copy-paste block, 3-5 niche hashtags,
time from PostZen best-time or Tue-Thu 12:30 pm ET. "Wednesday" means the date the user means: when it's ambiguous ("Wednesday" said
on a Monday), say the exact date back before scheduling. Upload via `POST /v1/media/presign` + PUT, create with `scheduledFor` (ISO with
offset) + `settings.postType: reel`, report the post id and status from the API, log it in `gen/runs/<run>/posted.md`, then
`python3 -m gen.usage record <group> <run>`.

## Not built yet (say so when relevant)
Taste model, engine-isolated overlap lint, render backends other than Kaggle/local CPU (see the first-try flow).
