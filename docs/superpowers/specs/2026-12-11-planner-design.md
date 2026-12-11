# LaunchBack Planner: design (Fri 11 Dec 2026)

Prototype: `planner-prototype.html` is a single-file build; its source is `planner-proto/` (`npm ci && npx vite build`). It uses demo data, and taps save locally.

## Why
One place for everything except production. It shows what's ready and acts on it, so `/gen` and `/rescene` start with no digging.

## Goals
- **Today:** the next slot with its idea and best video, a "needs you" list, and totals.
- **Videos:** "For /gen" shows whole videos (never single scenes) with a 30-day rest ring and their return date. "To rescene" shows the Drive sets (in progress, broken, built).
- **Ideas:** the reserve, with a stage filter and the best-matching video plus match % on each idea. Actions: put in a slot, park, drop.
- **Plan:** the slots by week, with the stage colour and status. Tap an open slot to pick an idea from that stage.
- **Every action writes back** (it becomes a repo commit). The next `/gen` or `/rescene` reads it.

## Non-goals
Production: rendering, VO, Edit Lab, posting. Single-scene views. Live Drive or PostZen calls from the site.

## Anti-goals
- Any lag: it must stay at 60 fps when scrolling and do zero work when idle.
- Showing bought template files (licence).

## Approaches
- **A. A Planner inside the existing `/site` (picked).** It reuses the password, Vercel and the commit API, and can be added to the iPhone home screen.
- B. A Claude artifact: its data would live outside the repo, so it needs syncing.
- C. A new app: duplicates the login and write logic.

## Decided
- **Look:** iOS 26 system style. Light grouped background `#F2F2F7`, white inset cells, SF font, system blue `#007AFF`, system colours per stage (TOFU teal, MOFU orange, BOFU indigo). No wallpaper colour. No ui-ux-pro-max.
- **Glass:** the real **Liquid Glass UI** components (MIT, bilalgursen/liquid-glass), copied verbatim into `planner-proto/src/components/liquid-glass/`. Used: `GlassTabs` (tab bar and segment controls), `GlassButton`, `GlassDialog` (sheets), `GlassSlideToConfirm` (reuse a resting video), `GlassToaster`.
  - The lag on their docs site comes from many live demos on one page. Here the glass sits only on controls, nothing is `live`, and a scroll-edge fade keeps content from moving under the tab bar.
  - Measured: 62 fps when scrolling, about 1 draw a second when idle.
- **Stack:** React 19, Tailwind 4 and `@ui-sdk` (the library needs them). The live build moves `/site` to React 19, or runs the Planner as its own Vite app on the same Vercel project.
- **Data in:** each session writes `workflows/video/planner_status.json`. It holds video names, last use and return dates, Drive set states, and idea-to-video match scores. No bought media.
- **Data out:** site actions edit `content/ideas/bank.md`, `content/calendar/*.md` and the status file through the GitHub API, one commit per action.

## Left to the builder
- Real match score: `gen.groups` fit (length and text capacity) plus stage mood, computed in-session.
- Parsing and writing the markdown tables safely.
- Choosing between moving `/site` to React 19 and running a separate Vite app.
- Repo privacy is done by the user on GitHub, since this session can't change it.
