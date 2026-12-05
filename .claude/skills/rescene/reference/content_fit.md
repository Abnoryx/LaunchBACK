## Content-fit: every template must take ANY words first time (user rule, 2026-11-30)
"Every asset like text boxes ... matched to the things filling it, morphed and matched ... animations saved so the replaced assets
get the same ... all generations perfect first time." So a template stores not just its layers but how its layout responds to new content.
`aep_template make` does this automatically (`template.fit`, from `extract/fit_graph.py`), and `apply` reflows before swapping words.

**Method (what proven layout systems share; research 2026-11-30):**
- **Hug + padding** — a holder (pill, bubble, button, card) = its content + the template's own padding, like AE `sourceRectAtTime` boxes,
  Figma auto-layout "Hug contents" and Rive Layouts "Hug". Detected per text slot by sampling WHILE the words are fully on screen
  (45–90% of their time: holders grow in, shrink out and swap layers mid-scene); the smallest rect that holds ≥70% of the words with their
  centre inside, isn't a backdrop and leaves no more than ~2.5 line-heights spare on a side. Same-footprint rects (glow, backing) join it.
- **Copy-fit** — free words are binary-searched/shrunk to the template's width, never grown, floor 55% (Creatomate auto-fit, textFit,
  Adobe copy-fitting). Held words shrink only if the grown holder would leave the visible frame (measured on SCREEN: through nested
  precomps and the comp's camera, pinhole projection); past the floor apply prints a WARNING — /gen must shorten the words or pick
  another template, never ship an overflow.
- **N-slice** — only the box's size changes (never its scale), so corner radius, stroke and tails keep their look (Rive N-slicing).
  Both edges are tracked: the box changes by the words' width change and its centre by the mean edge move (left/centre/right-set words,
  and left-set words centred in a button, all fit). Paragraph (box) text is measured exactly as engine/text.js draws it (AE's stored lines
  for the template's own words, engine wrap for new words) and the box hugs height too (top fixed).
- **Animation kept, not replaced** — a holder's own size keys are multiplied by one factor (its grow/bounce stays); followers get the same
  offset on every key; text animators are untouched (AE range selectors are percent-based, so they retarget by design).
- **Morph between word states** — one box shared by words that swap ("Your Job" -> "Features") is fitted state by state and its width is
  keyed to hug each state, easing 0.3 s at the switch (Rive layout animation); things riding the box (an icon) are keyed per state too.
- **Flow + followers** — words side by side keep the template's gap; anything riding inside past the words (a logo) or sitting beside the
  holder (a Follow pill) moves with that edge; a centred button's left/right items move half each way. Never followers: the holder's own
  parents, camera rigs, children of the words; each follower belongs to ONE holder (same parent rig wins, else most overlap).

**Prove it before shipping any change to it:** `python3 -m extract.test_fit` — (1) the hand-verified pairs and followers of the sells
templates are detected; (2) every holder of every template is stress-tested with much shorter, longer and 3x words: box hugs with the
template's padding (±6 px; per word state ±8 px), no centre drift, inside the screen, size keys scaled together, overflows reported.
Then render stills of a real case and a stress case and look (2026-11-30: 42 stress cases, 0 failures; renders matched the hand-fitted
forty_hours_sells end screen and beat it on the bubble padding). `python3 -m gen.check` and `python3 -m extract.check` must still pass.

**Not built yet (say so):** footage slots (a replaced photo/video should store its on-screen frame and fit by subject-aware cover crop,
Cloudinary `g_auto`-style, plus a luminance match so a white doc doesn't flicker where the original was dark — today /gen's build does
this per run with FIT modes); non-rect holders (paths/ellipses); 3D holders seen at an angle (only flat-facing cameras are projected);
render-measured verification for every holder (stills are checked by eye today).
Sources: Adobe `sourceRectAtTime`/Responsive Design-Time docs and forums, Figma auto-layout help, Rive Layouts + N-slicing docs,
Creatomate/Orshot text auto-fit docs, textFit and copy-fitting references, Cloudinary g_auto, Lottie text `sz`/`ps`.

## Ground truth and benchmarks
- `extract/gt/r1.json`: the r1 reel's real cuts, transitions and camera from its AE project — the yardstick.
- `python3 -m extract.bench_eases [n] [noise_px]`: synthetic ease/keyframe benchmark (perfect labels for free).
- Add ground truth whenever a reel's real values become known (e.g. our own renders: the scene JSON is the truth).

## Not built yet (say so when relevant)
Font ID (DINOv2 Google-Fonts classifier → render-and-compare shortlist), colour/finish measurement, audio (VO word
timing, stems, SFX onsets), archetype auto-matcher, automatic fit loop, layer masks (SAM 2 / omnimatte need a GPU).
Order and choices: `EXTRACT_PLAN.md` phases P2–P4 and the research report's ranked list.


