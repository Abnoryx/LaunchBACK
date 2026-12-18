# Carousel mode (a plan row whose type is Carousel)

Read this when step P finds a Carousel row. It replaces steps C to G. Steps P, B, H and Learn still apply. No VO, no music: the Instagram API can't add sound to a carousel.

## Where the "proven" comes from
- **vidIQ:** the outlier search indexes Reels and TikTok only. For a carousel, run `vidiq_instagram_tiktok_outlier_search` (5 credits) for the stage. Take the **topic and hook** from the top outliers, and log the source handle and its multiple in the bank row (for example, I-001 used @bennettccoyne at 114x, a contrast hook).
- **Research** (content-plan `research.md` #8): carousels win on saves, reels win on reach. So the CTA is **Save** plus DM BUILD, and a carousel is used only where a 3-step framework reads better as slides.
- **The user's notes** from the first carousel (Thu 17 Dec 2026). These beat any default:
  - Liquid glass made in Canva looked "terrible". The v2 version looked "very AI". Don't use either.
  - "Use realistic elements and go in on one style": every slide is ONE real UI. The house style is the dark-mode iPhone Instagram comment sheet.
  - Commenters get random funny usernames (for example goblinmode.gary), never blurred bars. Keep an "example" tag on made-up comments.
  - "Too much red": red goes only on liked hearts and the logo. Accent words are white. Highlights are a soft grey.

## Steps
| # | Step | Output | Stop? |
|---|---|---|---|
| K1 | Idea | Same as step B. Show 3-5 ranked hooks: slide 1 is 9 words or fewer, in the ICP's words. | **yes: pick one** |
| K2 | Slide copy | 6-8 slides. Slide 1 is the hook, slides 2 to n-1 hold one idea each (one framework step per slide), and the last slide is "Save this" plus DM BUILD. Put the copy in a code block, as headline + comments + replies per slide. Draft the caption and first comment in the same pass (metricool skill). | **yes: copy** |
| K3 | Render | Copy `content/carousels/2026-12-17_teach_signal/render.js` into `content/carousels/<date>_<slug>/` and change only the `slides` array. Run `node render.js <interFontsDir> slides workflows/video/library/assets/launchback_mark.png` (fonts: `@fontsource/inter@5`, embedded as base64), then make `preview.jpg` (a 4x2 contact sheet). The output is 1080x1350 PNGs. | no |
| K4 | QC | Look at every slide in the sheet: no clipped text, at most 3 comments per slide, red only on hearts and the logo, page number i/n, CTA on the last slide only, no money terms, 3-5 hashtags. | no |
| K5 | Send | `SendUserFile` preview.jpg, plus the caption and first comment in one code block. | **yes: notes or approve** |
| K6 | Post | Use the metricool skill: upload each slide PNG to Blob (`jobs.q.blob_put`), then schedule one Metricool carousel post with the slide URLs in order and the caption (put the first comment in Metricool's first-comment field if the connector has one, else tell the user to add it), in a Mon, Wed or Thu slot. It counts toward the 20 a month. Only on the user's yes in that turn. Then write `posted.md`, set the bank row to used and the cycle row to scheduled. | **yes** |

- Each user note goes to `python3 -m gen.learn note <run> "<note>" "<change>"` and, if it is a style rule, into the user's notes list above.
- No vidIQ credits: say so, take the hook from the bank row's earlier vidIQ research, and flag it for a redo.
