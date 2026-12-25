---
name: metricool
description: Post, schedule and manage the user's social posts (Instagram @launch.back reels and carousels) and read their analytics through the Metricool connector. Use whenever the user asks to post, publish, schedule, move, check or delete a post or reel, to send a finished /gen or /rescene reel out, for post stats or best times, or when the job runner has app post requests, even if they only say "post it" or "put it on Instagram".
---
# Metricool: posting to Instagram @launch.back

Replaced PostZen on 18 Dec 2026 (user). Posts made in PostZen before that (all published) stay there: never touch them. Their files are copied to Blob (`posted/…` URLs in `posted.md` and `workflows/video/posts.json`).

## Setup (one time, the user's part)
Metricool **free plan**: no API, only the **Metricool connector** (MCP) in Claude. 20 posts a month. Instagram must be a **Business or Creator** account linked to a Facebook Page, connected in Metricool through Facebook.
- Find the tools at the start of the task: `ToolSearch` "metricool". Use the names it returns; check each tool's schema before calling it.
- **No Metricool tools?** Don't fall back to anything else. Tell the user: add the Metricool connector in Claude (Settings → Connectors) and, for the job runner, on the "Rescene queue runner" scheduled task. Then stop.
- Brand: list the brands once and use the one with Instagram `launch.back`. Re-check it before every post.

