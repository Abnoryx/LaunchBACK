# Making /gen first-try and /rescene ≤2 tries (research, 2026-12-01)

Target (user, 2026-12-01): **/gen right the first time; /rescene at most 2 tries.** Today /gen needed ~6 rounds and 8 user notes on
forty_hours_sells, and no /gen run is logged as approved yet. This file lists every lever found, why it should work (sources at the end),
and the order to build them. Status column: built / partly / todo.

## 1. Why tries happen (forty_hours_sells post-mortem) -> the fix for each

| Retry cause (what the user had to say) | Root cause | Fix (gate it so it can't reach the user again) | Status |
|---|---|---|---|
| "shit selects" / wrong footage | picks ranked by words, not by the user's taste | preview selects first (rule) + a **taste model** from approved/rejected picks (§4) | partly |
| "overlapping stuff", "holder larger than the stuff inside" | templates didn't know which box holds which words | content-fit graph (`extract/fit_graph.py`, proven by `extract/test_fit.py`) | built |
| "anything cuts in" | no motion check before sending | pop-in / freeze check vs the original as an automatic gate (§3) | partly |
| script ≠ words on screen, VO re-recorded 3x | script written before the video, never reconciled | **script is generated from the plan's on-screen slots**; the user gets the final copy-paste script BEFORE the first render (§2) | todo |
| "too many audio cuts", "change pacing back" | VO cut to words by hand-tuned guesses | forced alignment gives word times; cut only in breaths; pacing = template's (§2) | partly |
| synthesized SFX "shit"; music | no SFX/music standard | user's EarnEdits pack + cue rules; generated music bed, levels | built |
| "1080p" final was 540p | no final file check | **final QC gate** (§3) | todo |
| caption ≠ new VO; "Wednesday" meant next week | caption and date never re-checked | caption generated from the FINAL script + check; dates echoed as a full date before scheduling (§5) | todo |
| Kaggle queued 3 h | one GPU backend | second GPU backend (§6) | todo |

**Pattern:** almost every retry was a mismatch between two things nobody compared (script vs screen, caption vs VO, file vs claim, box vs
words) or a taste call made without the user's taste. So the plan is (a) compare everything automatically, (b) learn the taste, (c) ask
the few real decisions ONCE, up front.

## 2. /gen: one up-front brief, then no surprises

1. **Ask the 5 decisions before building** (they caused most rounds): voice source (user's ElevenLabs take vs placeholder), pacing
   (template's original), SFX pack, music on/off, caption + posting slot. One AskUserQuestion, saved per user, never asked again.
2. **Plan -> script, not script -> plan:** pick scenes for the message, fill slots, then generate the VO script from the slots' words at the
   template VO's word budget (~2.9 words/s, BREAKDOWN.md §3.1); give it as a copyable block (with ElevenLabs v4 delivery tags if wanted).
   The user records once; that take is final.
3. **Word timing without guessing:** if the VO comes from the ElevenLabs API use `/v1/text-to-speech/{voice}/with-timestamps` (character
   times); for an uploaded mp3 run CTC forced alignment (torchaudio wav2vec2, runs on CPU; needs the model from download.pytorch.org once —
   check the host is reachable, else ask to allow it). Today's silence + syllable mapping is the fallback.
4. **Place on the template's pacing:** sentence starts on the words' reveal frames, cuts only in breaths, ≤ ~1.2 s gaps, no gaps added in
   an ending (rules in REQUIREMENTS.md). Optional: a music bed's beats (librosa beat_track; cuts on downbeats, not every beat).
5. **Self-critique before the user sees anything** (Self-Refine: generate -> critique -> revise, ~20% better on average without training).
   The critic is the gate list in §3 plus a VLM pass over frame strips with ONE question per call (legible? overlapping? on-brand? matches
   the line?) — VLM judges are weak on motion, so motion stays with the numeric checks.

## 3. The gate: automatic checks every render must pass (no human sees a failing render)

Layout / design
- content-fit: no WARNING from `aep_template apply` (words too long) — shorten words or pick another template.
- **overlap lint**: per-layer on-screen boxes (engine `setOnly` isolation, as `edit_room/resolve_pins.py` does) at each word's settled
  frame; any text box overlapping another foreground layer that didn't overlap in the original = fail.
- **Instagram safe zone**: text and logos inside the central ~996x1400 (top ~210 px, bottom ~310 px, right ~84 px are covered by UI).
- **legibility**: text vs the pixels behind it, worst case (W3C G18/F83 method: compare to the lightest/darkest area behind the text),
  ≥ 4.5:1 body, ≥ 3:1 large; else dim/plate the background (our `bottom`/dim fits).
Motion
- pop-in / freeze / black detection vs the original template's same window (`pops.py`, ffmpeg blackdetect/freezedetect): only the
  template's own designed flashes may pop.
Audio
- VO: every script line present and in order (alignment), max gap between sentences, no clipped words; music ≥ ~10 dB under voice;
  loudness -14 LUFS integrated, true peak ≤ -1.5 dBFS.
File (broadcast-style auto-QC: resolution, frame rate, black/freeze, loudness)
- ffprobe: 1080x1920, 30 fps, duration = plan, audio stream present; a deliverable named 1080p must BE 1080p.
Copy
- caption built from the final script; every number/claim in the caption appears in the VO; handle = launch.back; ≤ 5 niche hashtags.

## 4. Learn the user's taste (so picks are right the first time)

- Every pick, select and render the user approves or rejects is logged (`gen.learn` already does notes/verdicts).
- **Taste model:** embed scene previews (CLIP/SigLIP-style) and rank candidates by similarity to approved minus rejected. Research shows
  5 liked + 5 disliked examples already predict a designer's preference ~79% of the time (PseudoClient), and personalised preference models
  beat averaged ones with far fewer examples (DesignPref). Feed it the forty_hours_sells verdicts first.
- **Rubric from notes:** every user note becomes a checkable rule (`gen.learn ... --rule`), so the same note never has to be said twice.

## 5. Posting

- Caption from the final script (§3 Copy); slot from Metricool best times once there's history, else Mon 2 pm / Wed, Thu 12:30 ET (metricool skill).
- Say the exact date back ("Wednesday 9 Dec, 12:30 ET") before scheduling when the user names a weekday.
- Ship as a Metricool **draft** + one tap to approve until 5 reels in a row are approved with no notes; then auto-schedule with a veto window
  (research: AI video production keeps a human sign-off before publish; judges flag, humans decide).

## 6. Speed (fewer rounds also means faster rounds)

- Second GPU backend: per-second serverless GPUs (Modal ~$0.001/s for an H100; RunPod per-second) running headless Chrome with GPU
  (Chromium documents server-side headless Linux with NVIDIA GPUs) — must be tested for WebGL before relying on it. Kaggle stays primary.
- Render only changed scenes (already a rule); previews at 540p, final once.

## 7. /rescene in ≤ 2 tries

Try 1 must be fully automatic and self-checked; try 2 absorbs the user's notes.
- **Cuts:** TransNetV2 beats PySceneDetect on gradual transitions (F1 0.967 vs 0.889 on BBC in NVIDIA's Cosmos report; 87% vs 65.5% in
  CineTrans) — add it to Route B's cut detector (owned .aep projects already give exact cuts).
- **Words and timing from video:** OCR per frame (text detection) for reveal times and caption text when there's no .aep.
- **Fonts:** an open Google-Fonts classifier (storia-ai font-classify; DINOv2 GoogleFontsBench ~86%) as the first shortlist, then the
  existing render-and-compare.
- **Fit loop by render-and-compare:** the params still off after extraction (positions, eases, scales) are optimised against the reel
  frames (today: parity scoring + manual; next: automatic search over the few free params, DiffVG-style differentiable fitting for shapes
  where it applies).
- **Every template ships ready for /gen:** content-fit graph (built), footage-slot frames + subject-aware cover crop + luminance match
  (todo: today /gen's build does it per run), motion check vs the reel before showing (rule), Edit Lab.
- Proof per template before it enters the library: `extract/test_fit.py` stress + parity score + motion check.

## Built 2026-12-01
- Final gate `gen/qc.py` (file, loudness, VO coverage + gaps, caption numbers, motion vs the original with a reasoned allow list,
  layout overlap + safe zone vs the original from the fit graph, legibility warnings). Caught on the shipped forty_hours_sells final:
  -16.5 LUFS (fixed by `gen/master.py` -> -14.6), and it fails the old 540p-called-final file and a caption number the VO never says.
- Voice: Jack John (ElevenLabs, eleven_v4) via `gen.voice`; ElevenLabs forced alignment for recorded takes (`gen.voice align`).
- `gen/slots.py` (script brief that fits the template), `gen/vo_plan.py` (automatic placement from word times), vidIQ context pack +
  first-try flow in the /gen skill.
- Still todo: taste model, engine-isolated overlap lint, TransNetV2/OCR/font-ID for Route B, second GPU backend.

## 8. Build order (most retries removed per hour of work)

1. Final QC gate (§3 File + Audio + Copy) — catches the 540p, caption and gap misses. Small.
2. Up-front brief + plan->script flow (§2.1–2.2) — removes the script/VO rounds. Small.
3. Forced alignment for uploaded VO (§2.3) — removes VO placement guesswork. Medium (model download host).
4. Overlap lint + safe zone + legibility (§3 Layout) — catches the rest of the layout notes. Medium (engine isolation exists).
5. Pop-in/freeze gate automated in the render step (§3 Motion). Small (scripts exist).
6. Taste model from verdicts (§4). Medium.
7. Footage-slot fit in /rescene templates (§7). Medium.
8. Self-critique VLM pass (§2.5). Small once 1–5 exist.
9. TransNetV2 + OCR + font classifier for Route B (§7). Medium–large.
10. Second GPU backend (§6). Medium; test first.

## Sources
- ElevenLabs TTS with timestamps: https://elevenlabs.io/docs/api-reference/text-to-speech-with-timestamps , https://elevenlabs.io/blog/new-text-to-speech-endpoints-with-timestamps
- torchaudio CTC forced alignment: https://pytorch.org/audio/2.1/tutorials/forced_alignment_for_multilingual_data_tutorial.html
- Self-Refine (NeurIPS 2023): https://arxiv.org/abs/2303.17651
- Multimodal judges flag, humans decide (video ads): https://arxiv.org/html/2611.13178 ; VLM judges weak on motion: https://arxiv.org/pdf/2510.07550
- Video metric vs human agreement: https://arxiv.org/pdf/2311.17982 , https://arxiv.org/pdf/2406.15252 , https://arxiv.org/pdf/2503.10076
- Personal preference from few examples: https://arxiv.org/abs/2105.14457 ; DesignPref: https://arxiv.org/html/2511.20513v1
- Auto-QC tools (checks list): https://mixinglight.com/color-tutorial/telestream-vidchecker-qc , https://github.com/rendiffdev/rendiff-probe , https://www.interrasystems.com/file-based-qc.php
- Instagram safe zones (third-party, verify in app): https://www.kapwing.com/video-editor/instagram-reels/safe-zone , https://www.trymypost.com/blog/instagram-reels-safe-zones-2026
- Reels ranking signals (watch time, sends/likes per reach): https://buffer.com/resources//instagram-algorithms/ , https://later.com/blog/instagram-reels-algorithm/
- Legibility on images: https://www.w3.org/WAI/WCAG21/Techniques/general/G18 , https://www.w3.org/TR/2014/NOTE-WCAG20-TECHS-20140408/G18
- Cut detection: https://arxiv.org/pdf/2008.04838 , https://arxiv.org/pdf/2501.03575 , https://arxiv.org/pdf/2508.11484
- Font ID: https://huggingface.co/storia/font-classify-onnx , https://arxiv.org/html/2602.13889
- DiffVG: https://people.csail.mit.edu/tzumao/diffvg
- Beat tracking: https://librosa.org/doc/0.10.2/generated/librosa.beat.beat_track.html
- Serverless GPU / headless Chrome GPU: https://cerebrium.ai/blog/2026-gpu-buyers-guide , https://chromium.googlesource.com/chromium/src/+/main/docs/gpu/server-side-headless-linux-chrome-with-gpus.md
- Agent reliability vs task length: https://metr.org/time-horizons/
