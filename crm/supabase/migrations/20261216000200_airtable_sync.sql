-- Airtable is the source of truth for leads: launchback pulls changes on page loads (throttled) and once a day in full.
alter table public.settings
  add column airtable_sync_claimed_at timestamptz, -- throttle: one sync at a time, at most once a minute
  add column airtable_cursor timestamptz,          -- start time of the last successful sync; next pull asks for records changed since
  add column airtable_full_at timestamptz;         -- last full sync (also removes leads deleted in Airtable)
