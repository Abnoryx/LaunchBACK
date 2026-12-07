# LaunchBack — AI Context Entry Point

This file is the starting point for an AI assistant working on the LaunchBack repository. It is an index and operating guide, not a replacement for the source documents.

## Source of truth

- Repository: https://github.com/Abnoryx/LaunchBACK
- Default branch: `main`
- Project scope documented in this repository: LaunchBack short-form video production workflow and its supporting WebGL engine, reusable template/asset library, skills, and library site.
- Read the files linked below before making claims or changes. Do not infer undocumented business details, current account balances, or task status.

## Read first

1. [README.md](README.md) — project overview and library-site setup.
2. [CLAUDE.md](CLAUDE.md) — repository-wide working rules; includes the required video workflow reading order.
3. [Video standing rules](workflows/video/REQUIREMENTS.md) — user's production, creative, audio, review, posting, and privacy rules.
4. [Current video handoff](workflows/video/HANDOFF.md) — dated operational state, current runs, scheduled posts, limits, and open items. Treat this as time-sensitive; verify against current tools before acting.
5. [Video roadmap](workflows/video/ROADMAP.md) — agreed direction and milestones.

## Playbooks and detailed operating documents

- [Video production improvements/playbook](workflows/video/IMPROVEMENTS_2026-12.md)
- [Content-plan skill](.claude/skills/content-plan/SKILL.md)
- [Generate a reel skill](.claude/skills/gen/SKILL.md)
- [Rescene a reference reel into templates](.claude/skills/rescene/SKILL.md)
- [PostZen posting skill](.claude/skills/postzen/SKILL.md)
- [PostZen ICP](.claude/skills/postzen/icp.md)
- [Session notes, 2026-12-01](workflows/video/SESSION_NOTES_2026-12-01.md)
- [Extraction plan](workflows/video/EXTRACT_PLAN.md)
- [Overnight notes](workflows/video/OVERNIGHT.md)

## More repository context

- The `workflows/video/` tree contains the production engine, generation/extraction tools, library, run records, study notes, reports, and supporting files. Browse the repository tree for the full inventory.
- `.claude/skills/` contains task-specific skills and reference material. Read the relevant skill and its referenced documents at the point of use.
- `content/` contains content planning material. Read the current plan/calendar before proposing or creating content.
- `site/` contains the library-site application. The README documents its deployment setup.
- `docs/superpowers/` contains project specs and plans.

## Working rules for any AI

- Start with the source documents above. For video work, follow `CLAUDE.md`'s required reading order: read `REQUIREMENTS.md` and `HANDOFF.md`, then the skill for the task.
- Keep the user's explicit constraints intact. Do not publish, schedule, modify, or delete posts unless the user explicitly asks in the current turn.
- Do not invent project facts, results, costs, credentials, approvals, or current status. If information is missing or stale, say so and ask or verify.
- Treat dated handoff/session notes as historical snapshots, not guaranteed current state. Prefer newer source documents and live verification.
- Preserve existing work; make only changes required by the request. Never force-push.
- Private reference footage, purchased template files, credentials, and other materials excluded from Git are not included in this repository. Do not claim this link contains those assets.
- If a requested detail is not documented here or in linked source files, label it unknown rather than filling the gap.

## Share link

Give another AI this file first:
https://github.com/Abnoryx/LaunchBACK/blob/main/AI_CONTEXT.md

For a raw Markdown version:
https://raw.githubusercontent.com/Abnoryx/LaunchBACK/main/AI_CONTEXT.md

The repository is public. Anyone can read its contents. This entry point links to the documented context; it does not guarantee that every AI will automatically ingest every file. Ask the AI to follow the links and read the relevant source documents.
