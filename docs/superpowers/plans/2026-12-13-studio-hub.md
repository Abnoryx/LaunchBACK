# Studio Hub (Planner → one app for every video job) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grow the Planner at `/planner` into the one app where the user does every video job they now switch apps for. Phase 1 (post/schedule) is fully planned here. Phases 2–5 get a plan each when Phase 1 has shipped.

**Architecture:** The Planner stays as it is: a Vite + React page in `site/planner`, built into `site/public/planner/index.html`, with Next API routes in `site/app/api/*`. Each outside service gets one server route that holds its key as a Vercel env var. The browser never sees a key. Anything only a Claude session can do (/gen, /rescene, renders) goes through a job queue file in git that a Claude session works through.

**Tech Stack:** Next 14 API routes, React 19 + Vite 7 + Tailwind 4, the liquid-glass kit (`site/planner/src/components/liquid-glass`), Node 22 test runner (`node --test`), PostZen REST `https://api.postzen.dev/v1`.

**Spec:** the user's ask, 2026-12-13: "Every single thing that I keep switching apps for I wanna be able to do it from that one app". Phase order approved ("Ye go ahead"). Posting rules: `.claude/skills/postzen/SKILL.md`. Standing rules: `workflows/video/REQUIREMENTS.md`.

## Phases

| # | What the user can do in the app | Plan |
|---|---|---|
| 1 | Post, schedule, reschedule and delete Instagram reels; see every PostZen post | this file, Tasks 1–4 |
| 2 | Press "Make reel" / "Rescene next" and get the result back in the app | next plan. Job queue `workflows/video/jobs.json` + a scheduled Claude task that runs queued jobs. Open question for the user: the hourly check, or a button that opens a Claude session |
| 3 | Voiceover: upload the user's own take (ElevenLabs free plan can't use library voices like Jack John over the API, checked 13 Dec), and music/SFX pick | later plan. No key needed |
| 4 | vidIQ ideas, caption + hashtags writer, Instagram stats | later plan. vidIQ has no public REST key; it may have to go through the Phase 2 queue |
| 5 | Edit Room and the template library as tabs of the same app | later plan |

Blocked, not in any phase: **notification animation "from the website I provided earlier"**. The link is not in the repo or the handoff. Ask the user for it again, then match `glass-toast.tsx` to it.

## Global Constraints

- Hard posting rules are copied from the postzen SKILL and apply to every Phase 1 task:
  - Nothing is published, scheduled, changed or deleted without a confirm step in the app. The confirm step shows the account (`@launch.back`), the caption, the file name and the time as **weekday + date + time + zone** (for example "Wed 16 Dec, 12:30 pm ET").
  - Slots offered by default: **Mon 2:00 pm, Wed 12:30 pm, Thu 12:30 pm ET only**. Taken slots are skipped. A custom time is allowed only when the user types it.
  - `postType:"reel"`, `shareToFeed:true`, `firstComment` from caption.md. No `title`. At most 5 hashtags.
  - Every create/change/delete appends one line to `workflows/video/gen/runs/<run>/posted.md`: date, post id, time, and `"via Planner"` as the user's words.
  - Instagram account id `j97c875mefv7strge0xgxfnpbx8gyg3c`. Re-read it from `GET /accounts` on every create.
- Key: env `POSTZEN_API_KEY` (Bearer), on the server only. The browser never sends or sees it.
- One action makes one commit (`planner: ...`), as the current API does.
- UI: dark iOS 26 look, the existing `t-*` type classes, liquid-glass components only. No new UI library.
- Every reply in chat is short and structured and ends with a status block.

## Review Focus

1. **Double send** (a tap twice, or a retry after a timeout): there must be only one post. Send `x-request-id` = `planner-<run>-<slot ISO>`.
2. **The video is over the Vercel body limit (~4.5 MB):** the browser PUTs the file straight to PostZen's `uploadUrl`. It never goes through the API route.
3. **ET offset at the change between EST and EDT:** a slot on 9 Mar 2027 must get −04:00. A Mon 2:00 pm slot in December must get −05:00.
4. **PostZen not connected:** the Post sheet shows "PostZen not connected" and disables Send. It does not fail silently.
5. **A run has no caption.md, or the caption has 6 or more hashtags:** Send is disabled and the reason is shown.

