---
name: postzen
description: Post, schedule and manage the user's social posts (Instagram @launch.back reels and posts) through the PostZen API. Use whenever the user asks to post, publish, schedule, draft, queue, check or delete a post or reel, or to send a finished /gen or /rescene reel out, even if they only say "post it" or "put it on Instagram".
---
# PostZen: posting to Instagram @launch.back

## Hard rules (outward-facing, can't be unsent)
1. **Only on the user's ask in the current turn** do you publish, schedule, change or delete a post. Approving a render does not approve posting it. A draft (`isDraft`) is safe.
2. **Before you send:** show the account, the caption block, the file, and the time. Give the time as **weekday + date + time + zone** (for example "Fri 11 Dec, 12:30 pm ET"). Then wait for a clear yes. If the user gave a relative date ("next Friday", "this week"), repeat the exact date back. The monkey_jar reel went out a week early on 2026-12-04 because no one did this.
3. **Sound:** check the file has an audio stream (`ffprobe`). Don't post a silent reel unless the user says so in that turn.
4. **File:** the final full-res `*_1080p.mp4`, never a 540p preview.
5. **Key:** the proxy injects the PostZen key. Never ask for it, print it, or add an Authorization header. If you get a 401 or 403, ask the user to re-save it (`request_credential`, host `api.postzen.dev`).
6. **After sending:** report the post id and status from the API. Append one line to `gen/runs/<run>/posted.md`: date, post id, scheduled time, and the user's own words that asked for it, in quotes.

- **Planner Post tab:** posts made there log `User: via Planner (slide to confirm)` in posted.md. That slide is the user's ask for that one post. Don't re-send or change those posts from chat without a new ask.

## API (base `https://api.postzen.dev/v1`; spec at https://www.postzen.dev/openapi.json)
| Step | Call |
|---|---|
| Accounts | `GET /accounts`. Instagram `@launch.back` = `j97c875mefv7strge0xgxfnpbx8gyg3c`; re-check it before posting. |
| Upload | `POST /media/presign {"filename","contentType":"video/mp4"}` returns `uploadUrl` and `publicUrl`. Then `PUT` the file to `uploadUrl` with `Content-Type: video/mp4`. |
| Create | `POST /posts` with ONE mode (`scheduledFor` ISO with offset, `publishNow`, `isDraft`, or `queuedFromProfile`). Include `content` (≤2,200 chars), `mediaItems:[{url}]`, and `platforms:[{platform:"instagram",accountId,settings:{postType:"reel",shareToFeed:true,firstComment}}]`. Add the header `x-request-id: <stable key>`. |
| Check / change | `GET /posts`; `PATCH`/`DELETE /posts/{id}` (see the spec). |
| Best time | `GET /analytics/best-time?platform=instagram&accountId=…`. It is empty until the account has history. |

- A video without `postType:"reel"` is rejected.
- Don't send `title`: it is internal to PostZen and never reaches Instagram. The user dropped it on 2026-12-05.
- There is no cover field.
- Free plan: 20 posts a month.
- A body that passes validation creates the post. Don't send test bodies.

## Caption (every post; written with vidIQ)
- **Who it's for:** read `icp.md` first. In short: English-speaking creators with 20k–100k followers who teach a skill, get "can you teach this?" comments, and have nothing to sell yet.
- vidIQ has no caption tool: use its research (outliers, script tools) as context and write from it; say so in caption.md.
- **Write it with vidIQ** (`mcp__vidIQ__*`). Give it as much context as you can: the full VO, the brief, the ICP, the account (new, few followers), the goal (comments from the ICP), the format, and outlier examples. If vidIQ has no credits, say so, draft from the playbook, and redo it when credits refill.
- **Shape:**
  - Line 1: the hook, under ~125 chars, in the ICP's words.
  - Body: tightened script lines, then one line that names the ICP's situation.
  - CTA: a comment keyword ("Comment SHOW"). Pattern that shipped: `Comment PATH and we'll show you how to …`; it replaces a 'send this to a creator' line.
  - 3–5 niche hashtags at the end, never more (`gen.qc` fails on 6 or more). Nothing generic (#reels, #fyp).
  - At most 1–2 emojis.
- **File:** `gen/runs/<run>/caption.md`, with sections `## Caption` and `## First comment`. Show the user both as ONE copy-paste block.

## When to post
1. The time the user names wins.
2. Otherwise use `best-time` once it returns slots.
3. Otherwise use the next free slot. **ONLY these three slots, never any other day or time** (user rule 2026-12-06; Friday dropped as the weakest day, replaced by Thursday, chosen by research, no need to ask). Times are ET, for the ICP (English-speaking creators across US/CA/UK/AU: mid-day ET reaches US morning-to-afternoon and UK evening). Skip any slot already taken in `GET /posts`:
   | Day | Time | Why |
   |---|---|---|
   | Mon | **2:00 pm ET** | Sprout Social: Mon 2-4 pm; Later ranks Monday best for Reels, Adobe also |
   | Wed | **12:30 pm ET** | Buffer (9.6M posts): Wednesday best day, noon a top slot; Sprout Wed 12-9 pm; many studies rank Wed first |
   | Thu | **12:30 pm ET** | Buffer: Wed and Thu are the two best days; Sprout: Thu 12-2 pm |
   - No second-choice times, no Tue/Fri/weekend, no evening or morning slots. If all three slots of a week are taken, use the next week's.
   - **Evidence is mixed** (vendor studies disagree; few are Reels-only or ICP-specific). If the user's own Instagram Insights or `best-time` later show different peaks, tell the user and let them change the slots; do not switch on your own.
   - Sources: [Buffer](https://buffer.com/resources/when-is-the-best-time-to-post-on-instagram/), [Later](https://later.com/blog/best-time-to-post-on-instagram/), [Sprout Social](https://sproutsocial.com/insights/best-times-to-post-on-instagram/), [Adobe](https://www.adobe.com/express/learn/blog/best-times-to-post-instagram-reels), [Sendible summary of Buffer 2026](https://www.sendible.com/insights/best-time-to-upload-reels-on-instagram).
4. Write times in ET with the right offset for the date: EST is −05:00 from early November to mid-March, EDT is −04:00.

## Reply to the user
Keep it short and structured. Put the caption in one code block. End with the status block:
```
Status
- Done: …
- Waiting on you: …
- Next: …
```