## Hard rules (outward-facing, can't be unsent)
1. **Only on the user's ask** do you publish, schedule, change or delete a post: in the current chat turn, or an app request (below). Approving a render does not approve posting it.
2. **Before you send (chat):** show the account, the caption block, the file and the time as **weekday + date + time + zone** ("Wed 23 Dec, 12:30 pm ET"). Wait for a clear yes. Repeat relative dates back as exact dates (monkey_jar went out a week early on 4 Dec because no one did).
3. **Audio is baked into the file.** Metricool auto-publishes a reel only if its audio is in the video file (not Instagram's music library) and it has no interactive stickers. Our reels always carry VO + music + SFX in the mp4: check with `ffprobe` that there is an audio stream. Never add library audio or stickers. Don't post a silent reel unless the user says so in that turn.
4. **File:** the final full-res `*_1080p.mp4`, never a 540p preview. Metricool needs a public URL: upload it to Blob (`python3 -c "from jobs.q import blob_put; print(blob_put('<file>', 'posts/<name>.mp4'))"` from `workflows/video`; the proxy adds the Blob token) and give that URL to the connector. The Blob URL is the durable copy of the final.
5. **Auto-publish:** always schedule as auto-publish. If Metricool says it can't (audio/stickers/account type), don't fall back to a push notification: tell the user why.
6. **Monthly cap:** 20 posts a month on the free plan. Count the month in `workflows/video/posts.json` before scheduling; at 20, stop and tell the user.
7. **After sending:** report the Metricool post id and status. Then (a) append one line to `gen/runs/<run>/posted.md` (carousel: `content/carousels/<slug>/posted.md`): date, Metricool id, scheduled time, Blob URL, and the user's own words in quotes (app requests: `User: via Planner (slide to confirm)`); (b) add or update the post in `workflows/video/posts.json` (`{id, run, at (ISO UTC), status, url, network: "instagram", source: "metricool"}`) and set `synced`; commit and push to `main`.

## App post requests (job runner)
The app's Post tab can't call Metricool. It uploads the reel to Blob and adds a request to `workflows/video/jobs/post_requests.json` (`create`: run, url, at; `move`: postId, at; `delete`: postId), then wakes the runner. The slide in the app is the user's ask for that one request. For each request from `python3 -m jobs.q posts`:
- `create`: caption + first comment from the run's `caption.md` (`## Caption`, `## First comment`), the `url` as the video, `at` as the time (it is already a Mon/Wed/Thu slot or a time the user typed). Check rules 3, 4 (ffprobe the URL), 6. Schedule, auto-publish.
- `move`: change the time of Metricool post `postId` to `at`. `delete`: delete Metricool post `postId`.
- Then rule 7 and `python3 -m jobs.q post-done <id> "<Metricool id>"`; on any problem `post-fail <id> "<plain words>"`.

## Sync (keeps the app true)
`workflows/video/posts.json` is what the app shows. At the start of any posting task, and in the runner after its requests: list Metricool's scheduled and published Instagram posts and update `posts.json` (status, real times; a post deleted in Metricool goes). Keep the `source: "postzen"` rows as they are.

## Analytics
Read from the connector (post/reel metrics, account growth, best times). Read-only: analytics never changes a post. Used by the Monday review and the monthly cycle draft (`content-plan` skill). Never invent numbers: if the connector can't give a figure, say so.

## Caption (every post; written with vidIQ)
- **Who it's for:** read `icp.md` first. In short: English-speaking creators with 20k–100k followers who teach a skill, get "can you teach this?" comments, and have nothing to sell yet.
- vidIQ has no caption tool: use its research (outliers, script tools) as context and write from it; say so in caption.md.
- **Write it with vidIQ** (`mcp__vidIQ__*`). Give it as much context as you can: the full VO, the brief, the ICP, the account (new, few followers), the goal (comments from the ICP), the format, and outlier examples. If vidIQ has no credits, say so, draft from the playbook, and redo it when credits refill.
- **Shape:**
  - Line 1: the hook, under ~125 chars, in the ICP's words.
  - Body: tightened script lines, then one line that names the ICP's situation.
  - CTA: the plan row's CTA. TOFU = follow with a reason, MOFU = save for a use, BOFU = DM BUILD. No send-ask for now, no comment keywords (SHOW and PATH are retired).
  - 3–5 niche hashtags at the end, never more (`gen.qc` fails on 6 or more). Nothing generic (#reels, #fyp).
  - At most 1–2 emojis. No title field.
- **File:** `gen/runs/<run>/caption.md`, with sections `## Caption` and `## First comment`. Show the user both as ONE copy-paste block. If Metricool's schedule tool has no first-comment field, say so and post the first comment by hand after it goes live (tell the user).

## When to post
1. The time the user names wins.
2. Otherwise Metricool's best times once the account has history (tell the user if they differ from the slots; don't switch on your own).
3. Otherwise the next free slot. **ONLY these three slots, never any other day or time** (user rule 2026-12-06; Friday dropped as the weakest day, replaced by Thursday, chosen by research). Times are ET, for the ICP (English-speaking creators across US/CA/UK/AU). Skip any slot already taken in `posts.json` or a pending request:
   | Day | Time | Why |
   |---|---|---|
   | Mon | **2:00 pm ET** | Sprout Social: Mon 2-4 pm; Later ranks Monday best for Reels, Adobe also |
   | Wed | **12:30 pm ET** | Buffer (9.6M posts): Wednesday best day, noon a top slot; Sprout Wed 12-9 pm |
   | Thu | **12:30 pm ET** | Buffer: Wed and Thu are the two best days; Sprout: Thu 12-2 pm |
   - No second-choice times, no Tue/Fri/weekend. If all three slots of a week are taken, use the next week's.
   - Sources: [Buffer](https://buffer.com/resources/when-is-the-best-time-to-post-on-instagram/), [Later](https://later.com/blog/best-time-to-post-on-instagram/), [Sprout Social](https://sproutsocial.com/insights/best-times-to-post-on-instagram/), [Adobe](https://www.adobe.com/express/learn/blog/best-times-to-post-instagram-reels).
4. Give Metricool the time with the timezone it asks for (America/New_York). EST is −05:00 from early November to mid-March, EDT is −04:00.

## Reply to the user
Keep it short and structured. Put the caption in one code block. End with the status block:
```
Status
- Done: …
- Waiting on you: …
- Next: …
```
