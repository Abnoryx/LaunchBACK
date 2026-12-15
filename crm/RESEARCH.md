# RESEARCH — Nenbase (public sources only)

Clean-room notes for rebuilding **functionality and layout** as **launchback** (Shadow Op's internal CRM).
No Nenbase code, copy, logo, name, images or colours are reused. No account or trial was created.
Researched 2026-12-15.

## Sources

| # | Source | Used for |
|---|---|---|
| S1 | nenbase.ai (home, incl. live HTML app mockups) | screens, fields, flows, integrations |
| S2 | nenbase.ai/pricing | plans |
| S3 | nenbase.ai/privacy | stack, sub-processors, data types, DM inbox, AI |
| S4 | nenbase.ai/terms | 18+ rule, wallet, roles, automations |
| S5 | nenbase.ai/acceptable-use, /sms-terms, /refund-policy | recording + messaging rules |
| S6 | buttondown.com reviews (Travis Sharp, Cameron Brooks) — affiliate-style | price on Whop ($497/30d, struck-through $621.25) |
| S7 | docs.whop.com (webhooks guide, Payment object) | our Whop integration |

Layout references: `references/` (gitignored, re-create with `node scripts/fetch-references.mjs`).

| File | Shows |
|---|---|
| nb-top.png | App shell: left sidebar, Dashboard (KPI tiles, cash chart, leads table), right "Live activity" rail, "Ask your AI" card |
| nb-crm.png | Lead detail: header (avatar, name, stage chip, source line, Call/Text), application answer cards, next-step card, right "Lead details" key–value panel |
| nb-tracking.png | "What we track" category grid + integration list |
| nb-how-it-works.png | One lead's timeline: first touch → website → application → follow-up → call → payment → reporting |
| nb-business-ai.png | AI chat over CRM data via MCP; booked-call automation (trigger + 6 steps with delays) |
| nb-home-full.png / nb-home-mobile-top.png | full page; mobile width |

## Product facts

- **Pitch:** a done-for-you backend/CRM for info offers (coaching). "Built and managed for you". [S1]
- **Proof claims:** 52+ backends, ~$7.9M tracked in 124 days. [S1]
- **Replaces:** HighLevel, Hyros, Zapier, Typeform, Kit, Airtable and an admin VA (≈$1,613+/mo). [S1] (The brief said GoHighLevel + Zapier + Kit; the site also lists Hyros, Typeform, Airtable.)
- **Pricing:** Individual $497 / 30 days; Agency $497 incl. 1 account, +$297 per extra client account; extra independent account $497. Apply + buildout call. [S2]
- **Paid pause:** $47 / 30 days keeps the data while the account is closed. [S4]
- **Usage wallet:** calls, texts, email and numbers are paid from a prepaid wallet topped up via Stripe. Subscriptions are billed through Whop. [S3][S4]
- **Age:** users must be 18+. [S4]
- **Retention:** data kept 90 days after cancellation, then deleted. [S3]
- **Installable app:** there is a `/download` page, a JS app (content not readable). [S1]

## Stack / sub-processors [S3]

Vercel, Supabase (data + recordings on AWS US), Twilio (voice, SMS, numbers), Sendblue (iMessage), Deepgram or OpenAI (speech-to-text), OpenRouter / OpenAI / Anthropic (summaries + in-app assistant), Stripe (wallet), Whop (subscriptions). The marketing site is built on Framer.

## Screens and fields

### App shell [S1 nb-top]
- **Sidebar:** workspace switcher (client name + logo); search (⌘K); Dashboard; Leads (count badge); Pipeline; Sales Calls; Conversations; Payments; Ads; Students; Events; Automations; Ask AI; user chip at the bottom.
- **Right rail:** "Live activity" with a streaming indicator. Each item has an icon, title, subtitle and relative time. Item types seen: email opened, partial saved (form), new lead (source icon), showed (call recorded, duration), payment collected (amount, Whop), call booked (time, closer), text sent (seconds after applying).

### Dashboard [S1]
- **Header:** "Dashboard" + subtitle; Live toggle; range selector ("Last 30 days").
- **KPI tiles:** each has a value and a delta vs the previous period. Tiles: Cash collected, Calls booked, Show rate, Close rate, Return on ads.
- **Chart:** Cash collected bars, collected vs scheduled.
- **Recent leads table:** Lead, Stage (chip), Value, Closer, Source (icon).
- **Ask-AI card:** sample question → answer.

### Leads / Lead detail [S1 nb-crm]
- **Header:** avatar initials, name, stage chip; source · funnel · "applied 9:14 am"; buttons Call (primary) and Text.
- **Application cards:** answers (Revenue, Offer, Goal).
- **Next-step card:** "call within 5 minutes"; speed to lead tracked for setters.
- **Timeline chips:** Applied → Called → Booked → Reminders set, with times.
- **Lead details panel:** Stage, Source, Campaign, VSL watched (m:ss of m:ss), Setter, Closer, Speed to lead.
- **Mini icon rail inside lead view:** pipeline, calls, calendar, automations.

### Pipeline [S1]
- Stages seen: Applied, Booked, Showed, Closed, Partial (partial = paid part / payment plan).

### Tracking categories [S1]
Ads (spend, return); Website (visits, VSL views); Applications (every answer and partial); Dialing (dials, speed to lead); Sales calls (shows, close rate); Payments (cash, plans, payouts); Students (onboarding, renewals); Custom events.

### Lead journey (how it works) [S1]
Meta ad click (campaign + creative captured) → VSL watch time → application (time to apply, revenue band, niche; qualified) → auto text + email in 4s, closer notified, reminders queued → call showed/closed, recorded + transcribed → $ collected via Whop, commissions split automatically → ROAS per ad.

### Automations [S1]
Trigger "Call booked" → send confirmation email (+1s) → confirmation text (+2s) → notify team (+2s) → move pipeline stage to Booked (+3s) → add tag (+3s) → start pre-call follow-up sequence (+4s). Terms: automations can send messages, move records, create bookings, notify the team and send data to connected services. [S4]

### Ask AI [S1][S3]
- Plain-English questions over CRM, payment and attribution data.
- Exposed through an **MCP server** to the user's own AI. There is also an in-app assistant and AI dashboard cards.
- AI output is labelled as reviewable.

### Calls [S3][S5]
- Browser dialer, recorded by default.
- Recording notice chosen by the customer.
- Booked calls carry an opt-out/delete-recording link.
- Transcripts and summaries.

### Conversations [S3]
- Channels: SMS (Twilio), iMessage (Sendblue), Gmail 1:1 email with reply sync.
- **Instagram DM inbox (Meta API):** read conversations, send messages, reactions and images. Sent text is stored, received content is not stored.

### Other connected sources [S3]
- **Channel analytics:** YouTube (channel analytics); Instagram professional account (posts, stories, reach, follower demographics).
- **Calendars and webinars:** Zoom webinars (read-only registrants and attendance); Google Calendar / Cal.com / Calendly.
- **CRMs:** GoHighLevel, Close.
- **Funnels and forms:** ClickFunnels, Webflow, Typeform, Tally.
- **Email and community:** Kit, Discord, Slack.
- **Other:** Airtable, Fathom.
- **Payments:** Whop, Fanbasis, Stripe.

### Integrations listed on site (18) [S1]
Meta Conversions API, Whop, Commas, Base44, Square, Stripe, Calendly, Kit, Tally, Typeform, Discord, Skool, Slack, Sendblue, ProjectBlue, Ready, Roezan, WebinarJam. Privacy policy adds GoHighLevel, Close, Cal.com, Google Calendar, YouTube, Instagram, TikTok, Zoom, Webflow, ClickFunnels, Airtable, Fathom, Fanbasis.

### Accounts / roles [S2][S4]
- Team invites with roles.
- Agency: one login across many client accounts, with teammate access to selected clients.
- Audit log of important actions.
- Consent records per lead (SMS).

## Whop facts for our build [S7]
- **Webhooks:** Standard Webhooks spec.
  - Headers: `webhook-id`, `webhook-timestamp`, `webhook-signature: v1,<base64>`.
  - Signature: HMAC-SHA256 over `{id}.{timestamp}.{rawBody}`, keyed by the UTF-8 bytes of the whole `ws_…` secret (not base64-decoded).
  - Timestamp tolerance: 5 min. Retries unless a 2xx comes back within 5 s.
  - Test vector in `src/lib/whop.test.ts`.
- **Events used:** `payment.succeeded`, `payment.failed`, `refund.created`, `refund.updated`, `dispute.created`, `dispute.updated`. The envelope is `{id, type, timestamp, account_id|company_id, data}`.
- **Payment fields used:**
  - Ids and status: `id`, `status`, `substatus`, `product_id`, `account_id`.
  - Money: `currency`, `total` (after discounts, incl. tax), `amount_after_fees` (total less Whop fees), `tax`, `refunded_amount`. Money values are `{amount:"10.00", currency}` decimal strings.
  - Dates and buyer: `paid_at`, `refunded_at`, `dispute_created_at`, `customer_email`.
- **Webhook setup:** created per account (Dashboard → Developer → Create webhook). `GET /api/v1/payments` supports backfill with an API key. A sandbox exists at sandbox-api.whop.com.

## Could not confirm
- **YouTube:** Jonas Rorwick's videos (@JonasRorwick). Search found no indexed videos or transcripts; youtube.com is not on the allowlist, and paid scrapers were declined (default).
- **Socials and listings:** Instagram @jonas.rorwick, X, LinkedIn, Reddit, Product Hunt. Not fetched (free-only rule). No Product Hunt or G2 listing appeared in search.
- **Interior screens never shown publicly:** Sales Calls, Conversations, Payments, Ads, Students, Events, Automations builder, settings. Layouts for these are our own designs following the shell pattern.
- **Phone app:** `/download` exists (installable app). Platform unknown; likely a PWA or desktop wrapper.
- **Whop age rule:** not confirmed in the docs read. Assume 18+ for payouts → a parent should own it.
