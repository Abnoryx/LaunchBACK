# Rescene from the app (Studio Hub Phase 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From the Planner, the user can start /rescene on a Drive set, watch each round's preview in the app, pin notes on it in a simple Edit Lab that queues the next round on its own, answer the session's questions, and ask for the full-res final. Every round runs the full /rescene skill with no shortcuts.

**Architecture:**
- **Queue.** The app writes jobs to a queue file in git, `workflows/video/jobs/queue.json`. It holds job metadata only.
- **Runner.** A scheduled Claude task fires every hour in a fresh cloud session on Opus. It does nothing if a job is already running. Otherwise it claims the oldest queued job and runs /rescene for it, keeping to every rule in CLAUDE.md, REQUIREMENTS, HANDOFF and the skill, its references and UX.
- **Progress.** The session writes progress, questions and results back into the same job, one commit each.
- **Previews.** Renders never go in git, so the 540p previews go to a private Vercel Blob store. The job holds only their URLs.

**Tech Stack:** Next 14 API routes, Vite + React Planner (plain UI for now; the user said function first), Python 3 helper for the runner session, `node --test`, `python3 -m unittest`, Vercel Blob, Claude scheduled tasks (fresh session per fire).

**Spec:** the user, 2026-12-13:
- "Auto queue but u don't wanna lose any quality".
- "Rescene but I wanna see the preview in the app and if I don't like something give my feedback through the editlab (simplified) and the edit lab auto sends the session".
- "fuck the ui I wanna nail the functionality of it first".

Rules: `.claude/skills/rescene/SKILL.md`, `workflows/video/REQUIREMENTS.md`, `.claude/skills/gen/reference/edit_lab.md`.

## Global Constraints

- **No quality loss:** each job runs the full /rescene skill exactly as a chat would, including:
  - the preflight 2–5 pass loop (or the Opus no-change go);
  - Opus advisor judging;
  - engine fixes rather than per-shot hacks;
  - at most 2 tries;
  - a check-twice pass before anything is shown;
  - BATCH_LEARNINGS and one backlog fix each run.
  The job prompt tells the session to read every rule first. App jobs count as **autopilot**: no check-ins between agreed steps, and the session stops only at the rules' own stop points.
- **Stop points become `needs_you`:** preflight pass 5 with findings, missing fonts or footage, a note that contradicts a rule, and the 2-try limit. The question is shown in the app, and the user's answer re-queues the job.
- **Licence:** templates, fonts and renders never go in git. Only `queue.json`, the pin notes and run logs do.
- **One job at a time** (REQUIREMENTS "one job at a time"). The runner exits if any job is `running` and its heartbeat is less than 3 h old.
- **The round model is unchanged:**
  - round 1 = batch 540p;
  - each later round = only the changed scenes at 540p, by hand (Route A), covering the user's notes plus the session's own fixes;
  - the final = full-res. The final auto-saves to the library, runs a Kaggle backup and updates HANDOFF (12-13 rule).
- **Edit Lab:** on every round except the final full-res.
- **Drive:** a finished round-1 set gets its folder coloured red, and `planner_status.json` `drive` is updated (rescene SKILL step 0).
- **Git:** every job write is one commit, `jobs: <id> <what>`. Push to `main`, merging `origin/main` first.

## Review Focus

1. **Two runners at once:** the scheduled task fires while an earlier session is still rendering. The new session must see a fresh heartbeat and exit without touching anything.
2. **The session dies mid-job:** if a heartbeat is older than 3 h, the next runner marks that job `queued` again with the note "restarted after a lost session" and resumes it from its last completed step. Steps are logged in `job.log`.
3. **The user sends notes twice, or sends notes while a round is still rendering:** the notes join the job's `pending_notes`, and only one round re-queues.
4. **A preview URL is dead:** the Blob upload failed, or the URL was taken down. The app shows "preview missing" for that scene; it does not show an empty player.
5. **A GitHub 409 when the app and the runner write the queue at the same moment:** both retry once on a fresh read, and the app tells the user if the second try fails.

## Decisions for the user (before Task 1)

