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
- **Write it with vidIQ** (`mcp__vidIQ__*`). Give it as much context as you can: the full VO, the brief, the ICP, the account (new, few followers), the goal (comments from the ICP), the format, and outlier examples. If vidIQ has no credits, say so, draft from the playbook, and redo it when credits refill.
- **Shape:**
  - Line 1: the hook, under ~125 chars, in the ICP's words.
  - Body: tightened script lines, then one line that names the ICP's situation.
  - CTA: a comment keyword ("Comment SHOW").
  - 3–5 niche hashtags at the end, never more (`gen.qc` fails on 6 or more). Nothing generic (#reels, #fyp).
  - At most 1–2 emojis.
- **File:** `gen/runs/<run>/caption.md`, with sections `## Caption` and `## First comment`. Show the user both as ONE copy-paste block.

## When to post
1. The time the user names wins.
2. Otherwise use `best-time` once it returns slots.
3. Otherwise use the next free **Monday, Wednesday or Friday** slot (user rule, 2026-12-06; Wed/Fri 12:30 pm ET, confirm the Monday time) and skip any slot already taken in `GET /posts`. Old default, now superseded: Tue–Thu 12:30 pm ET. Second choice: 6–7:30 pm ET. Avoid weekends and US mornings before 9 am ET.
4. Write times in ET with the right offset for the date: EST is −05:00 from early November to mid-March, EDT is −04:00.

## Reply to the user
Keep it short and structured. Put the caption in one code block. End with the status block:
```
Status
- Done: …
- Waiting on you: …
- Next: …
```
