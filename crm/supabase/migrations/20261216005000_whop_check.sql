-- Nightly Whop check: a read-only Whop API key per endpoint (stored in secrets as whop_api:{id}) and the last result.
alter table public.whop_endpoints
  add column has_api_key boolean not null default false,
  add column last_check_at timestamptz,
  add column last_check_note text;