1. **Previews home: a Vercel Blob store.**
   - The URLs are long and random, and only the app links to them.
   - It needs a store created once. I can do it through the Vercel API, then put `BLOB_READ_WRITE_TOKEN` on the project, and the runner sessions get the same token as a saved credential.
   - Alternative: previews in `site/private` with a CLI deploy each round. That is fragile: every git deploy drops them.
2. **Scheduled task:**
   - fires hourly, in a fresh session, on Opus, in this cloud environment;
   - connectors: Google Drive (to download sets and colour folders);
   - it is created only after the user says yes, since it runs unattended.

---

### Task 1: Job model (pure, tested)

**Files:**
- Create: `site/lib/jobs.ts`
- Test: `site/lib/jobs.test.ts`

**Interfaces:**
- Produces:
  - `type Pin = { id: string; scene: string; t: number; x: number; y: number; mode: 'auto' | 'precise' | 'frame'; note: string }`. This is the same pin shape `edit_room/resolve_pins.py` reads.
  - `type Preview = { scene: string; url: string; dur: number }`
  - `type Job = { id: string; kind: 'rescene'; set: { id: string; name: string }; status: 'queued' | 'running' | 'review' | 'needs_you' | 'final' | 'done' | 'failed'; round: number; step: string; heartbeat?: string; created: string; question?: string; answer?: string; previews: Preview[]; reel?: string; pending_notes: Pin[]; rounds: { round: number; notes: Pin[]; summary: string }[]; log: string[]; want: 'round' | 'final' }`
  - `addRescene(q: Job[], set: {id,name}, now: string): Job[]`: throws `'already queued'` if the set has an unfinished job.
  - `addNotes(q: Job[], id: string, pins: Pin[], now: string): Job[]`:
    - status `review`: moves the notes into `pending_notes` and sets `queued`, `want:'round'`;
    - status `running` or `queued`: appends to `pending_notes` only (Review Focus 3);
    - any other status: throws.
  - `answer(q, id, text, now)`: `needs_you` → `queued` with `answer` set.
  - `approveFinal(q, id, now)`: `review` → `queued` with `want:'final'`.
  - `claimable(q: Job[], now: string): Job | null`: the oldest `queued` job, or a `running` job whose heartbeat is 3 h old or more (Review Focus 1–2). It returns null if any job is `running` with a fresh heartbeat.
- Job id: `rs-<set id>-<yyyymmdd>`.

- [ ] **Step 1: Write the failing tests** in `jobs.test.ts`:
  - `addRescene` twice on the same set throws `/already queued/`;
  - `addNotes` on a `running` job leaves its status `running` and makes `pending_notes.length` 2 after two calls;
  - `addNotes` on a `review` job sets `status:'queued', want:'round'`;
  - `claimable` gives `null` when one job is `running` with a heartbeat 10 min old and another is `queued`;
  - `claimable` gives the running job when its heartbeat is 4 h old;
  - `approveFinal` on a `queued` job throws.
