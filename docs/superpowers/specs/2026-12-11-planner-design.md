# LaunchBack Planner: design (Fri 11 Dec 2026)

Prototype: `planner-prototype.html` (same folder). Open it on a phone. It uses demo data, and taps save locally.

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
- **Look:** iOS style, dark, with liquid glass on the header, tab bar, hero cards and sheets. iOS 26-style scroll-edge fade under the bars. No ui-ux-pro-max.
- **Glass engine:** one WebGL canvas that refracts a static wallpaper. It is redrawn **only** on scroll, resize, tab change or sheet animation. Resolution is capped at 1.5x, at most 8 glass panels, and there's a CSS blur fallback with no WebGL.
  - Why: the reference (Liquid Glass UI, bilalgursen) runs a render loop every frame and on pointer moves at full resolution, which causes the lag.
  - Measured: 60 fps when scrolling, 0 redraws when idle.
- **Data in:** each session writes `workflows/video/planner_status.json`. It holds video names, last use and return dates, Drive set states, and idea-to-video match scores. No bought media.
- **Data out:** site actions edit `content/ideas/bank.md`, `content/calendar/*.md` and the status file through the GitHub API, one commit per action.

## Left to the builder
- Real match score: `gen.groups` fit (length and text capacity) plus stage mood, computed in-session.
- Parsing and writing the markdown tables safely.
- Moving the prototype CSS and JS into `site/` as components.
- Repo privacy is done by the user on GitHub, since this session can't change it.
