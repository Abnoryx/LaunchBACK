# LaunchBack video workflow

Short-form reels for LaunchBack, built in our own WebGL engine. Everything lives in `workflows/video/`.

- Rules and state: `workflows/video/REQUIREMENTS.md`, `ROADMAP.md`, `HANDOFF.md`
- Skills: `/rescene` (reel or .aep -> templates) and `/gen` (script -> finished reel)

## LaunchBack app (`/site`)
A password-protected app at launchback.vercel.app (Next.js on Vercel, root directory `site`): the Planner (`site/planner`, built to `site/public/planner/index.html`) is the home page. Tabs: Next, Plan, Library, Ideas, Rescene, Audio, Post. Every action is one commit on `main`. Env: `GITHUB_TOKEN` (Contents read/write on this repo), `ADMIN_PASSWORD`, `REPO=abnoryx/launchback`.
