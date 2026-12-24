# /rescene learnings (read first, append after every run)

Each entry: date, reel, what went wrong or what the user corrected, the fix, and the scorecard change.
Rules here override defaults in the code until they are folded into it.

## Standing rules
- Colours: decode with BT.709 (ingest does). Never sample colours from JPG frame dumps (BT.601 skews greens/reds).
- Cuts: a frame-to-frame histogram jump alone over-fires on snap zooms, invert flashes and letter shuffles inside a
  shot; require the shots either side to differ (window distance >= 0.33). Extra "cuts" inside one AE comp are often
  real visual sub-beats: keep them as sub-shots, don't force-merge.
- Transitions: judge flash/dip/blur against each side's own level, never against a mixed median across the cut.
  Ignore optical flow on the cut frame itself.
- Eases: segment with dynamic programming over library eases (BIC-style penalty), then free-fit only segments that
  stay above noise. Greedy key-finding + merging failed badly (ease accuracy 9-30 %).
- Timing and eases come from tracking + fitting, never from a VLM (Animation2Code: VLMs get timing wrong).

## Log
- 2026-11-20 r1 (first run, ground truth from the AE project; baseline stored in extract/baseline.json):
  cuts recall 1.0, precision 0.61 (extras = S2 sub-beats, S6 invert flashes); transition tags 0.73; camera error
  median 0.28 px (4.5 px on moving frames, p90 5.8 px); zoom 0.2 %. Ease benchmark 100 % @0.3 px, 97 % @1 px,
  89 % @2 px. Runtime: measure 14 s, OCR ~10 min on a busy CPU (shared with a render).
- OCR text: exact-text linking split one word into many tracks (WONDER/VONDER/NONDER misreads) -> link by place +
  fuzzy text, name by the most common reading, treat ~5 px box jitter as noise. 902 -> 578 tracks.
- Next fixes (known): word moves are in screen space (subtract the camera to get layer motion); cut precision
  (classify sub-beats vs cuts); text reveal style (blur-in / per-letter) not measured yet.
- 2026-11-21 zeigarnik (first run, 25 shots; user said "you figure it out", so I checked the frames myself):
  a blur-to-white dissolve (485-492) fired a cut at its onset and another after the white peak (499) -> one real cut
  at the white peak (493). Saved as corrections.json. Fix to do: when a short segment is a monotonic ramp to
  white/black, merge it into the cut at the ramp's peak. Short 0.5-0.8 s shots (568, 933, 1217) are real: keep them.
  Camera keys at the first 1-3 frames of a shot that opens with a whip are transition motion, not camera: drop them.
- 2026-11-21 zeigarnik OCR (ran on Kaggle CPU, ~20 min incl. setup): the creator's handle (@SepticVisuals) is read
  in almost every shot -> treat a word seen in >50 % of shots as a watermark and drop it from the shot text. Small
  print on props (Figure1, CALENDER, dates) mixes with the spoken-text words: rank words by box height; the big
  ones are the kinetic text. Kaggle outputs download from www.kaggleusercontent.com (now allowed).
- 2026-11-21 zeigarnik rebuild (cine_scene, auto text + measured camera, Kaggle renders ~15 min): SSIM v1 0.556,
  v2 0.555 (3/23 pass). Measured camera keys at shot ends are whip/flash, not camera: clamp and skip the last 4
  frames. Auto hero-font guess (big = serif) was wrong for this reel: pick fonts per reel. With only the video (no
  project files) and our own props, SSIM is capped by prop/layout differences: score layout/timing, not pixels.

## 2026-11-21 — Route A step 1: .aep dumper (extract/aep_dump.py)
- The original dump script was never saved; rebuilt on py_aep 0.19. Same format the engine reads. Psych re-dump renders
  identical to the old dump (8 sample frames, mean abs diff <= 0.002).
- Gains over the old dumps: text layout (per-glyph advances) for projects whose old dump lacked it (sells: 110 layers),
  mixed-style text runs, box text position, spatial tangents (in_st/out_st, used by anim.js), gradients, markers, curves.
- Layers py_aep can't decode `enabled` for are dumped as disabled (same as before: engine needs enabled === true).
  Earlier note (stop): such a layer can be the one actually rendered — check against the mp4 when a shot is missing.

## 2026-11-21 — Route A step 2 on Sells: coverage + engine gaps
- Coverage found 16 effects + 2 expressions missing. Added: Gradient Ramp, Fractal Noise (fbm stand-in), Find Edges,
  Radial Blur, Roughen Edges, Turbulent Displace, Noise HLS, S_Glow, Compound Blur, CC Cylinder, CC Page Turn (flat
  fold), Bezier Warp (corners only), Posterize Time (adjustment re-render); Levels/Displacement Map no-ops at the values
  used; typewriter text + blinking cursor expressions; Pseudo/ effects are controls.
- Engine bug found by the first 5-frame look: a Trim Paths at a shape layer's root must also trim its child groups
  (AE behaviour). Fixing it also corrected r1 f510 ("100" now drawn like the reel; old render showed "1").
- Still approximate on Sells: overall grade (needs fitted LUTs, step 6), CC Cylinder money bill too small, page fold
  ignores curl radius.

