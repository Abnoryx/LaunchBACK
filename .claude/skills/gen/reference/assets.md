# /gen assets: real first, generated last (user rules 2026-11-25, 11-28, 12-02)

## Order of preference for every visible asset
1. **A real screenshot or photo of the actual thing.** This covers our own launch.back Instagram page, posts and profile, real app screens, and real products. Ask the user for these or capture them. Never fake a "screenshot" of a real platform with generated art (user, 11-28: "even the insta page looked AI").
2. **Real free-licence footage, photos or motion assets** (CC0, public domain, free for commercial use). Sources: Wikimedia Commons, `images.unsplash.com`, files the user supplies. Note each licence and credit in the run's `brief.md`.
3. **A library asset:** run `gen.shotlist --assets` to search `library/assets/m_*.png` and `launchback_mark.png`. `needle_logo.png` is another creator's "e", NOT ours.
4. **Generated with Higgsfield, only when steps 1-2 found nothing** (user 12-07: search free platforms properly first; don't default to code-drawn art). Code-drawn images only for plain fills.
5. **Generated, last resort.** It must never imitate a real screenshot or real footage. List every generated stand-in in the version's notes.

## Fetching
- Fetch early, one request at a time. Cache files in `gen/runs/<run>/assets_real/` and `library/assets/`.
- Wikimedia returns 429 after many searches. pexels and pixabay return 403. mixkit and archive.org don't resolve.
- If nothing real can be found: **stop and ask the user** for a clip or screenshot. Don't quietly generate one.

## Swapping the template's own assets
- The original assets are wallpapers, photos, B-roll, logos, icons and badges. Replace anything that is third-party, off-topic or plain "og stuff".
- **Swapping isn't enough when the scene itself doesn't fit the line:** refit it (`../../motion/reference/refit.md`).
- **Never leave a slot empty.** An empty slot kills the scene's animation.
- Fill the exact footage ids the original animates, so the original motion plays on the new asset.
- After swapping video footage, run `rm -rf /tmp/engine-cache*`.
- Handle `launch.back` replaces every creator handle or watermark (`earnera.co`, post names, profile cards).
- `library/assets/launchback_mark.png` replaces creator logos and avatars.
- UI chrome (notifications, posts, profiles) gets our names and badges, never blank or third-party.
- Brand care: no third-party logos, mascots or marks.

## Generating (Higgsfield)
- Use `generate_image` with `gpt_image_2_6`, about 0.75 credits each. A 5 s video costs about 35 credits, so prefer a still animated in our engine.
- Stickers and icons: generate on flat magenta, key it out, add a white die-cut outline.
- Keep one look per reel.
- **Budget:** hard cap of 100 credits per project. Quote the total to the user before spending.
- **If Higgsfield is unavailable** (no subscription or no credits): give the user a detailed copy-paste prompt per asset. Include subject, style, framing (9:16 or exact size), background (magenta for cut-outs), lighting, lens, what to avoid, the file name, and the slot it fills. Do the same for music.
