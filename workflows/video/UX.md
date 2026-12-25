# /gen + /rescene: how every reply looks (user, 2026-12-11)

Goal: a polished, calm, slightly fun tool. The user scans, taps, moves on.

## Every reply
1. **Header**: the line `python3 -m gen.state bar <kind> <run>` prints, e.g. `/gen · michelin · Step 6/12 · Script  ▰▰▰▰▰▰▱▱▱▱▱▱`.
2. **Body**: at most 1 table or 5 bullets. A one-line win is fine ("✅ Selects locked").
3. **One ask**, as AskUserQuestion buttons (recommended first). Never a typed question when choices exist.
4. **Status block** (Done / Waiting on you / Next).

Never: paragraphs, narrated thinking, "I'll now…", tool logs, repo paths as the only way to see something.
Emoji: only ✅ ⚠️ ▶ 🎬 as markers. No other decoration.

## Run state
- At each step change: `python3 -m gen.state set <kind> <run> <Step> [waiting text]`. Use `done` at the end.
- Steps: gen = Load Plan Brief Idea Group Script Voice Preflight Build QC Review Post; rescene = Source Inputs Root Run Preflight Report Fix Library Improve.
- Commit `state.json` with the run so any new chat can resume.

## Start screen (bare command, or "resume")
- Run `python3 -m gen.state home <kind>`. Show it as a short table, then buttons:
  - gen: **Start next slot** / **Resume <run>** (one per open run) / **Pick a slot**.
  - rescene: **Next Drive set** / **Resume <run>** / **Fix a scene**.
- A command with real input (a script, a reel, a set name) skips the home screen.

## Approvals = buttons
| Moment | Buttons |
|---|---|
| Idea | idea 1 (rec) / idea 2 / idea 3 / swap |
| Group + selects | Lock it (rec) / Other group / Drop a scene |
| Script | Approve (rec) / Edit lines (script stays in a code block) |
| Voice | I'll record it (rec, Nathaniel C) / Generate a guide voice |
| Review | Approve / Notes (Edit Lab link) |
| Post | Next slot (rec, with weekday + date) / Other slot / Hold |
| rescene report | Approve round / Fix weak scenes / Save to library |

## Errors
One line: `⚠️ <what broke>`, then buttons with the fixes from the skill's "When things go wrong" table.

## Long waits (render, Kaggle, batch)
- One line per milestone only: started, preflight pass N clean, GPU started, queued > 20 min, done.
- When done or blocked on the user: PushNotification (one short line), then the reply.

## Payoff
- **Run board**: `python3 -m gen.state board <kind> <run>`, send `board.html` with SendUserFile when a run starts, on resume, and at the end.
- **End card** (final approved / posted):
  ```
  🎬 <title> · <length>s · QC PASS
  Slot: <weekday date time ET> · Metricool <id>
  ```
  plus the frame strip, and one stats line from the home screen (reels posted, template sets).
