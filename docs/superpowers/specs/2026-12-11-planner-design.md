# LaunchBack Planner: design (Fri 11 Dec 2026)

Prototype: `planner-prototype.html` is a single-file build; its source is `planner-proto/` (`npm ci && npx vite build`). It uses demo data, and taps save locally.

## Why
One place for everything except production. It shows what's ready and acts on it, so `/gen` and `/rescene` start with no digging.

## Goals (v3 structure: plain words, 3 tabs)
- **Up next:** a "To sort out" box at the top (plain sentences), **Next to make** (one big card, one button), then **Coming up** (every post as a card with date, "in N days", its goal, idea, template and a 4-step bar: Idea → Template → Made → Scheduled). Tap a post to pick, swap or remove its idea.
- **Templates:** **Ready to use**, **Resting** (bar plus the date it's back), and **Still to build** (Drive sets: Building, Broken, Built). Whole videos only.
- **Ideas:** the spare ideas, filtered by goal, each with its best template as "Great fit: Hormozi". Tap one to schedule it into an empty post of the same goal, park it or delete it. Parked ideas are listed at the bottom.
- **Plain words everywhere:** TOFU/MOFU/BOFU are shown as **Reach / Trust / Sell**, with a one-line reason. No idea IDs, no percentages (Great / Good / OK fit), no "slots".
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
