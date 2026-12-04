---
name: postzen
description: Post, schedule and manage the user's social posts (Instagram @launch.back reels and posts) through the PostZen API. Use whenever the user asks to post, publish, schedule, draft, queue, check or delete a post or reel, or to send a finished /gen or /rescene reel out, even if they only say "post it" or "put it on Instagram".
---
# PostZen (social posting API)

**Installed 2026-11-28 by the user's request, for every chat.** The API key is saved on the "LaunchBACK" cloud environment as a network secret for `api.postzen.dev`: the proxy injects `Authorization: Bearer ...` on every HTTPS request to that host. Never ask for, print or write the key anywhere (not in chat, not in files, not in git). Do NOT add your own Authorization header. If a script insists on an env var, set it to the placeholder `proxy-injected` for that command only. If a call returns 401/403, the saved key is wrong or revoked: ask the user to re-save it with `request_credential` for host `api.postzen.dev`.

## Connected right now (verified 2026-11-28)
- Instagram `@launch.back` (display name "Launch Back"), profile `LaunchBack` (slug `launchback`), accountId `j97c875mefv7strge0xgxfnpbx8gyg3c`, status connected. Re-read `GET /v1/accounts` before relying on this.
- Base URL `https://api.postzen.dev/v1` (all routes live under `/v1`). Root `GET https://api.postzen.dev/` lists the docs links.

## Calls that are verified to work (read-only)
```bash
curl -s https://api.postzen.dev/v1/accounts      # connected accounts, ids, platform, status
curl -s https://api.postzen.dev/v1/posts          # posts with status (draft | scheduled | ...), platforms, scheduledFor
```
## Posting a reel (verified end to end 2026-11-28; OpenAPI at https://www.postzen.dev/openapi.json, hosts now on the allowlist)
1. Upload the video: `POST /v1/media/presign {"filename","contentType":"video/mp4"}` -> `uploadUrl` (Cloudflare R2, presigned) + `publicUrl` (media.postzen.dev). `PUT` the file to `uploadUrl` with `Content-Type: video/mp4` (200 = done). Hosts `*.r2.cloudflarestorage.com` (the exact postzen-media host) and `media.postzen.dev` were added to the environment allowlist.
2. `POST /v1/posts` with exactly ONE creation mode (`scheduledFor` ISO 8601 | `publishNow` | `isDraft` | `queuedFromProfile`), `content` (<= 2,200 chars), `mediaItems:[{url: publicUrl}]`, `platforms:[{platform:"instagram", accountId, settings:{postType:"reel", shareToFeed:true}}]`. Without `settings.postType:"reel"` a video is rejected ("feed publishing supports images only"). Optional: `settings.collaborators` (<=3), `settings.firstComment`, `settings.trialParams {graduationStrategy: MANUAL|SS_PERFORMANCE}`, `timezone`, `title`, `tags`. Send header `x-request-id: <stable key>` so a retry cannot create a duplicate.
3. Check: `GET /v1/posts` (status scheduled|draft|published...). Change/cancel: `/v1/posts/{postId}` (see the spec). Best times for the account: `GET /v1/analytics/best-time?platform=instagram&accountId=...` (empty until the account has post history, then use research).
Free plan: 20 posts per month. Validation probes with invalid bodies are safe (they create nothing); a body that passes validation DOES create the post.

