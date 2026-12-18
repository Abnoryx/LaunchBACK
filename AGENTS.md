# AGENTS.md

Entry point for any AI agent (Codex, Cursor, Gemini CLI, Copilot, Jules, Amp, …). Claude Code reads `CLAUDE.md` instead; both lead to the same files, so every agent works from one source of truth.

## Read first, in order
1. `CLAUDE.md`: repo-wide working rules (they apply to every agent, not only Claude).
2. `AI_CONTEXT.md`: project index and reading order.
3. Before any work under `workflows/video/`: `workflows/video/REQUIREMENTS.md` (the user's standing rules) and `workflows/video/HANDOFF.md` (current state).
4. `docs/AGENT_PORTABILITY.md`: how to run the skills if you are not Claude (tool map, services, keys).

## Skills
- Live in `.claude/skills/<name>/SKILL.md` (also reachable as `.agents/skills`). Open Agent Skills format.
- When the user types `/<name>` or the task matches a skill's `description`, read that SKILL.md and follow it, reading its `reference/` files at the step that needs them.
- Main ones: `rescene` (reel -> templates), `gen` (script -> reel), `metricool` (posting + analytics via the Metricool connector), `content-plan` (what to post).

## Rules that never change
- Replies: short, structured, status block at the end.
- Git: push to `main` unless the user says otherwise; merge `origin/main` first; never force-push `main`.
- Keep `REQUIREMENTS.md` and `HANDOFF.md` current yourself; new rules from the user go there, not only in your own memory, so every agent sees them.
