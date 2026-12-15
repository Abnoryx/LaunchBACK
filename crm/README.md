# launchback CRM

Shadow Op's internal CRM (Next.js 15 + Supabase). What it does and why: `SPEC.md`. Build history: `CHANGELOG.md`.

## Run it locally
Node 22+ and Docker. The full steps, test keys for the mocks and the 10-pass check are in `CHECKLIST.md`, section 1.

```bash
npm install
npx supabase start
cp .env.example .env.local   # fill from `npx supabase status`
npm run db:reset             # fresh database + the owner login from .env.local
npm run dev
```

## Checks
```bash
npx tsc --noEmit -p . && npx eslint src
npx vitest run        # unit + integration; the integration tests wipe the TEST_OWNER's local data
npx playwright test   # needs a Chromium for Playwright
```
