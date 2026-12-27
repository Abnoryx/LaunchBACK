# Video workflow: the user's standing rules

These rules came from the user; dates are when each was said. Keep this file current. Where two rules clashed, the later one is kept and the clash is noted. Skills: `.claude/skills/{gen,rescene,metricool}`.

## Before anything
- Read every rule and instruction properly before acting: CLAUDE.md, this file, HANDOFF.md, the skill's SKILL.md and the reference file for the step. Re-check the rule for each step, not from memory (12-12). Example of the miss: after approval of the round-1 540p the next step is the full-res final, not an Edit Lab.

- When the user asks for the full-res render, every scene is approved: go straight to full-res, then publish every scene to the library as `approved` (no Edit Lab, no draft by the SSIM bar) (12-12).
- **Full-res = auto-save (12-13):** as soon as a full-res render the user asked for is done and checked, publish it to the library and do the rest of that step yourself (previews, `gen.embed`, Kaggle backup, HANDOFF), without waiting for 'approved' or 'save it' (user: 'if I ask for a full res render it should auto save to library and whatever').

## Talking to the user
- Short, plain and structured: bullets or tables, no jargon walls, no thinking out loud (11-22, 12-05). The user is often on a phone.
- End every reply with a short status block: what is happening now, what waits on the user, and what's next (11-21).
- Send anything visual with `SendUserFile`, because the user can't open repo paths (11-28).
- Put VO scripts and captions in a plain code block: spoken lines inside, notes outside (11-30).
- Report honestly: scores, what failed, what was approximated.
- Remind the user of `ROADMAP.md` after a few rounds of tweaks.
- Keep the user's personal info private.

## Style goal
- Copy the exact style of the EarnEdits templates (first "The Psychology Trick", `r1.mp4`), with a **red accent** instead of their green.
- **1:1 bar:** you can't tell ours from the original side by side. The scorer's floor is SSIM 0.80 on paper/text and 0.70 on dark/asset-heavy shots; aim higher. A literal 1.0 isn't the target.
- **Original touch picks** (11-21), applied through template params and never by editing the template:
  1. Brand motion kit: red accent, LaunchBack arrow, the arrow whip, the end logo sting.
  2. One font pairing and one caption style.
  3. Our VO, beats and SFX.
  4. Our own prop world in one look.
  6. Our own finish.
  - Not chosen: 5, the open-loop ending.

## Licence and files
- EarnEdits .aep scenes may be used exactly: layouts, animation, effects, assets (11-21). The user has a subscription and will add more sets (12-05).
- Their files, fonts and renders of their scenes **never go in git** (use, not redistribution). They live in `/home/user/tpl`, backed up privately to Kaggle (`kgl.tpl_backup`).
  - Start of any video chat: if `/home/user/tpl` is missing, run `restore`.
  - After a rescene changes it, run `backup`. `backup` refuses in a container that never restored.
