# LaunchBack App Rename Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The site is one app named "LaunchBack": the Planner is the home page and the old Library page and its routes are gone.

**Architecture:** Next.js (`site/`) serves the Vite-built Planner (`public/planner/index.html`) through a rewrite. Root `/` is rewritten to it; `/planner` redirects to `/`. Old domain redirects to the new one at the Vercel domain level.

**Tech Stack:** Next 14, Vite planner, Vercel REST API (proxy-authenticated).

**Spec:** approved in chat 2026-12-14 (short design): Planner at `/`, `/planner` forwards; remove old page + library/delete/notes/upload/file routes; name "LaunchBack" everywhere; Vercel project `launchback`, domain `launchback.vercel.app`, `launchback-library.vercel.app` forwards.

## Global Constraints
- Keep routes: planner, jobs, audio, post, login. Keep password login.
- Name copy: exactly "LaunchBack".
- Push to `main` with ff-only (Ignored Build Step cancels merge commits).

## Review Focus
- Logged-out visit to `/` → `/login`, then back to `/` (Planner).
- Old bookmark `launchback-library.vercel.app/planner` → lands in the Planner on the new domain.
- Login cookie is per-domain: the user logs in once on the new domain.
- Vercel name `launchback` taken → use nearest free name and report.

---

### Task 1: Planner at root, old Library removed, renamed
**Files:** Modify `site/next.config.js`, `site/app/layout.tsx`, `site/app/login/page.tsx`, `site/planner/index.html` (title), `site/package.json` (name), `README.md` (Library site section), `site/lib/gh.ts` (drop exports only the removed routes used). Delete `site/app/page.tsx`, `site/app/api/{library,delete,notes,upload,file}/`, `site/components/GlareHover.*` (only the old page used it).
- [ ] next.config: rewrites `/` → `/planner/index.html`; redirects `/planner` → `/` (permanent false).
- [ ] Titles: layout `LaunchBack`, login heading `LaunchBack`, planner `<title>LaunchBack</title>` and `apple-mobile-web-app-title`.
- [ ] Verify: `npx next build` compiles; `node --test lib/*.test.ts` passes; `npm run build` in `planner`; `next start` + curl: `/` (with cookie) returns the planner HTML, `/planner` 307 → `/`.
- [ ] Commit + ff-only push to main.

### Task 2: Vercel project + domain
- [ ] PATCH `/v9/projects/{id}` `{name:"launchback"}`; POST `/v10/projects/{id}/domains` `{name:"launchback.vercel.app"}`; PATCH old domain `{redirect:"launchback.vercel.app"}`.
- [ ] Verify: latest deploy READY; `curl -I` old domain → 30x to new; new domain `/login` 200.
- [ ] Update HANDOFF.md (URL, name) and push.