## 2026-11-21 — Route A step 3 on Sells: harvest
- 125 footage files linked, 0 missing once zip `#UXXXX` names are decoded. Fonts: .aep PostScript names
  `Helvetica`, `Helvetica-Bold(Oblique)` now map to the real Helvetica files (was the Inter stand-in; only our own
  templates' `HelvReal-*` names got the real font). r1 check: no frame worse, f30 SSIM 0.836 -> 0.882.
- Still stand-ins: HelveticaNowText-Black/Bold (3 comps), Coolvetica Heavy (paid), SF Pro -> Inter Tight, InkFree -> Patrick Hand.

## 2026-11-21 — Route A steps 4–5 on Sells
- Shots: 23, time offset 0; detector whip cuts +2 f, crossfades ±5 f, shot 22's momentum-matched whip not detected.
- Templates: 23 private JSONs (13 MB); shot 1 template renders pixel-identical to the full project. Accent = hue band
  100–170 (green family, measured from non-default colours); apply() rotates that band to the new hue. Images/footage
  keep their own colours (logos, UI screenshots) — tell the user when the accent lives in pictures.

## 2026-11-21 — engine: 3D sort for parallel layers (Sells shot 18)
- Text floating 16 px in front of a tilting card vanished: sorting by centre depth put it behind the card. Parallel
  layers are now ordered by their offset along the shared normal (coplanar = layer order). r1: no frame changed.

## 2026-11-21 — engine: expression selectors (Sells shot 18)
- Small text never appeared: bounce selectors with Based On = Words used the character index as textIndex (huge
  delays), and every selector was combined by Add. Now textIndex follows Based On, and an Expression Selector
  intersects (AE default) with the selectors above it. r1 sample frames unchanged.

## 2026-11-22 — Sells step 6: engine gaps found by render rounds (mean SSIM 0.844 -> 0.868 full res)
- Seeks past a clip's end (and any seek in short GIFs) wrote no frame -> ENOENT crash: decode all frames once, take the
  frame at t, hold the last.
- Shape Gradient Fill/Stroke were not implemented (21 uses in Sells): linear + radial with alpha stops.
- Zero-width strokes drew 1 px (canvas ignores lineWidth 0): skip them (faint green rings on the pebbles).
- Merge Paths was ignored (iMessage bubbles came out as rectangles): all five modes.
- S_Gradient ran reversed at a fixed 60%: now Start->End colour multiply (dark grid tops, emoji shading).
- Text animators whose only property sits at its default (red Fill Color) were skipped as `syn` filler: when an
  animator has no real property, all its properties count.
- readPixels read RGBA16F targets as UNSIGNED_BYTE (invalid in WebGL2) -> every large-feather mask crossing the layer
  edge came back empty (Exposure vignettes, masked blurs did nothing). Read as FLOAT.
- LUT fitting from pixel pairs learns nonsense where geometry differs (inverted grid lines): keep a LUT only if luma
  SSIM improves. A spatial falloff is never a LUT's job.
- `extract.aep_coverage` only checks effects/expressions — shape items (G-Fill, Merge) slipped through; check those too.
- Route B: same-palette hard cuts (light page -> light page) fail the window-histogram test; a pixel-difference spike
  rule found Sells f1232 (cut recall 0.86 -> 0.91). Cuts inside white flashes are still found ~5 f off.
- Known open gaps: s09 'Why' faces 0.50, s16 'People don't care' 0.57, s22 camera runs ahead 0.72; scene 5 glow too
  big; box blur sigma (0.6 R) likely too small; s01 underline should be red, bills out of sync.

## 2026-11-22 — Stop ("Stop Trying to Please Everyone"), Route A steps 1–5 + engine gaps
- Which render is the target: the posted reel (`tpl/reels/stop_ig.mp4`) == the project's later render `7th reel_1.mp4`
  (luma diff 0.7 at offset 0) == the saved .aep. The old breakdown's "0–10.6 s differs" note was about `7th reel.mp4`.
  Always compare the posted reel against every render in the footage folder before trusting the project.
- Harvest: zip tools store astral characters (emoji) as `#LXXXXXX` (6 hex), not `#UXXXX`: 1 missing clip -> 0.
- Fonts: `Coolvetica-Cram` is the free regular Crammed cut the user supplied -> real font (was League Gothic).
- Coverage now also checks shape items (Sells lesson); Stop needs none.
- **Effect masks** (Compositing Options > Mask Reference): masks an effect references limit only that effect and do
  not cut the layer. The engine cut the layer -> Stop's centre logo coin vanished (its shine masks hid it). Now the
  layer skips referenced masks and the effect's result is mixed in inside them (x Effect Opacity). psych scene 8
  SSIM +0.004/+0.005 on 3 frames; Sells s01 f30 0.904 -> 0.899 (its LUT was fitted to the old look; refit if Sells
  is re-rendered).
- New effects: Optics Compensation (reverse off; barrel with unit centre scale, source r = tan(r*FOV/2)/(FOV/2) in
  half-width units, edge-clamped; checked by eye on f790), 4-Color Gradient (inverse-distance, replaces colour), Grid
  (blending mode 1 = None: lines only — the grid comp is then filled and multiplied, so Normal-over hid the lines).
- Pass-through for now: Echo (1.3 ms echo time, invisible), CC Glass (frosted cards in ui scene look too light),
  APC Colorama (custom Output Cycle not decodable by py_aep: the "Something" glow shows white instead of dim
  olive, ui-scene background too cyan). Needs a measured palette per layer (fit from reel pixels), not a frame LUT.
- Debug recipe that found the logo bug in minutes: render the precomp alone, then log per-layer content alpha
  (readPixels FLOAT) + mask presence from drawLayer via console.warn (render.mjs only forwards warnings/errors).
- Round 1 (540p, Kaggle 13 min): mean SSIM 0.863; 11/17 at the bar. Found by the render: shape/text adjustment layers
  applied their effects to the whole frame (s10 ui scene blurred all over) -> now only inside the layer's own drawn
  alpha (masks/opacity included). Coverage skipped `ADBE AudSpect` as an audio effect (regex `^ADBE Aud`) -> the
  Audio Spectrum solid drew as a grey slab over s17; regex now excludes AudSpect/AudWave.
- User round-1 notes (2026-11-22): "last scene doesn't exist" (s17 grey slab), "Get to know has no contrast" (s12),
  "text blurry where the cursor ticks" (s10). Causes + fixes:
  - s12: Compound Blur used the layer's own luma as the blur map, so white text got the MAXIMUM blur. Now the map is
    the referenced layer's source (a hidden scratch png / dust video — AE uses it even when hidden), stretched.
  - s17: Audio Spectrum implemented (renderer serves /pcm/<file> as 22.05 kHz mono f32; Hann DFT per band). AE's
    maths is undocumented: fitted on this reel (78 bars x 51 frames) -> window centred one window length after the
    frame, height = maxH * 0.0404 * amp^0.5 (log-corr 0.24 -> 0.74), min bar = thickness (dotted baseline).
  - s17 black border: a Transform adjustment shrinks the frame to 95% and AE fills the edge from the 166% background
    beyond the frame; we only have the frame, so adjustment Transform now repeats edge pixels.
  - s10: shape adjustment layers fixed (see round 1). Colorama: palette not in the .aep (py_aep and the raw RIFX cdat
    hold nothing) -> measured LUT `colorama|<comp>|<layer>` in the reel's luts.json, fitted from the analytic 4-Color
    input vs reel / (our post-Colorama gain): frame MAE 32.8 -> 4.4. Generic hook; the fit itself was by hand.
- Round 2 (6 scenes re-rendered, 6 min GPU): mean SSIM 0.863 -> 0.908; s17 0.484 -> 0.940, s10 0.550 -> 0.834,
  s12 0.728 -> 0.745 (looks matched by eye: the random film-dust overlay on black dominates SSIM there).
- Step 7 (Stop gt from the dump): Route B cut recall 0.938 (only the invisible whip at 929 missed), precision 0.833
  (extras 59, 201, 779 are visual beats inside AE shots). Added to the baseline.
- Full-res final: s07 0.873 -> 0.768 and s12 0.745 -> 0.691 vs the 540p rounds. Cause: drawText caps its canvas at
  8000 px by lowering ss, but content() divided by the caller's ss -> very large text (2.4x scale x 2x supersample)
  came out ~6% small, only at full res. content() now uses the returned scale. Previews can't catch this class of
  bug: before a final, render 1-2 full-res frames of the biggest-text scenes and compare to the 540p ones.
- Kaggle queue: the final sat ~7 h "queued" (job later ran fine); polling every 20 s for hours got HTTP 429 and
  killed the watcher. kgl.run now backs off on 429/5xx; kgl.fetch collects an already-pushed job.
## 2026-11-22 — Route A steps 1–3 on The Generation Effect (gen)
- The uploaded "gen" mp4 was the Stop Trying to Please Everyone reel (caption "Broad messages disappear…"); its run is
  saved as `extract/runs/stop`. Always compare a contact sheet of the reel with the project's own render before step 4.
- Step 4 assumed the mp4 and the project share a frame rate. gen is 18 fps, posted reels are 30 fps: aep_shots now
  converts mp4 cuts to project frames (Sells output unchanged).
- Coverage: added blend modes linear burn, (classic) color burn, lighten, lighter color; effects Twirl, CC Radial Fast
  Blur, Noise, Heatwave (approx), CC Jaws, Keylight (colour-difference approx), Corner Pin (homography), BCC LED
  (approx), Magic Bullet Film (LUT if fitted, else exposure + grain); TimeSlice/Noise Alpha/Optics Comp no-ops at the
  values used. Fonts: Montserrat, Barlow Condensed, Space Grotesk, Bitcount Prop Single now real (fontsource).
  `.ai` footage needs ghostscript in the container (ImageMagick rasterises through it) — install it first.
- First look vs Comp 1_2.mp4 (the creator's own render): Jaws letterbox matches; radial blur fitted (amount/1000);
  twirl radius fitted (50 = layer diagonal) but still too weak mid-ramp; scene 5 XP wallpaper (alpha-matted by the
  `notepad` precomp) is hidden in ours but shows as a large rect in AE — open engine gap, not yet explained.
- Engine (gen s04/s05 crash): a second Merge Paths in the same shape group gets the first merge's result as a part;
  fillMerged now recurses (clip uses the parts' union outline).
- Engine (gen s04 phone blurred): AE limits an adjustment layer to its own alpha. Shape/text/footage adjustment layers
  now adjust only inside their content (drawn without effects); solid adjustment layers keep the comp-rect + masks
  path. Sells/r1 have no such layers (unchanged); Stop has 17.
- CPU render speed here (4 cores, 540p, 1 sample): 12 s/frame on light scenes, 25–32 s/frame on heavy ones.

## 2026-11-23 — gen round 1 review → round 2 fixes (user: EMOTION/story not animated/transitioned; bubbles low contrast)
- The posted reel is the FINAL comp ("sound design"): it re-imports the creator's render of Comp 1 and adds overlays
  (a bokeh flash into the football shot). extract/aep_relink.py swaps such re-imported renders back to the live comp;
  render the final comp as root. Missing that made cut 215 a hard cut in ours.
- Footage Loop = 1 means play once (was treated as "loop forever": a light leak wrapped to its bright first frame).
- Video frames: AE shows the source frame that started at or before t (floor); ffmpeg -ss returns the next one.
- .ai/.pdf/.eps via ghostscript pngalpha (ImageMagick gave opaque, slightly-lifted black: Extract keys then missed).
- Twirl: radius = % of the larger layer side, angle falloff linear (1-d/r) — matches the reel's spiral frame by frame.
  CC Radial Fast Blur amount/300. Earlier fits were made against frames past the effect peak: fit at the key frame.
- Grade: pixel-pair LUT regression lifts sharp dark text to grey when ours is sharper than the reel. fit_luts.py
  `quantile` mode = one luma tone curve shared by R,G,B + per-channel mean gain (no hue shift, darks kept).
- Motion/transition check (new rule): run extract.run on our render too and compare transitions per cut, then look at
  every disputed cut as a ±3-frame strip. Automatic tags alone are noisy (same cut tagged hard_cut vs whip).
- Open: scene 5 XP wallpaper — AE ignores its alpha matte (matte off: SSIM 0.40 -> 0.55); general rule unknown.
  EMOTION/STORY need the real font (Round 8 by atipo, all-caps); the tracking animation itself is already there.

## 2026-11-23 — gen before the final (user: shapes lack depth/shadows; EMOTION/STORY still not animated/transitioned)
- AE Layer Styles were ignored by the engine. Now drawn: Drop Shadow, Inner Shadow, Inner Glow (edge), Outer Glow, in
  layer space after effects; Size -> Gaussian sigma 0.5x; modes multiply/screen/normal. Gives scene 1's pillow shapes.
- Simple Choker is not pixels: value / 4 px matched the gen reel (computer outline + Jordan sticker, both -70).
- Text animator Tracking Amount is in layer px, not 1/1000 em (character-panel tracking stays em). The AE-layout text
  path ignored animator tracking entirely; now EMOTION/STORY widths match the reel to ±5 px on every frame.
  (IKEA/Game looked like counter-evidence but both were mid-reveal or past the animation: check what a frame tests.)
- ROUND8-FOUR (Round 8 by atipo, all-caps) -> Anton drawn in caps until the real font arrives.
- Sapphire TimeSlice (Slice Number 1): one centre cut; the start side of Slice Direction shows the previous frame.
  Kept from the previous rendered frame (re-rendering an earlier time missed preloaded video frames). First frame of
  the effect has no previous frame: 1-frame difference at gen f354.
- gl.run never uploaded 3-component uniforms (only 2/4/9): every vec3 colour stayed black — layer-style colours and the
  Keylight screen colour. Inner Glow therefore darkened instead of glowing. Fixed; style blur now per kind (shadows and
  outer glow sigma = Size, inner glow/shadow 0.4 x Size), fitted on gen s01/s02/s18.
- Muxing audio with -shortest cut 4 video frames (audio a hair shorter than 753 frames): mux with -t <video duration>.

## 2026-12-10 noupfront (No Upfront Payment = No Project)
- **25 fps sets:** `gen.preflight` hard-coded 30 fps (file FAIL, times off by 1.2x). It now uses the original's own fps; every native frame is still checked.
- **Fonts:** Roboto (400-900, italics) and Shadows Into Light added from @fontsource (exact faces). Arial-Bold -> Arimo (metric twin, a stand-in). Benzin-ExtraBold still missing (commercial).
- **New effects:** ADBE Tritone (colour op 20), Deep Glow 2 `PEDG2` (same Radius/Exposure as PEDG), Fast Blur (Legacy) = Gaussian, Venetian Blinds (op 21). Colour op 10 is CC Light Sweep: check `grep -o "uOp == [0-9]*" gl.js` before picking a number.
- **S_TimeWarpRGB:** neighbour frames now clamp to the adjustment layer's span. On a comp's first frame, blue came from before the comp (= 0), giving a one-frame yellow flash.
- **Project vs posted reel:** s10 of this set was edited after the .aep was saved (green bg, smoke, barcode, cut 4 f later). Check the .aep's own values before "fixing" a mismatch.
- 2026-12-10 noupfront (cont.): preflight pass 2 clean after the pass-1 fixes; its pops (f85, 391-401, 453-460, 505) are the original's own glitch/circle transitions. Stage 9 passed a hard-coded 30 to parity.py; it now passes the project fps from parity_shots.json. A container restart mid-pass kills the scene render (mp4 without moov): re-render that scene in --from/--to chunks in parallel and concat.
- 2026-12-11 noupfront "make it exact" pass (user ask):
  - BCC Halftone: Color Scheme 2 (colour inks) at HT Scale 5 averages back to the source colour; only scheme 1 (B&W) gets the grey screen. Seen: red/green "BIG", green neon outlines.
  - New effects: APC Shatter (glass, inverse-mapped pieces from Force 1, viscosity decay; held before the layer in-point), S_QuadTone (4-colour luma map, op 22), CC Spotlight (cone From->To, ambient 0.18, gel ignored), S_Rays (zoom-blur streaks; Rays Length 0 = off), BCC Cast Shadow (silhouette projected from the built-in light onto the shadow plane z, softened, behind).
  - 3D models: AE size depends on the file; U=508 fits the earlier iPhone, iphone_16_plus.glb needs scale 0.1. Per-project lib/<name>/modelopts.json is now passed by the batch (--modelopts).
  - Fonts preload list must include every family the project maps to (Roboto, Shadows Into Light were missing -> first frame of each render in serif).
  - Black runs inside one chunk (f424-426, f645-658) were one-off render failures under memory pressure; render.mjs now aborts on webglcontextlost. Run at most 3 renders at once on this box, no extra test renders in parallel.
  - Harvest manifest said "speed line loop" was in assets but the file was gone; check manifest vs disk (size) before a render.
  - Root "Turbulent Noise" at Brightness -427 / Contrast 0, blend 6 is NOT Soft Light (the reel is not squared); keep it a no-op.
  - 8 motion-blur samples changed almost nothing visible at 540p and cost 7x; keep 1 for 540p.
  - Posted reel != project here: tree (s01-s02), smiling masks (s05, zip has a plain mask PNG), credits block + barcode + side text + smoke (s08-s10), green s10 background (project Fill is near-white). Not fixable from the .aep.

### 2026-12-11 — CC Spotlight cone is ~3x the raw angle (noupfront)
- Reading Cone Angle as a plain half-angle from From toward To lit only a thin wedge (button at reel f640 dark, bag half-lit at f610). AE lights the whole bag/button. Cone x3 matches the reel by eye; the Gel layer and Height are still ignored.
- Button layers are red YouTube icons turned green by Fill -> Spotlight -> QuadTone, so a dark spot shows as dark green, not as a missing button.

### 2026-12-11 — Deep Glow 2: gamma-correct, 8 halving levels (noupfront)
- The old 5-level bloom at Exposure x0.35 was ~10x too weak: noupfront's ring/"upfront"/text glows were missing. Now: to linear (2.2), add Glow Iterations blurs from Radius/3 halving down to 1 comp px, each at Exposure x0.6, back to display gamma.
- Clamp un-premultiplied colour to 1 before linearising and clamp summed alpha to 1 after: alpha > 1 subtracted the green backdrop and left a pink rim on the falling man.
- Fade the glow over the last 12% of the padded buffer, or the wide faint glow shows the layer's rect as a box.
- One strength can't match both a thin ring (reel: strong glow) and a big soft shape (phone beam, Exposure 1.46: reel faint). 0.6 keeps big shapes from blowing out; the ring glows less than the reel.
- Root "Turbulent Noise" stays a no-op: Contrast 0 makes it flat, and per-frame luma quantiles match the reel in most scenes.
- noupfront's end smoke, barcode, tree, masks and credits are not in the project (its collect report lists all 30 files); they were added in the posted edit.

## 2026-12-11 brands (Brands Are Beliefs) preflight pass 1 fixes
- **Camera DOF was in layer space.** `dofRadius` returned AE's circle of confusion (a SCREEN px size) and the blur ran on the layer texture before projection, so it was multiplied by the layer's on-screen magnification (zoom / d x world scale): near bubbles blurred 5-10x too much, far keys too little. Now divided by that magnification. DOF_K (was 0.5, a guess) fitted to 0.3 on brands s03 vs the reel (`--dofk` overrides). Re-check older DOF scenes (wrong_views dolly) against their refs when next touched.
- **DOF cap.** A layer brushing past the camera (d -> 4 px) asked for a 3000 px sigma; the padded buffer passed the GL texture limit, the FBO had zero size and the WHOLE frame went black (pass 1 flashes at 210/237). Radius capped at 400 comp px and padding capped at the 8192 texture limit.
- **render.mjs frame grid.** The batch passes `--from` with 4 decimals (22.8333 for frame 685); `from + k/fps` then sat just below each frame and footage `floor()` picked the previous frame (s12: a repeat at 694, one frame late to 730). Frame times now snap to the grid when `--from` is within 1/100 frame of it.
- **Extract channel.** The shader always keyed luma; AE's Channel (1 luma, 2 R, 3 G, 4 B, 5 alpha) is now honoured. brands' earth keys Blue 0-108: luma dropped 99% of the continents, Blue keeps 68%.
- **Fonts:** Luckiest Guy and Mea Culpa are free Google fonts: added via @fontsource, mapped, preloaded. Still stand-ins (paid): TuskerGrotesk (Anton), ROUND8-FOUR (Anton; the reel's NIKE is its slanted face), JMH Typewriter.
- **Duplicate comp names.** This project holds two reels (`scene 1`..`scene 8`, `earth`, `Comp 1` twice). Resolve comps by `src_id`, never by name, in any analysis script; `render.mjs --comp` takes the first by name.
- Open: text range selector Ease High/Low with negative values (s13 "THEY STAND" should pop word by word; ours fades both), the dump's Smoothness match name is `ADBE Text Selector Smoothness` but text.js reads `ADBE Text Levels Smoothness`; LightLayer (s01 VALUES 3D title, iPhone); Roughen Edges with big Border (earth highlights).

## 2026-12-11 brands pass-2 fixes (Opus eye pass)
- **Expressions** (anim.js `classifyExpression` / `evalProp`):
  - `x = k; Math.round(x*(time-inPoint))` on Source Text → kind `timeCounter`; text.js writes the number (s04 "Nike · 5s ago").
  - `k=…; Math.floor(time*k)%2==0 ? a : b` → kind `blink`.
  - `loopOut("pingpong")` and `loopOut("continue")` now evaluated (they were `unknown`, which held the last key).
- **Motion Tile** grows the layer: Output Width/Height % expands the canvas (effectPad, not capped at 600 px; the 8192 texture cap still holds), tiles repeat at Tile Width/Height % around Tile Center, mirror edges honoured. Before, the effect only wrapped inside the original bounds, so the s02 earth map (320 %) left a gap. The engine passes the un-padded layer rect to the shader via `this._rect0`.
- **Fonts**: AdobeHandwriting-Ernie and -Tiffany are slanted scripts → Shadows Into Light. Frank stays on Patrick Hand. These are stand-ins; the real fonts are Adobe Fonts (paid).

## 2026-12-11 brands pass-3 fixes (Opus eye pass)
- **New effects**, all approximations:
  - CC Radial Blur: straight, fading and centred zoom.
  - CC Vector Blur: Natural type only; it smears along the lightness contours of a softened map.
  - CC Ball Action: a grid of shaded dots scattered at random, drifting with Scatter Motion, the grid tilted by Rotation. Without it the s01 "Dark Gray Solid 3" plus Fill covered the whole frame in flat cyan.
  - CC Glass: surface displacement only, no lighting.
  - CC Slant: shear about the floor point; this is the s02 "people won't" reflection.
- **Keylight**: matte × 1.15. The JPEG frame cache leaves 5-10 % residual alpha on a pure green screen, and Tritone turned that residue into a dark box (s01 fish).
- **DOF**: the circle of confusion now includes the thin-lens magnification zoom / focus. K was refitted to 0.1 on s03 (focus ~250-550) and s08 (focus ~1000) together. With the old K 0.3 and no factor, s08 trophies at d=486 were blurred ~50 px while the reel has them sharp.
- **Damaged zip member**: zipfile can still inflate a CRC-failed member. `fish overlay.mp4` came out 136 bytes short, with the first 32 s decodable; that is enough for s01. The recovered copy is in tpl assets. The batch's stage-1 fallback could try this before skipping a member (backlog).
- **Open in s01** (underwater): the water surface (sky 2 pexels plate via a default-camera precomp at z 3948) renders as a framed 854 px plate, but the reel's is full-width; the sun rays are weak; S_DistortChroma is not implemented. The s02 nebula is ~3× brighter than the reel, with no cause found in the project (Levels identity, the overlay texture brightens). The s15 mint text comes from the MB Looks grade; the fitted LUT doesn't reach it.

## 2026-12-11 brands pass-4 review
- **DOF aperture cap**: AE's camera blur grows far less than linearly with Aperture. s03 (ap 21) fits; s08 (ap 161) needed about 1/4 of the linear blur. The effective aperture is capped at 40 (fits both); re-fit when a third DOF reel is checked.
- **Levels values are not in the dump**: every `ADBE Easy Levels2` reads as identity with `syn: True`, because py_aep reports the params unmodified and the Histogram arb (0002) has an empty cdat. The real per-channel levels sit somewhere py_aep doesn't decode. This is the likely cause of the s02 nebula (3× too bright) and the s17 grunge speckle (screen-blended grunge.jpg with its Levels lost). Backlog: decode the Levels blob from the raw .aep.
- **Auto-check false positives confirmed by frame diff**: 730 (the clip's own cut, same brightness curve as the reel), 142 (the reel cuts there too), and the s02 pops.

## 2026-12-11 brands s01 water plate + Environment Light
- **The user rejected the procedural s01 water** ("absolutely shit"). It was replaced with a generated plate. Nano Banana 3 made the image from reel frames 3 and 84, with the text removed. MAGI-2 animated it: 4 s, image-to-video, 10 credits; Seedance 2.5 would have cost 35. The plate is `s01_plate_magi.mp4` in the tpl assets, and the patch is `tpl/lib/brands/notes/s01_plate_patch.py`.
  - The patch turns off sky, sky 2, the blue solid, the fractal, the Ball Action specks (now baked into the plate) and the Curves layer (the plate is already graded).
  - It also turns off the bubble clip, which renders too dark; this looks like the Levels gap again.
- **Copying a layer as a template carries its masks.** The bubble layer's feathered mask gave the new plate a transparent vignette. Drop `ADBE Mask Parade` and `ADBE Layer Styles` when cloning a layer.
- **Environment Light (engine)**: an enabled `Environment Light` in a model comp now lights glTF models with the comp's `.hdr` layer.
  - Pipeline: RGBELoader, then PMREM. Intensity = AE % / 100 × `ENV_K` (20). The light's X/Y rotation rotates the environment.
  - Before this, the iPhone was lit by the neutral room env, so it looked space-black. It fell visibly from the top of the frame, while the reel's teal-white phone is camouflaged against the surface until the cut. The user reported this as "the slide in isn't paced properly".
  - `render.mjs` now serves `.hdr` raw.
- **Levels decoded (fixes the pass-4 gap)**:
  - **Where the values are**: `ADBE Easy Levels2` keeps its real values in the Histogram param's `aRbp` chunk. Layout: an 8-byte header (`000f10a7 00000001`), then 25 big-endian floats = (RGB, R, G, B, A) × (in black, in white, gamma, out black, out white), all 0..1. py_aep reports the sliders as unmodified defaults.
  - **Dump**: `aep_dump.levels_arb` stores them as `levels` on the effect.
  - **Engine**: the engine treated Levels as a no-op. It now applies them with colour op 14, one pass for the master RGB group and one for the per-channel groups.
  - **Brands results**: the s02 nebula is now black like the reel; the s17 grunge speckle is gone (grunge in 121-208, out 0-189); the s01 bubble clip no longer darkens the frame, so it's back on.
  - **Rule**: every older dump with Levels needs a re-dump, or a re-inject from the .aep, to pick this up.
- 2026-12-11 brands s01: a 3D layer the camera pushes through ("Products") filled the frame flat for one frame at 7.7 px in front of the camera; AE shows nothing there (it near-clips). Engine now culls a 3D layer when any corner is <= 10 comp px from the camera (was 1). Bounds from this reel: 7.7 px culled, 119 px drawn.

### 2026-12-13 — biz: BCC Cross Glitch + Deep Glow Auto Iterations
- BCC Cross Glitch (biz, on 3-5 frame adjustment layers) was unsupported -> a pop at the cut. Params are unreadable (py_aep gives defaults), so new op `xglitch`: band shifts, RGB split, a few blanked blocks, new pattern each frame.
- Deep Glow Auto Iterations: tried running every halving level when it is on (biz outro glow too faint), then REVERTED: Auto Iterations=1 in every set (gen, sells, brands, hormozi, stop), so it would brighten approved sets. Biz outro glow stays weak (open gap; needs a calibration against a set with a known look).
- JIM Roundabout 3D rig (biz outro icons): new expression kind `roundabout` (position on a circle from the parent null's pseudo effect Radius/Arc/Start Angle/Tilt, rotation Z when Orient to Center). Icons now orbit out and converge like the reel.
- Magic Bullet Looks data is readable from the .aep: an `MBL2` blob (after `aRbp`) holds `tool` chunks (odif, satu, 3stp, cont, lenv, csta, shol) and `lutr` = the full float 3D LUT (32^3, stored B,G,R, red fastest, last 393216 bytes). biz scene 9 'looks': the fitted LUT turned the purple icons dull because the engine frames it trained on were already wrong; the embedded LUT is right. Backlog: export MB Looks tools + LUT in aep_dump, fit only the remainder.
- OPEN (all sets, user 12-13: not now): Deep Glow output averages the glow instead of adding it (`add` then `gam` divides by alpha), so glow never brightens an opaque layer and halos are ~5x faint. A `glowout` shader fix is drafted (Opus 12-13) but changes every approved set's glow; roll out only with a per-set check.
- biz s12 round 2: the MB Looks tools before the LUT (decoded from the MBL2 blob: Lens Vignette 35/70/50, Colorista highlight gain 1.1456, Shoulder 0.5) are baked into luts.json['1675|1'], plus an optional per-entry `vig` [strength, r0, r1] (new colour op 23, runs only when an entry has `vig`; other sets pixel-identical). Test frames SSIM 0.678 -> 0.820. Lens Vignette strength is fitted (0.65 linear), not read literally.
- biz s07: the user asked to remove the 'dynamic island' layer (scene 6, rendered grey instead of black); disabled in lib/biz/biz.json + shot_07 (private files).

### 2026-12-19 — noupfront (save_vs_like): animated mask / shape paths were held, not morphed
- `anim.js keyValue` returned the first key's path until the last key ("shapes: step"), so an animated mask jumped at its last keyframe. noupfront s07 (work delivered / Solid 7, window-light mask 14.07-15.61) showed the light dim for 1.2 s, then popped in at frame 469 (preflight: pop). Now paths with the same vertex count morph vertex by vertex (vtx, in, out); linear keys lerp, bezier keys use the 0..1 temporal ease. Paths with differing vertex counts still step (rare; AE resamples them).
- Any set with animated Mask Path / Vector Shape keys renders differently from before (more like AE). Re-check those scenes' proxies when you merge this. noupfront has two: 700K / Solid 6 (8.07-9.6) and work delivered / Solid 7.

### 2026-12-22 — joker: expression interpreter, Shadow Studio 3, CC Lens / RepeTile / Twister, Keylight despill
- **Expressions**: `engine/expr.js` interprets what the classifier in `anim.js` doesn't know (assignments, if/else, arrays with AE vector maths, Math.*, wiggle with an array amp, posterizeTime, seedRandom/random, linear, `timeRemap.key`, `thisComp.layer().effect()(1)`). Anything else still freezes at its key value and is listed by coverage. `*.transform` lookups and named effect parameters are not supported.
- **Approved sets keep their look**: every behaviour change is switched on by a tag that only new dumps write. `xs` on a property = may use the interpreter; `fx2` on Keylight, Fast Box Blur and stroke-only text = corrected version. Re-dumping an old set turns them all on, so re-check that set's proxies.
- **Keylight** at Screen Balance 50 despills green to the MEAN of red and blue, not the larger one: yellows turn orange (joker sun, star, moon measured within a few levels of the reel).
- **Fast Box Blur** at 3 iterations is a Gaussian of sigma = radius (was 0.6 x radius; the joker lamp glow hid the lamps).
- **Shadow Studio 3** (`PESS3`, `ss3` shader), directional light only: silhouette swept along Light Direction for Shadow Length px, Opacity Start -> End, softening with Light Softness. Computed on a <= 900 px copy: sweeping the 17 MP source stills cost ~30 s a frame.
- **CC Lens** (approx), **CC RepeTile** (repeat / checker flips), **CC Twister** (approx, back = same picture), **Solid Composite**, text **Wiggly Selector** (approx).
- Not done: Puppet (joker's pins have no keyframes, so only a held pose is missing), CC Composite (sits on a guide layer, never drawn).
- **Shader names**: the program table in `gl.js` is one object, so a second `sweep:` silently replaced the first and the shadow drew nothing (only a "Uniform size does not match" message in the page log). Check the name is free.
- **Near clipping**: a 3D layer was dropped when any one corner came within 10 px of the camera. Comps tagged `fx2` drop it only when all four are; the GPU clips the rest (joker f0, the card flying past the camera).
- **Text selector Ease High / Ease Low below 0** = an abrupt change at that end (bezier handle along the value axis), so a ramp from -100 to 100 types letters on one after another. The old reading faded all letters together. `fx2` comps only: biz, brands, gen, hormozi, sells, stop and stopb also use -50 and keep their approved look until re-dumped.
- **CC Page Turn, Controls 3-6** (corner modes; 6 = bottom right is the default): Fold Position is where that corner is dragged to, so the fold is the halfway line between the two; the back shows the layer itself, mirrored. `fx2` comps only.
- **Stroke caps and joins** now follow the project (`fx2` comps); older dumps always draw them round.
- **Motion blur in one-sample renders**: `fx2` comps take 8 samples on just the frames where a layer with its blur switch on moves more than 8 comp px in the open shutter (joker f260-261: a smeared face in the reel, sharp in ours before). Costs nothing elsewhere.
- **Collapsed 3D precomps share the parent's 3D space**: their layers are depth-sorted together with the parent's, not drawn as one group per precomp (`collapsedKids`, `fx2` comps; joker s03 wallpaper lost its swirls).
- **Turbulent Displace at a small Size** moves pixels far less: amplitude x min(1, Size / 50) (`fx2`; Size 2 made a red stroke crumble). Fitted on one layer.
- **Roughen Edges, Stretch** draws the noise as streaks: x for positive, y for negative values (`fx2`).
- **Gaussian Blur on a source wider than the comp** (`fx2`): sigma divided by source width / comp width. One data point (joker chains, 2160 px precomp, half the blur fits the reel); could also be a later project revision, re-check on the next set.
- **Eye pass**: 20-frame side-by-sides at 180 px hid four real faults that an Opus advisor found at full proxy size. Also look at one still per layout at full size, ours over the reel, before calling a pass clean.
- `gen.preflight` cut check: our grain doubles the median frame difference against a compressed reel, so real cuts go unreported. Compare the numbers, then record them in `qc_allow.json`.
- **Open, older than joker**: `twirl` is also defined twice in `gl.js`; the second (uA/uSoft) wins, so the plain Twirl effect that sends `uAng` gets no angle. Not fixed here because a fix could change approved sets that use Twirl; re-check those sets' proxies when it is.

### 2026-12-24 — scream (EarnEdits reel, video only): first full Route B rebuild
- **Known artwork = exact track.** The hero of nearly every shot is a public-domain painting, so SIFT matches between the clean painting file and each reel frame give position, height and rotation per frame. Smoothed (`build.py smooth`) and written as keys with their true speeds, the paths land on the reel without a render-and-fit loop. Where a picture leaves the frame, keep it at its last offset from a neighbour that is still tracked; interpolating across the gap made paintings overlap.
- **Public-domain sources that worked:** the four Munch versions from a CC0 Kaggle set, Art Institute of Chicago open access, Library of Congress photos.
- **Sets without an .aep:** small three.js scenes (wall, mouldings, lamp, studio, easel) rendered to still plates (`gen/runs/scream/plates.mjs`) and moved by the measured camera. Match the light by comparing a 3x6 grid of mean colours per frame, ours against the reel; judging by eye took two extra rounds.
- **Cheap drafts:** `--fps 2 --samples 1 --preview 360` gives unblurred stills of all 12 scenes in about a minute. `--every N` still renders every frame.
- **Matte layers** made with our builder were drawn as white boxes until `enabled=False` was set on them.
- **Check whether the reel has motion blur at all** before adding it: compare its fastest frames at full size. This one has none (only focus blur on handoffs); ours smeared the paintings and every frame cost up to 8x. When blur is wanted, `mb_fit` on a comp (with `fx2`, one-sample renders) scales the samples to the movement.
- **Transition tags:** a dark-to-light blur handoff was tagged `invert` (605, 860). Corrections saved in `runs/scream/corrections.json`.
- `gen.motion` counts a camera that visits four pictures, and a painting swinging on its nail, as back-and-forth. Measured moves of a reel can exceed the 12 % limit; note them in the motion plan.
- **Camera cuts can hide under focus blur** (678 and 771 here): a one-frame size jump of the same painting, not a fast move. Check per-frame size ratios before smoothing the track, and hold each side of the jump.
- **Round 1 scores:** mean SSIM 0.552, no scene at the bar, although the layout matches. Diagnose before refitting: align our frames to the reel (ECC) and score again. Aligned scores moved by only -0.02 to +0.07, so what is left is pictures and texture. Without the source assets a video-only rebuild of a photo-heavy reel will not reach the bar by fitting.