- Our own small generated assets, code, run files and learnings go in git. Finished reels are kept as the Blob URL noted in `posted.md` (the file Metricool posts from; reels posted through PostZen before 18 Dec were copied to Blob `posted/`).
- The Kaggle user name comes from the environment's `KAGGLE_USER`; never write it in the repo.
- No AutoAE preset renders (they carry watermarks, and we don't remove watermarks).
- Other creators' reels are reference only: measure them, never copy their pixels.

## Building (/rescene and /gen)
- **One instruction = one change (user, 24 Dec 2026: "I meant keep everything the same just do what I said").** When the user asks for a change to a scene, keep its text, colours, assets, timing and length, and do only that. Extra ideas go in a short list, not in the build.
- **Final renders run twice (12-08):** start the full-res render on Kaggle AND on local CPU at the same time, as a backup (user: 'you have to run on kaggle as well as cpu for backup'). Ship whichever finishes first complete.
- **Template-first:** each scene is built once as a parameterised template, proven against the reel, then reused.
- **Library of everything:** shots, transitions, camera moves, type, fonts, palettes, eases, finishes, assets, SFX, music.
  - It grows only after the user approves a full-res final, or says "save it" (11-22); since 12-13 a full-res render the user asked for is saved automatically once done.
  - Everything in the library is usable by /gen automatically. No score or approval stat biases the shot choice; only the fit to the script does (11-23).
- **/rescene source (12-10):** a bare `/rescene` (no context) = the next set in the user's Google Drive not yet done (one folder per set: .aep zip + reel; earliest-uploaded white folder first). When a set is rescened (round-1 templates built), colour its Drive folder **red**; white = not done. Integrity-test each zip after download.
- **/rescene needs the .aep for now (12-25):** the user liked the video-only rebuild of "The Scream", but it lacks the textures and small movements that make a reel look polished. Stick to sets with an .aep; video-only may be tried again with a later model, when the user says so.
- **/rescene:** batch for round 1, then by hand (11-29). At most 2 tries (12-01). Don't ask between agreed pipeline steps (11-21).
- **Render rounds** (11-22):
  - Each scene renders separately, then they are stitched.
  - **Review rounds are 480p now (480x854), user 23 Dec: 'do 480p bruh not 1080'.** Read '540p' below and in the skills as 480p. The full-res final is still only on their ask.
  - **Movement: not stiff, not AI (user 23 Dec: "very stiff", then "the movement looks very ai", then "no smoothness, weird stops").** Weight, not wobble; and every move ends in a small micro movement that runs out, never a dead stop. Everything animated follows the `/motion` skill: motion plan first, `python3 -m gen.motion` must PASS before a render.
  - **Refit scenes that don't fit (user 23 Dec):** "If a certain scene from any template doesn't fit the idea or looks odd or weird, add your own movements, assets and everything to make the scene fit the given idea." On a per-run copy, never the saved template. How: `.claude/skills/motion/reference/refit.md`.
    - **The scene bends to the script, not the script to the scene (user 25 Dec):** if the video doesn't fit the script Claude wrote, use the `/motion` skill and change the scenes by hand until it fits: words, props, action, or a new scene. Never bend a clear line to keep the template's on-screen words.
  - Round 1 at 540p, plus my own review fixes.
  - Round 2 at 540p re-renders only the changed scenes and takes the user's notes plus my fixes.
  - The final is full-res, at 1080x1920. Check it with ffprobe.
- **Preflight before the first 540p (12-09):** check 2-5 times frame by frame at 30 fps until there are no visual inconsistencies (user: 'at least 2 to 5 times until it looks perfect at 30 fps ... before the first 540p render'). Minimum 2 passes; the last must need no fix; after 5 with findings, stop and ask. Tool `gen.preflight`, loop `.claude/skills/gen/reference/preflight.md`.
  - **Opus no-change = go (12-11, replaces 'minimum 2' when it applies):** if the Opus advisor judges ANY pass (pass 1 included) perfect with no changes needed, skip further passes and go straight to the 540p (user: 'If any of the preflight gets a perfect no changes remark by opus just go straight to the 540p'). Otherwise the 2-5 loop above holds.
- **App jobs (12-13):** a job queued from the Planner (Rescene tab) runs as autopilot with the full skill and no quality shortcuts (user: "Auto queue but u don't wanna lose any quality"). Its stop points become a question in the app (`jobs.q ask`). Notes come from the app's simple Edit Lab and queue the next round automatically. Runner steps: `jobs/RUNNER.md`.
- **Autopilot (12-11):** when the user says 'autopilot', run the agreed steps end to end without check-ins; stop only at the rules' own stop points (pass 5 with findings, approvals, posting).
- **Check twice before showing** (Michelin v0):
  - Do two passes: a frame strip every ~3 frames, plus every cut at full rate.
  - Look for: text readable and on screen, props right, transitions clean, nothing that pops in or sits still where the original moves.
  - Say what was checked.
- **/gen uses ONE group** (one rescened reel), in the original order (11-24).
  - Cut unused scenes from the end, never pad (11-28).
  - Drop a scene only when sure, and say which and why (12-01).
  - One filler scene is allowed only for a real gap.
- **No same group twice in a row:** a group rests **30 days** after use (11-28; 7 days until 12-07, then 30 days: user "it's gonna be too soon"). Ledger: `gen.usage`.
- **Reused set = same scenes, new pictures and light (12-27, replaces the 12-26 "new look" rule):** "Bro not replace everything else / Just replace the assets and bg or lighting In a way that it looks different". Then: "Yes change it". From 12-26 it keeps: "always when reusing a video make it look unique using the skills so it doesn't look repeated".
  - Any set an earlier reel of ours used, also after its 30 days of rest. Scenes stay recognisable: layout, words' place, what the props do, camera, timing. New: the pictures and props (real, never drawn or AI-looking) and the background or lighting.
  - Show 3 to 4 key scenes next to the old reel before the full build. How: `.claude/skills/gen/reference/unique.md`.
- **Script fits the template (12-07):** write the VO script to the chosen template group's own scene count and timing (one line per scene, sized to each scene's length) BEFORE the user records. A take recorded for another group's timing is re-recorded, not forced. Reason: sync.
- **One ease:** `gen/config.json` `ease`, currently `quad_out` (11-24). The user never asked to remove it (12-05).
- **Texturing: DROPPED (user 2026-12-06 "Forget texturing").** No texture work, plans, sheets or lab features unless the user re-opens it. `library/texturing.md` is archived only.
- **Transitions:** only the user's reel DVR92iPjRIw (11-24): swipe, mask zoom, shape reveal, momentum match cut, shape morph, difference glitch (at most once), and hard cut.
  - **Execution (user 2026-12-06), full spec `library/transitions_motion.md`:** every transition is a **box cut** (hard-edged box mask; interpretation assumed, user to confirm) with **heavy motion blur** (directional + radial, shutter 360, `--samples 4+`), and scenes get the **depth effect** (3D camera dolly-back after each cut plus per-depth DOF / focus pull; text stays in focus).
  - Scenes render at full length.
  - Other reels are lessons only (`research_notes/reels_2026-11-24_user_refs.md`).
