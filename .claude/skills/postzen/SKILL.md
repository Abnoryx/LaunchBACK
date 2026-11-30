---
name: postzen
description: Post, schedule and manage the user's social posts (Instagram @launch.back reels and posts) through the PostZen API. Use whenever the user asks to post, publish, schedule, draft, queue, check or delete a post or reel, or to send a finished /gen or /rescene reel out, even if they only say "post it" or "put it on Instagram".
---
# PostZen (social posting API)

**Installed 2026-11-28 by the user's request, for every chat.** The API key is saved on the "LaunchBACK" cloud environment as a network secret for `api.postzen.dev`: the proxy injects `Authorization: Bearer ...` on every HTTPS request to that host. Never ask for, print or write the key anywhere (not in chat, not in files, not in git). Do NOT add your own Authorization header. If a script insists on an env var, set it to the placeholder `proxy-injected` for that command only. If a call returns 401/403, the saved key is wrong or revoked: ask the user to re-save it with `request_credential` for host `api.postzen.dev`.

## Connected right now (re-verified 2026-11-30)
- Instagram `@launch.back` ("Launch Back"), profile `LaunchBack` (id `m5722fqahmg07pc1x1h6xhxvwx8gzgw2`), accountId `j97c875mefv7strge0xgxfnpbx8gyg3c`, status connected. Re-read `GET /v1/accounts` before relying on this.
- Base URL `https://api.postzen.dev/v1`. OpenAPI: `https://www.postzen.dev/openapi.json` (read it with curl + python, not by eye: 650 KB).

## Read-only calls (safe any time)
`GET /v1/accounts` | `GET /v1/posts?accountId=..&status=..&limit=..` | `GET /v1/posts/{postId}` | `GET /v1/analytics?postId=..` | `GET /v1/analytics/best-time?platform=instagram&accountId=..` (slots in **UTC**, 0=Sunday; empty until the account has history; 402 = plan lacks analytics).

## Posting a reel (verified end to end 2026-11-28)
1. Upload: `POST /v1/media/presign {"filename","contentType":"video/mp4","size":<bytes>}` -> `uploadUrl` (R2) + `publicUrl` (media.postzen.dev). `PUT` the file to `uploadUrl` with `Content-Type: video/mp4` (200 = done). Do not use `/v1/media/upload-direct` for posts (deleted after 7 days, 25 MB cap).
2. `POST /v1/posts`, header `x-request-id: <run>-<YYYYMMDD>` (idempotency: a repeat returns **200 with `existingPost`**, no duplicate), body with exactly ONE mode (`scheduledFor` | `publishNow` | `isDraft` | `queuedFromProfile`):
   `content` (caption), `mediaItems:[{url: publicUrl}]`, `platforms:[{platform:"instagram", accountId, settings:{postType:"reel", shareToFeed:true}}]`. Without `postType:"reel"` a video is rejected ("Choose Reel for video"). Optional settings: `collaborators` (<=3 usernames), `firstComment` (<=2,200 chars), `trialParams:{graduationStrategy:"MANUAL"|"SS_PERFORMANCE"}` (shows to non-followers first; ineligible accounts fail at publish time, not at create). `userTags` are feed-only.
3. **Time zone:** always send `scheduledFor` as UTC with a `Z` suffix (e.g. `2026-12-02T18:00:00Z`) and `timezone:"UTC"`; it must be >=60 s in the future. Never hand-convert local times without stating both.
4. **No cover/thumbnail field** in PostZen's Instagram settings (Meta's `cover_url`/`thumb_offset` are not exposed), so Instagram uses the first frame: the reel's frame 0 must read as a cover.
5. Edit: `PUT /v1/posts/{id}` (omitted fields kept). Delete: `DELETE /v1/posts/{id}` works for draft/scheduled/failed/canceled only; published or publishing posts must be removed in the Instagram app.
Free plan: 20 platform-posts per UTC calendar month (402 `freePostLimitExceeded`, `details.periodEndsAt`). Meta caps API publishing at 50-100 posts per rolling 24 h (docs conflict; irrelevant at our volume). A body that passes validation DOES create the post; invalid-body probes create nothing.

## Pre-flight checklist (all must pass before showing the user the go/no-go)
```bash
f=workflows/video/renders/<run>_1080p.mp4
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate:format=duration,size -of compact "$f"
```
- [ ] audio stream present (`codec_type=audio`, `aac`, <=48 kHz) - no audio = hard stop (see below)
- [ ] video `h264`, `1080x1920` (9:16), 23-60 fps, MP4; duration <=90 s (house rule; Meta allows longer); size <=300 MB (Meta reel cap; PostZen re-host cap 100 MB for external URLs, so presign instead)
- [ ] the file is the final `_1080p.mp4`, not the 540p preview; frame 0 works as the cover
- [ ] caption <=2,200 chars and <=5 hashtags (Instagram cap since Dec 2025; we add none unless asked): `python3 -c "import sys;t=open(sys.argv[1]).read();print(len(t),t.count('#'))" caption.txt`
- [ ] handle written `launch.back`; firstComment/collaborators only if the user asked
- [ ] time slot chosen from the plan below, in UTC with `Z`; monthly post budget checked (`GET /v1/posts` this month)

