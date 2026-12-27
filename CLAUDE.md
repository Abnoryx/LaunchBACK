# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

---

**Read every rule first (user, 2026-12-12):** before acting on any step, properly read all rules and instructions that govern it: this file, `workflows/video/REQUIREMENTS.md`, `workflows/video/HANDOFF.md`, the skill's SKILL.md and its reference file for that step. Never act from recall. Repeated Sun 27 Dec 2026, for every bot, current and future: "all bots must read full instructions and memory and the repo or skill its designated to before doing any work", "And follow it throughout". So: read the project instructions and project memory too, whole files, before the first step; and never skip, reorder or swap a step silently. If one has to be skipped, say so in the same reply that shows the work.

**Video workflows:** before any work under `workflows/video/`, read `workflows/video/REQUIREMENTS.md` (the user's standing rules) and `workflows/video/HANDOFF.md` (current state, live/scheduled posts, how to restore what is not in git). Skills: `/rescene` (reel -> templates), `/gen` (script -> reel), `motion` (how anything moves, with a check, and how to refit a template scene that does not suit the idea), `metricool` (posting, scheduling and analytics through the Metricool connector); each has a short SKILL.md plus `reference/` files read at the step that needs them. Keep REQUIREMENTS and HANDOFF current yourself so every new chat starts with full context — the user should never need to paste a handoff. Replies: short, structured, status block at the end.

**Learning loop (user, 2026-12-25: "set yourself up in a way that you get better by every use"):** every job, without being asked.
1. **Before:** read the learnings file for the job (table) and say in one line which past notes apply.
2. **During:** the user corrects, rejects or approves something -> log it in the same turn: their exact words, then what changed.
3. **Same correction twice** -> a log line wasn't enough. Make it a rule in REQUIREMENTS or the skill, and an automatic check where code can test it (`gen.learn note --rule`, `gen/rules.json`, `gen.motion`). A new rule replaces the old one everywhere: grep for the old wording and fix every copy.
4. **After:** update HANDOFF and `posts.json`, commit, push. Work that isn't on `main` is lost to the next chat; if a push is refused, say so first in the reply.
5. **Mondays, or the first content job of the week:** read Metricool (read-only) and fill the cycle file's Review table. With under ~100 people reached, write "too few to judge" and change nothing.

| Job | Read first and write to |
|---|---|
| `/gen` reels, scripts | `workflows/video/gen/LEARNINGS.md` via `python3 -m gen.learn note` |
| `/rescene` | `workflows/video/extract/BATCH_LEARNINGS.md`; engine gaps in `extract/LEARNINGS.md` |
| Motion | "Verdicts" in `.claude/skills/motion/reference/evidence.md` |
| Ideas, calendar | bank status (`content/ideas/bank.md`) and the cycle file's Review table |
| How the user wants to work | `workflows/video/REQUIREMENTS.md` |

**Git:** all pushes go to `main` unless the user says otherwise (user rule, 2026-12-01). Merge `origin/main` in first; never force-push `main`.