---

### Task 1: Slot + caption helpers (pure, tested)

**Files:**
- Create: `site/lib/post.ts`
- Test: `site/lib/post.test.ts`

**Interfaces:**
- Produces:
  - `etIso(date: string, hhmm: string): string`: for example `'2026-12-16','12:30'` → `'2026-12-16T12:30:00-05:00'`. It uses the correct EST/EDT offset for that date.
  - `nextSlots(fromIso: string, taken: string[], n: number): string[]`: the next `n` free Mon 14:00 / Wed 12:30 / Thu 12:30 ET slots as `etIso` strings, skipping any that are in `taken`.
  - `parseCaption(md: string): { caption: string; firstComment: string; tags: number; error?: string }`: reads the `## Caption` / `## First comment` sections. `error` is set when either section is missing, when there are 6 or more hashtags, or when the caption is over 2,200 chars.
  - `label(iso: string): string`: `'Wed 16 Dec, 12:30 pm ET'`.

- [ ] **Step 1: Write the failing tests** in `site/lib/post.test.ts`:
  - `etIso('2026-12-16','12:30') === '2026-12-16T12:30:00-05:00'`
  - `etIso('2027-03-15','14:00') === '2027-03-15T14:00:00-04:00'`
  - `nextSlots('2026-12-13T10:00:00-05:00', ['2026-12-14T14:00:00-05:00','2026-12-16T12:30:00-05:00'], 2)` deep-equals `['2026-12-17T12:30:00-05:00','2026-12-21T14:00:00-05:00']`
  - `parseCaption` on a fixture with 6 hashtags gives `error` matching `/hashtag/`. On a fixture missing `## First comment` it gives `error` matching `/First comment/`.
  - `label('2026-12-16T12:30:00-05:00') === 'Wed 16 Dec, 12:30 pm ET'`
- [ ] **Step 2: Run** `cd site && node --test lib/post.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the four functions. Work out the offset with `Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',timeZoneName:'shortOffset'})`. Don't hard-code the dates of the change.
- [ ] **Step 4: Run** the same command. Expected: 5 pass, 0 fail. `node --test lib/planner.test.ts` still passes 7.
- [ ] **Step 5: Commit** `planner: post slot + caption helpers`.

### Task 2: `/api/post` route (PostZen proxy + posted.md)

**Files:**
- Create: `site/app/api/post/route.ts`
- Modify: `site/app/api/planner/route.ts`: move `posts()` into `site/lib/postzen.ts` (`pz(path, init?)` fetch helper + `listPosts()`) and import it from there.
- Create: `site/lib/postzen.ts`

**Interfaces:**
- Consumes: Task 1 helpers; `commit`, `text`, `listDir` from `@/lib/gh`.
- Produces (JSON over HTTP; every non-2xx reply is `{error}`):
  - `GET /api/post` → `{ connected: boolean; runs: { run: string; caption?: string; firstComment?: string; error?: string }[]; posts: { id: string; at: string; status: string; run?: string }[]; slots: string[] }`. `runs` = every folder in `workflows/video/gen/runs/` that has a `caption.md`. `slots` = `nextSlots(now, taken, 6)`.
  - `POST /api/post {action:'presign', filename}` → `{ uploadUrl, publicUrl }`
  - `POST /api/post {action:'create', run, url, at, mode:'schedule'|'draft'}` → `{ id, status }`. Creates the post with the body shape from the Global Constraints and appends the line to the run's `posted.md`.
  - `POST /api/post {action:'move', id, run, at}` / `{action:'delete', id, run}` → `{ id, status }`. PATCH / DELETE `/posts/{id}`, then append to posted.md.

- [ ] **Step 1: Test the body builder.** Export `postBody(run, url, at, cap, accountId, mode)` from `site/lib/post.ts`, and add tests to `post.test.ts`:
  - the result has no `title`;
  - `platforms[0].settings` deep-equals `{postType:'reel',shareToFeed:true,firstComment:cap.firstComment}`;
  - mode `'draft'` gives `isDraft:true` and no `scheduledFor`.