- [ ] **Step 2: Run** `cd site && node --test lib/jobs.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** in `site/lib/jobs.ts`. Every function is pure: it returns a new array and never mutates.
- [ ] **Step 4: Run** the tests again: all pass. Also run `lib/post.test.ts` and `lib/planner.test.ts`.
- [ ] **Step 5: Commit** `jobs: job model`.

### Task 2: `/api/jobs` route

**Files:**
- Create: `site/app/api/jobs/route.ts`
- Create: `workflows/video/jobs/queue.json`, containing `[]`

**Interfaces:**
- Consumes: Task 1; `text` and `commit` from `@/lib/gh`.
- Produces, over HTTP:
  - `GET /api/jobs` → `{ jobs: Job[]; drive: Set[] }`. `drive` comes from `planner_status.json`.
  - `POST {action:'rescene', set}` / `{action:'notes', id, pins}` / `{action:'answer', id, text}` / `{action:'final', id}` → `{ jobs }`.
  - Each action makes one commit, `jobs: <id> <action>`. On a GitHub 409 it reads the queue fresh and retries once, then returns 502 `{error:'Someone saved at the same time, try again'}` (Review Focus 5).
  - A thrown model error (for example "already queued") → 400 `{error}`.
- [ ] **Step 1:** Implement the route.
- [ ] **Step 2: Check** with `next build` → "Compiled successfully". Then run against the local mock GitHub (HANDOFF "Verification"): POST `rescene` for set `biz` commits a queue with 1 job, and a second identical POST gives 400 `already queued`.
- [ ] **Step 3: Commit** `jobs: /api/jobs`.

### Task 3: Runner helper for the Claude session

**Files:**
- Create: `workflows/video/jobs/q.py`, a CLI the scheduled session calls. Every write is commit + push to `main`.
- Create: `workflows/video/jobs/RUNNER.md`: the exact steps the scheduled session follows.
- Test: `workflows/video/jobs/test_q.py` (`python3 -m unittest`)

**Interfaces:**
- `python3 -m jobs.q claim`:
  - prints the claimed job as JSON and sets `running` with a fresh heartbeat;
  - when there's nothing to do, prints `{}` and exits 0.
  - This is the same rule as `claimable` in Task 1, ported to Python; the test cases mirror Task 1's.
- `python3 -m jobs.q beat <id> "<step>"`: updates the heartbeat and `step`, and appends the step to `log`. Call it at least every 30 min and at each step.
- `python3 -m jobs.q ask <id> "<question>"` → `needs_you`.
- `python3 -m jobs.q preview <id> <round> <dir>`:
  - uploads `<dir>/sNN.mp4` and `<dir>/reel.mp4` to Blob at `rescene/<set>/<round>/<random>/…`;
  - sets `previews`, `reel` and `round`; moves `pending_notes` into `rounds[]` together with a `summary` read from `<dir>/summary.md`;
  - sets status `review`.
- `python3 -m jobs.q pins <id> <out_dir>`: writes `<out_dir>/pins/reel.json` from the round's notes in `resolve_pins.py`'s format, so the existing Edit Lab apply flow (`edit_lab.md` "Apply edits") runs unchanged.
- `python3 -m jobs.q done <id> "<summary>"` → `done`. `fail <id> "<why>"` → `failed`.

RUNNER.md, in order:
1. Read every rule (the CLAUDE.md list) and UX.md.
2. `claim`. If the result is `{}`, end the session.
3. Restore `/home/user/tpl` if it is missing (`kgl.tpl_backup restore`). Run `npm ci` and the apt installs if they are missing.
4. Depending on the job:
   - **round 1:** rescene SKILL batch flow steps 0–5, preflight included;
   - **`want:'round'`:** `pins`, then Edit Lab "Apply edits" with Route A, re-rendering only the changed scenes;
   - **`want:'final'`:** full-res on Kaggle AND local CPU (REQUIREMENTS), ffprobe 1080×1920, then the step 6 library publish, previews, `gen.embed`, `kgl.tpl_backup backup` and HANDOFF.
   - Do `beat` at every step.
5. Run the check-twice pass. Then `preview`, with `summary.md`: a scene table (scene, score, flag, fix), plus the limits line.
6. At any rule stop point, `ask`, then end the session. The answer comes back as a re-queued job with `answer` set.
7. Write BATCH_LEARNINGS, ship one backlog fix, push.

- [ ] **Step 1: Write the failing tests** in `test_q.py`. Use a temp git repo and a fake uploader:
  - `claim` on an empty queue prints `{}`;
  - two `claim`s in a row: the second prints `{}` (a fresh heartbeat);
  - `preview` moves `pending_notes` into `rounds[-1].notes` and sets `review`;
  - `pins` writes `{t,x,y,mode,note,id}` objects with `t` relative to the reel.
- [ ] **Step 2: Run** `cd workflows/video && python3 -m unittest jobs.test_q -v`. Expected: FAIL.
- [ ] **Step 3: Implement** `q.py`. For the upload: a `PUT https://blob.vercel-storage.com/<path>` with `Authorization: Bearer $BLOB_READ_WRITE_TOKEN` and `x-add-random-suffix: 1`, reading `url` from the reply. The uploader is injectable so the tests can fake it.
- [ ] **Step 4: Run** the tests: all pass.
- [ ] **Step 5: Commit** `jobs: runner helper + RUNNER.md`.