- **Layout holds with our words** (11-28, 11-30):
  - Nothing overlaps or runs into photos.
  - Holders hug their words.
  - Templates store a content-fit graph, proven by `extract.test_fit`.
- **Assets** (11-25, then 11-28; the later rule wins):
  - Use REAL screenshots, photos and B-roll whenever they exist (our own pages, user files, free-licence with credit). Generated assets are the last resort and never imitate a real screenshot.
  - Replace the original's off-topic or third-party assets; never leave a slot blank.
  - Handle `launch.back`. Mark: `library/assets/launchback_mark.png`.
- **Spend:**
  - Higgsfield: ~0.75 credits per image and ~35 per 5 s video, hard cap 100 per project. Quote the total first.
  - If Higgsfield is out, give detailed copy-paste prompts instead (12-02).
  - **Order (12-07, user: "I never said to do that"):** 1) search online properly for an existing asset (free platforms, free licence) 2) ONLY if none exists, generate it with Higgsfield. Code-drawn stand-ins (PIL cards, plain backgrounds) are NOT the default; use them only for plain fills (flat backgrounds) or when both fail, and say so.
- **GPU work goes to Kaggle** (11-21). Tell the user when a job starts running, and if it is queued for more than 20 min (11-22).
  - Small re-renders (≤6 scenes, 540p) and long queues use the local CPU.
  - Use `--max-wait` to stop waiting and collect later.

## Audio
- **Pacing:** the template's original timing is never time-warped (11-30). The VO is cut only in its own breaths, and each line starts as its scene's words come in (`gen.vo_plan`).
  - No pauses inside a sentence or at the end, and no word-sized chops.
- **Script order** (12-01 replaces 11-30):
  - The script is written to the template's slots BEFORE the build (`gen.slots`), at about 2.45 words/s (the user's measured takes).
  - Slots set the length of each line, not its words: the on-screen words are changed to match the script (user 25 Dec). If a build still changes on-screen words, the script is re-checked before recording and must stay clear.
- **VO:**
  - Written for ElevenLabs Eleven v4, with [bracket directions] inline.
  - Either the user records it, or a voice is generated by API. The usual voice is **Nathaniel C - Expressive Social Media Creator** (user, 12-23; earlier: Jack John). A take in another voice: say so before using it. The free plan can't use library voices over the plain API, but the ElevenLabs connector (`creative_generate_speech`, eleven_v4, voice id 8CjmkufHc22WbMZEBHbm) can, about 1 credit a character (checked 27 Dec). Generate only when the user says so; otherwise the user records.
  - Word timings come from forced alignment (`gen.voice align`).
  - A Higgsfield placeholder voice only if ElevenLabs is down, and quote first.
