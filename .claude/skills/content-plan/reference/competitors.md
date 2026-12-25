# Competitor study and clarity test (user, 25 Dec 2026)
User: "While ideating and scriptwriting you need to ... analyze competitors and whatever did well for them", because "our last reels are honestly very confusing to the average content creator". Required before any idea is suggested and before any script is written.

## 1. Study (weekly brief step 3, `/gen` steps B and C2)
Tool order: Scrapecreators connector (reel search, a creator's reels, transcripts) → vidIQ (outlier search, `vidiq_video_transcript`; check the balance and the weekly budget) → saved studies in the bank and run folders. If none is available, say the idea has no competitor evidence. Never fill the gap from memory.
1. Find 3-5 reels on this topic that beat the creator's own usual views. Prefer accounts that talk to creators who teach. Skip income-claim and side-hustle reels.
2. For the best 1-3, get the transcript. A caption or a view count alone doesn't show how the story is told.
3. Save to `gen/runs/<run>/competitors.md` (ideas: the brief's Research section):
   | Reel URL + date | Views, x median | First line (verbatim) | Story in one plain sentence | Order of beats | Why it likely worked (our guess) | What we take |
4. Take the structure: hook type, order of beats, the comparison it uses. Never take the wording, footage, story or numbers.
5. Name our twist: what changes for a creator who teaches and has nothing to sell.

## 2. Plain story first (`/gen`, before the group is chosen)
Write the reel as 3-4 everyday sentences: who it's about, what goes wrong, why, what to do. If that isn't clear, no template will save it. Pick the group that fits this story.
- One idea and one picture from start to end. Introduce no second metaphor.
- Everyday words. Banned unless explained in the same line: signal, demand, supply, operator, buying signal, vanity metrics, path, offer, validate.
- Every line follows from the one before it. Say who "it", "they" and "that" are.
- One action at the end, and it matches the story.
- The template's on-screen words never decide a line. If a scene doesn't fit the line, change the scene by hand with the `motion` skill (`motion/reference/refit.md`), not the line. Drop it only if a refit can't work.

## 3. Clarity test (after the script is fitted, before the user sees it)
Give a fresh agent ONLY the spoken lines, no brief, and ask it to answer as a creator who teaches a skill and doesn't know LaunchBack:
1. What is this about, in one sentence? 2. Who is it for? 3. What should I do next? 4. Which line lost you?
Pass = 1-3 match the plain story and nothing is named in 4. Otherwise rewrite and use a new agent. Show the answers with the script. This checks clarity; it doesn't predict views.
