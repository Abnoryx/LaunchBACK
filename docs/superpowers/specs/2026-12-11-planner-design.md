# LaunchBack Planner: design (Fri 11 Dec 2026)

**Live:** `/planner` on the library site (source `site/planner/`, API `site/app/api/planner/`). `planner-prototype.html` here is the frozen design prototype (demo data).

## Why
One place for everything except production. It shows what's ready and acts on it, so `/gen` and `/rescene` start with no digging.

## Goals (v3 structure: plain words, 3 tabs)
- **Up next:** a "To sort out" box at the top (plain sentences), **Next to make** (one big card, one button), then **Coming up** (every post as a card with date, "in N days", its goal, idea, template and a 4-step bar: Idea → Template → Made → Scheduled). Tap a post to pick, swap or remove its idea.
- **Templates:** **Ready to use**, **Resting** (bar plus the date it's back), and **Still to build** (Drive sets: Building, Broken, Built). Whole videos only.
- **Ideas:** the spare ideas, filtered by goal, each with its best template as "Great fit: Hormozi". Tap one to schedule it into an empty post of the same goal, park it or delete it. Parked ideas are listed at the bottom.
- **Plain words everywhere:** TOFU/MOFU/BOFU are shown as **Reach / Trust / Sell**, with a one-line reason. No idea IDs, no percentages (Great / Good / OK fit), no "slots".
- **Every action writes back** (it becomes a repo commit). The next `/gen` or `/rescene` reads it.

## v4: Apple HIG, dark, visual (user, Fri 11 Dec)
- **HIG metrics** (tokens at the top of `planner-proto/src/index.css`): the iOS type scale (large title 34/41 down to caption2 11/13), 16 pt margins, tap targets of at least 44 pt, concentric corners (card 26 with 12 padding gives a 14 thumb), rows of at least 44 with separators inset to the text, and iOS dark system colours (`#000`, `#1C1C1E`, `#2C2C2E`; blue `#0A84FF`, green `#30D158`, orange `#FF9F0A`, red `#FF453A`, teal `#40CBE0`, indigo `#5E5CE6`).
- **Motion:** everything morphs (View Transitions, iOS spring curve). Tabs slide the way the tab moved; a tapped preview grows into its sheet and shrinks back on close; a calendar day's cover grows into the day card; months slide; ideas and templates fly to their new place on filter, park or delete. Big saves (schedule, remove idea, slide to use early, Drive actions, reset) play the kit's full wave: `sweepPage` with the reference site's own landing turn (ring from the pressed control, kit palette, edge colour, full 1.5 s lean); the slide also leans the page as it is pulled (`pullPage`). Every save shows a toast. No visible scrollbars; sheets fit without inner scrolling. Reduced motion turns all of this off.
- **Visuals over words:** every template, post and idea shows a 9:16 preview of the reel that template made. These are PostZen media URLs loaded at runtime and never stored in git. "Needs you" is shown as icon tiles, fit as 3 bars, and status as an icon (✓ scheduled, hammer = being made, bulb = idea picked, dashed + = open).

## v5: easier to understand (Sat 12 Dec)
Based on NN/g heuristics (visibility of status; recognition over recall) and how Buffer, Typefully and others show a post's pipeline:
- **Step bar on every post:** Idea → Template → Made → Scheduled, coloured by status, labelled on big cards.
- **Every screen says what it is for** in one line under the title.
- **Next to make** shows "in N days", the template, the step bar and the next step ("run /gen to make it").
- **Plain words:** "4 posts need an idea", "Drive set broken", "Great fit: Hormozi", "Being built · step 2 of 5", "free Fri 25 Dec". No run ids or jargon.
- **Calendar opens on the next post**, so the day card is never empty.
- **No dead ends:** an idea with no free post says why and offers Park.
- **Reset** moved to the bottom as "Reset demo".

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
- **Look:** iOS 26 dark mode, following Apple HIG: black `#000` background, `#1C1C1E` grouped cells, the HIG type scale, 16pt margins, 44pt tap targets, concentric corners (26/14). System colours mark status: gray posted, green scheduled, orange being made, blue idea picked, red needs idea. No ui-ux-pro-max.
- **Calendar tab:** a month grid where each post day is a round cover of its video, ringed in its status colour, with a check once posted or scheduled; an empty slot is a dashed red +. Tapping a day slides a glass card into view with the preview, date, time, goal and hook, plus Pick or Swap idea. A legend sits under the grid.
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