## Errors (body: `{error, type?, code?, param?}`)
| Status | Meaning | Do |
|---|---|---|
| 200 + `existingPost` | idempotent replay, nothing new created | report the existing post |
| 400 | validation (`param` names the field) | fix body; nothing was created |
| 401 / 403 | key wrong/revoked / key read-only or no profile access | re-save via `request_credential`; never paste keys |
| 402 `paymentRequired` | `reason`: `freePostLimitExceeded`, `accountPaused`, ... | tell the user; wait for `periodEndsAt` or upgrade |
| 404 | wrong post/account id | re-list |
| 409 `post_publish_in_progress` | post is publishing | wait, then GET it |
| 429 `rate_limited` | `retryAfter` s (also `Retry-After` header) | sleep exactly that, retry once |
| 500 | server error | retry once with the SAME `x-request-id` |
| target `status:"failed"` | Meta refused: `error` + `platformError{code,subcode,fbtraceId}`; "Publishing failed after too many attempts" = PostZen gave up | report verbatim; never re-post without the user's yes |

## Post-publish check
1. Poll `GET /v1/posts/{id}` every ~30 s (max ~10 min) until the Instagram target is `published` or `failed` (statuses: draft, scheduled, pending, publishing, published, failed, canceled). For a scheduled post, check once after `scheduledFor`.
2. On `published`: report `platformPostUrl` + `platformPostId` from the API, ask the user to confirm on the phone that it plays with sound, and append to `gen/runs/<run>/posted.md`: date, UTC time, post id, URL, caption hash/first line.
3. After 24-48 h: `GET /v1/analytics?postId=<id>` (reels report `skipRate` = % skipped in first 3 s, `avgWatchTimeMs`, reach); add one line to `posted.md`. 202 = first sync pending, try later.

## Rules (publishing is outward-facing and can't be unsent)
1. **Never publish, schedule or delete a post unless the user asks for that in the current turn.** "Approved" for a reel render is not approval to post it. Drafts (`isDraft:true`) are safe: create a draft when the user says "get it ready to post".
2. Before any publish or schedule, show the user exactly what will go out (account, caption, media file, UTC + local time, settings) and get a clear yes. After it goes out, report the post id and status from the API, not from memory.
3. Reels need the final full-res video; run the pre-flight checklist first.
4. Posting copy must follow the run's `brief.md`/`script.txt` and use the handle `launch.back`; ask the user for the caption if none exists. No stock hashtags unless asked.
5. Keep the `posted.md` record (post-publish check, step 2).

## Hard stop: sound
A reel without a voice-over or audio is NOT scheduled or posted unless the user says it should be silent in that turn (user cancelled the silent Michelin post on 2026-11-29). `ffprobe` must show an audio stream before any publish/schedule.

## Posting times (refreshed 2026-11-30; audience = English-speaking creators: US, GB, CA, AU, NZ, IE, ZA)
Sources still conflict: Buffer (9.6M posts, Sep 2026) says Reels do best 6-11 pm local, Wed/Thu strongest; Sprout (2026) says Tue 1-7 pm, Wed 12-9 pm local; Later (975K reels) says midnight, Monday. No source clearly beats the plan, so keep it:
- **Primary 18:00 UTC Tue-Thu** = 1 pm ET / 10 am PT / 6 pm UK+IE / 8 pm ZA (Nov-Mar). Only slot where US, UK/IE and ZA are all awake; inside Sprout's window, start of Buffer's evening window for UK/IE/ZA.
- **Secondary 23:00 UTC** = 6 pm ET / 3 pm PT / 10 am Sydney / noon Auckland. Matches Buffer's Reels evening window for the US East coast; use it if Insights shows US-heavy or AU/NZ followers.
- **Regular posting days (user, 2026-11-30): Mon 23:00 UTC, Wed 18:00 UTC, Fri 18:00 UTC** — stored in `workflows/video/posting_schedule.json`. Default to the next free slot there when the user says "post it"/"best time", but still show caption/media/time and wait for the explicit ask. Tue/Thu 18:00 UTC stay valid one-offs.
- Daylight saving: slots stay fixed in UTC; local times shift by 1 h (US/UK/IE from Mar, AU/NZ from Apr/Oct). Restate local times when scheduling.
- Test 3 weeks, compare first-hour reach and `skipRate`, then lock; switch to `GET /v1/analytics/best-time` once it returns slots.

Sources: postzen.dev/openapi.json, docs.postzen.dev/platforms/instagram, developers.facebook.com/docs/instagram-platform (reel specs, content_publishing_limit), socialmediatoday.com/news/instagram-implements-new-limits-on-hashtag-use/808309, buffer.com/resources/when-is-the-best-time-to-post-on-instagram, sproutsocial.com/insights/best-times-to-post-on-social-media, later.com/blog/best-time-to-post-on-instagram
