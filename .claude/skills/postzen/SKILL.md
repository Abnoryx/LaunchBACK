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
Creating a post is `POST /v1/posts` with a JSON body (`content`, `platforms`, `mediaItems`, `scheduledFor`/`publishNow`; per PostZen's public docs). The exact schema is in the OpenAPI spec (`https://www.postzen.dev/openapi.json`), the reference (`https://docs.postzen.dev/api-reference`) and the agent quickstart (`https://www.postzen.dev/agent-quickstart.md`); those hosts are NOT on this environment's allowlist, so to read them ask the user before proposing `update_environment` to add `www.postzen.dev` and `docs.postzen.dev`. A hosted MCP server also exists at `https://mcp.postzen.dev/mcp` (the user can add it as a claude.ai connector for native tools).

## Rules (publishing is outward-facing and can't be unsent)
1. **Never publish, schedule or delete a post unless the user asks for that in the current turn.** "Approved" for a reel render is not approval to post it. Drafts (no `publishNow`, no `scheduledFor`) are safe: create a draft when the user says "get it ready to post".
2. Before any publish or schedule, show the user exactly what will go out (account, caption, media file, time) and get a clear yes. After it goes out, report the post id and status from the API, not from memory.
3. Reels need the final full-res video (`workflows/video/renders/*_1080p.mp4`) at a URL PostZen can fetch, or an upload route from the spec; do not post the 540p preview. Check the spec for media rules (length, size, aspect) before the call.
4. Posting copy must follow the run's `brief.md`/`script.txt` and use the handle `launch.back`. If there is no caption, WRITE one (user, 2026-11-30: "No caption btw, I want a copy paste"): give it in chat as one copy-paste block. Hashtags: only the small ICP-targeted set below, never generic stock tags.
5. Keep a one-line record of what was posted (date, post id, run) in the run folder, e.g. `gen/runs/<run>/posted.md`.

## Who every post is for: the ICP (user, 2026-11-30)
Read `icp.md` (this folder) before writing any caption or picking a time. In short: English-speaking (US, UK, CA, AU, NZ, IE, ZA) creators with 20k-100k followers who teach a skill, get "can you teach this?" comments, post 3+/week and have no course/product yet. LaunchBack/Shadow Op builds that product for a 30% rev share.

**Caption playbook (attract the ICP):**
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