- [ ] **Step 2: Run** the tests. Expected: the new tests fail.
- [ ] **Step 3: Implement** `postBody`, `site/lib/postzen.ts` and the route. Send header `x-request-id: planner-<run>-<at>`. If `POSTZEN_API_KEY` is missing, reply 503 `{error:'PostZen not connected'}`.
- [ ] **Step 4: Verify.** `node --test lib/post.test.ts lib/planner.test.ts` passes everything, and `npx next build` prints "Compiled successfully". Then a local check against real PostZen: start the mock GitHub server and `next start` with the proxy flags from HANDOFF "Verification". Expect `curl localhost:3005/api/post` to give `connected:true`, a `posts` list that includes `m172rnzcngtcdqz9darhrq15518kpdt8`, and 6 `slots`. **Do not call create/move/delete in testing** (the PostZen free plan is 20 posts/month, and these calls are real posts).
- [ ] **Step 5: Commit** `planner: /api/post route`.

### Task 3: Post sheet in the Planner UI

**Files:**
- Modify: `site/planner/src/main.tsx`: add a `Post` tab to `TABS` (paper-plane icon), its view, and a `post` sheet kind.
- Create: `site/planner/src/post.tsx`: the Post tab and the sheet, so `main.tsx` doesn't grow further.

**Interfaces:**
- Consumes: Task 2 HTTP API; the existing `morph`, `openSheet` and `toaster` from `main.tsx` (export them).
- Produces: `PostTab(props: { onOpen: (id: string, el: HTMLElement) => void })` and `PostSheet(props: { run?: string; post?: string; close: () => void })`.

The flow:
1. **Post tab:** lists PostZen posts by date (scheduled, posted, draft) and runs that are ready to post (caption.md exists, no post yet).
2. **Sheet, step 1:** pick the video file with `<input type=file accept="video/mp4">`. The file name must end in `_1080p.mp4` or `_final.mp4`, or the sheet shows a warning (rule 4). The browser reads the audio track with `HTMLMediaElement`. If `audioTracks` is unavailable, use the `mozHasAudio`/`webkitAudioDecodedByteCount` check after 1 s of play. If the video has no sound, show the warning "No sound" (rule 3).
3. **Sheet, step 2:** pick a time with `GlassSelect` over `slots`, or type a custom one.
4. **Sheet, step 3:** a confirm card with the account, the caption (scrollable), the file name and `label(at)`. Confirm with `GlassSlideToConfirm`, slide to send.
5. **Upload:** presign, then the browser PUTs the file to `uploadUrl` with a progress bar, then create. Show `toaster.promise`.
6. **Existing post:** Move (same time picker + slide to confirm) or Delete (slide to confirm).
7. **Not connected:** when `connected:false`, the tab shows one card saying "PostZen not connected — add POSTZEN_API_KEY on Vercel", and nothing can be sent.

- [ ] **Step 1: Build** `cd site/planner && npm run build`. Expected: built with no type errors.
- [ ] **Step 2: Check in a real browser.** Use Playwright on `next start` with the mock. Mock `/api/post` with a `page.route` fixture: 2 posts, 1 ready run, and one run with an `error`. Screenshot the tab, the sheet's 3 steps and the not-connected card. Check: the run with an `error` has Send disabled with the reason shown, and the slide control is the only way to send.
- [ ] **Step 3: Commit** `planner: Post tab + sheet`, including the built `site/public/planner/index.html`.

### Task 4: Docs, deploy, live check

**Files:**
- Modify: `workflows/video/HANDOFF.md`: Planner section: the Post tab, `/api/post`, that it needs `POSTZEN_API_KEY`, and that a phone upload goes straight to PostZen.
- Modify: `.claude/skills/postzen/SKILL.md`: one line: "Posts made in the Planner write `via Planner` in posted.md; treat them as the user's ask."

- [ ] **Step 1:** Edit both files as above.
- [ ] **Step 2:** Merge `origin/main`, commit `planner: Post tab docs`, and push to `main`. Vercel auto-deploys because `site/` changed.
- [ ] **Step 3: Verify the deploy.** `curl -s "https://api.vercel.com/v6/deployments?limit=1&projectId=prj_DMuMjP9LTEXsI3DpJOsF6PFieRk5"` should show `readyState` READY for the new sha. Then ask the user to open the Post tab on their phone. The live site can't be reached from the container.