### Task 4: Blob store + scheduled task (needs the user's yes)

- [ ] **Step 1:** Create the Blob store with the Vercel API (`POST /v1/storage/stores/blob`, connected to `prj_DMuMjP9LTEXsI3DpJOsF6PFieRk5`), which sets `BLOB_READ_WRITE_TOKEN` on the project. Check `GET /v9/projects/prj_DMuMjP9LTEXsI3DpJOsF6PFieRk5/env` lists it.
- [ ] **Step 2:** Make the token available to runner sessions with `request_credential` for host `blob.vercel-storage.com`. The user pastes the token into the secure form.
- [ ] **Step 3:** Upload a 1 s test clip with `q.py`'s uploader. A `curl -I` on the URL it returns gives 200 `video/mp4`. Then delete the clip.
- [ ] **Step 4:** Create the scheduled task:
  - name "Rescene queue runner";
  - hourly (`0 * * * *`), `create_new_session_on_fire: true`, model opus;
  - connectors `["Google Drive"]`;
  - prompt: "Follow workflows/video/jobs/RUNNER.md exactly. Read every rule it lists before anything else."
- [ ] **Step 5:** Fire it once with an empty queue. Check that the session ends with `{}` and changes no files.

### Task 5: App screen: Rescene (function first, plain UI)

**Files:**
- Create: `site/planner/src/rescene.tsx`
- Modify: `site/planner/src/main.tsx`: add a `rescene` tab.

**Interfaces:**
- Consumes: Task 2's API.
- Produces: `RescenePane({ toaster })`.

What the screen does:
1. **Drive sets** (from `drive`), each with its state, and a "Rescene" button that POSTs `rescene`. A set with an unfinished job shows that job instead.
2. **Job card:** shows status, `step`, the heartbeat age ("working, last update 12 min ago"), the round number, and the last 5 `log` lines. It reloads every 60 s while the job is `queued` or `running`.
3. **`needs_you`:** shows the question, a text box and Send (`answer`).
4. **`review`, the simple Edit Lab:**
   - the reel player, plus a scene list; tapping a scene plays its clip;
   - "Add note" pauses the player; then:
     - tap on the frame to place a pin, which records `t`, `x`, `y` and mode `precise`; or
     - "Whole frame" (mode `frame`), or "Let Claude pick" (mode `auto`);
   - type the note;
   - pins list as chips you can delete;
   - **"Send notes"** POSTs `notes`, and the job shows `queued`;
   - **"Looks right, make full-res"** POSTs `final` after an "are you sure" step;
   - the round's `summary` shows above the player.
5. **A dead preview URL** shows "preview missing" for that scene (Review Focus 4). Use the `<video>` element's `onerror`.

- [ ] **Step 1:** Build: `cd site/planner && npm run build`, with no errors.
- [ ] **Step 2: Check in Playwright** with `/api/jobs` mocked: one `review` job with 3 previews (local test mp4s served by the route), one `needs_you`, one `running`. Then:
  - place a frame-tap pin at a known point and assert the POST body pin is `x≈0.5, y≈0.25, t≈1.0`;
  - Send notes → one POST;
  - make one preview 404 → "preview missing" shows.
- [ ] **Step 3: Commit** `planner: Rescene tab (queue, simple Edit Lab)`.

### Task 6: Docs + end-to-end dry run

- [ ] **Step 1:** Update:
  - HANDOFF: the queue, the runner and how to read a job;
  - REQUIREMENTS: "App jobs = autopilot; stop points → needs_you" (user 12-13);
  - rescene SKILL: one line, "jobs from the Planner: follow jobs/RUNNER.md".
- [ ] **Step 2:** Push to `main` and wait for the Vercel deploy to show READY.
- [ ] **Step 3: Dry run**, with the user's OK, on the next real Drive set:
  - the user taps Rescene on their phone;
  - the runner picks it up within the hour;
  - round 1 lands in the app as `review`;
  - the user sends one note;
  - round 2 lands.
  - Report the times and any gaps.