- **SFX:** the user's EarnEdits pack, never synthesized (11-30).
- **Music:** a subtle original instrumental, ~10 dB under the voice and ducked 6 dB more.
- **Master:** `gen.master`, −14 LUFS, true peak ≤ −1 dBFS.
- **No silent reels** posted unless the user says so (11-29).

## Review and posting
- **Edit Lab:** on every version EXCEPT the final full-res (11-26; scope 12-05). One lab per run, at the same URL.
- **Selects:** send `selects.mp4` before the build sign-off (11-28).
- **Plan first** (12-07): `/gen` reads the content plan (slot, funnel stage, type, idea, CTA, proof rule) before making anything, and the script follows the stage's rules. Details: `.claude/skills/gen/SKILL.md` step P.
- **Competitors first, then clear (12-25):** ideas and scripts start from what did well for competitors, and an average content creator must understand the reel on the first watch (user: "our last reels are honestly very confusing to the average content creator"). Steps: `.claude/skills/content-plan/reference/competitors.md`.
- **Ideas are true stories with a surprise, not another lecture (12-26):** two ideas in a row were turned down ("Pick a different idea", "I need a better idea brev"); both said "people ask you, you have nothing to sell, make a course" through an invented picture. Pitch 3 ideas with different stories, facts checked, and say where the proof is thin.
- **Virality check** (12-13): every future reel goes through the Higgsfield virality predictor after `gen.qc` PASS, before it is sent for review. Details: `.claude/skills/gen/SKILL.md` step F2.
- **/gen first-try flow** (12-01): brief, vidIQ top 5 ideas, the user picks, template, script fitted to slots, approval, VO, build, `gen.qc` PASS, Edit Lab, post after a yes.
- **Posting:**
  - Never publish, schedule, change or delete without the user's ask in that turn.
  - Show exactly what goes out, and repeat the exact weekday and date (12-04 lesson).
  - Every post gets a caption, 3–5 ICP hashtags and a first comment, written with vidIQ and the fullest context (12-02).
  - No Instagram title (12-05).
  - Targeting comes from the ICP in `.claude/skills/metricool/icp.md`.

## Models and agents
- The user runs video chats with `/model opusplan` (12-04). Claude can't switch models itself; if the session is on something else, say so once.
- Creative direction (ideas, script critique, scene plan, reading a rejected shot) comes from Opus, via the plan model or an Opus subagent (`model: opus`). Mechanical work doesn't need it.
- One job at a time; avoid fan-outs of many agents (usage). A single advisor subagent is fine. Use /roast's council only when the user asks for it.

## Git
- Push to `main` unless the user says otherwise (12-01; replaces 11-22's "session branch then fast-forward"). Merge `origin/main` first and never force-push. Also push the session branch.

## Open asks
- Fonts wanted from the user's own computer: Kokila, Didot, Bradley Hand, Times, Helvetica. Coolvetica regular is supplied.
- After Effects later: keep templates portable to AE.

- **Texturing (2026-12-06):** dropped by the user ("Forget texturing"); the 12-05 method in `library/texturing.md` is archived, not to be used.
- **Transitions execution (2026-12-06):** box cuts + heavy motion blur on all transitions, depth effect rule: `library/transitions_motion.md`.
- **Posting tool: Metricool (user 2026-12-18).** PostZen is gone. Post, schedule and read analytics only through the Metricool connector (free plan: no API, 20 posts a month, Instagram Business/Creator via Facebook). Reels carry their audio inside the mp4 and never use interactive stickers, so Metricool auto-publishes them. The app queues post requests; the job runner does them. Leave PostZen's old posts alone. Rules: `.claude/skills/metricool/SKILL.md`.
- **Job runner fires on events (user 2026-12-18):** no hourly schedule. The app wakes the runner through its API trigger when it adds a job (`site/lib/fire.ts`).
- **Posting slots (user 2026-12-06):** ONLY Mon 2:00 pm ET, Wed 12:30 pm ET, Thu 12:30 pm ET (Friday dropped, Thursday researched replacement). Never post any other day or time. Details + sources: `.claude/skills/metricool/SKILL.md` "When to post".

- **SFX pack in git (12-08):** the EarnEdits SFX pack lives in `library/sfx/` (the GitHub repo is public, checked 25 Dec; making it private is the user's call; user asked to save it so no chat asks again). Exception to 'bought media never in git' for SFX only; templates, fonts and renders still stay out.