## Rules (publishing is outward-facing and can't be unsent)
1. **Never publish, schedule or delete a post unless the user asks for that in the current turn.** "Approved" for a reel render is not approval to post it. Drafts (no `publishNow`, no `scheduledFor`) are safe: create a draft when the user says "get it ready to post".
2. Before any publish or schedule, show the user exactly what will go out (account, caption, media file, time) and get a clear yes. After it goes out, report the post id and status from the API, not from memory.
3. Reels need the final full-res video (`workflows/video/renders/*_1080p.mp4`) at a URL PostZen can fetch, or an upload route from the spec; do not post the 540p preview. Check the spec for media rules (length, size, aspect) before the call.
4. **Every post gets a full description, written with vidIQ** (user, 2026-12-02: "didn't you add a description and other things?"; this replaces the short-lived "no caption" rule). Each reel goes out with: caption/description (hook line + body + CTA), 3-5 ICP hashtags, a first comment, and a title. Write them WITH vidIQ (`mcp__vidIQ__*`, e.g. outlier search, title/caption tools, account analytics for timing) and give vidIQ AS MUCH CONTEXT AS POSSIBLE: the full script/VO, the run's brief, the ICP (icp.md), the account (@launch.back, new, ~0 followers), the goal (reach ICP creators, get comments), the platform and format (Instagram reel, ~37 s), and competitor/outlier examples. If vidIQ has no credits, say so, write a draft from the playbook, and redo it with vidIQ when credits refill. Also save the caption to `gen/runs/<run>/caption.md` on main and give it in chat as one copy-paste block.
5. Keep a one-line record of what was posted (date, post id, run) in the run folder, e.g. `gen/runs/<run>/posted.md`.

## Who every post is for: the ICP (user, 2026-11-30)
Read `icp.md` (this folder) before writing any caption or picking a time. In short: English-speaking (US, UK, CA, AU, NZ, IE, ZA) creators with 20k-100k followers who teach a skill, get "can you teach this?" comments, post 3+/week and have no course/product yet. LaunchBack/Shadow Op builds that product for a 30% rev share.

**Caption playbook (every post, rule 4; feed it to vidIQ as context):**
- Line 1 = hook in the ICP's words (their hours, their expertise, their DMs full of questions); it shows before "more", so keep it under ~125 characters.
- Body = the reel's script lines, tightened; then one line that names the ICP's situation (teach a skill, audience asks for more, nothing to sell them yet).
- CTA = a keyword to comment (e.g. "Comment SHOW") or "follow @launch.back"; comments are what reaches more of the ICP.
- 3-5 niche hashtags max, at the end: e.g. #coursecreator #creatoreconomy #personalbrand #contentcreator #onlinecourse. No generic tags (#reels, #viral, #fyp).
- Plain English, no em-dash spam, no emojis beyond one or two.
- Give the user the caption as ONE copy-paste block in chat, plus the first comment if any.

**When to post (attract the ICP):**
- First check `GET /v1/analytics/best-time?accountId=<id>&platform=instagram` (UTC slots). Use it once it returns slots.
- Until @launch.back has history (empty `slots` on 2026-11-30, 0 followers): Tue-Thu, 12:30 pm US Eastern (17:30 UK, 9:30 am US Pacific). That is lunchtime on both US coasts and the UK after-work scroll. Second choice: Tue-Thu 7:30 pm ET. Avoid weekends and US mornings before 9 am ET. Late-evening ET also reaches AU/NZ mornings when that audience matters.
- Schedule with `scheduledFor` (ISO with offset) only after the user says yes to the exact post (rule 2).
## Posting times (research 2026-11-29; target audience = English-speaking creators, see the Shadow Op ICP: US, GB, CA, AU, NZ, IE, ZA)
Public sources conflict (Sprout: weekday afternoons, Tue 1-7 pm / Wed 12-9 pm / Thu 12-2 pm; Buffer: Wed and Thu strongest; Later: overnight for Reels), so treat times as hypotheses and confirm with Instagram Insights / `GET /v1/analytics/best-time` once the account has history. Working plan (UTC, Nov-Mar offsets): primary **18:00 UTC Tue-Thu** = 1 pm ET, 10 am PT, 6 pm UK/IE, 8 pm ZA (the one slot where US, UK/IE and ZA are all awake); secondary **23:00 UTC** = 6 pm ET, 3 pm PT, 10 am Sydney, noon Auckland (add it only if Insights shows AU/NZ followers). Test 3 weeks, compare first-hour reach, then lock.

## Hard stop: sound
A reel without a voice-over or audio is NOT scheduled or posted unless the user says it should be silent in that turn (user cancelled the silent Michelin post on 2026-11-29). Check the video has an audio stream (`ffprobe`) before any publish/schedule.
