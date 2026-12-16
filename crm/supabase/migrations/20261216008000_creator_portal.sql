-- Read-only creator page: a private link per creator. Only a SHA-256 of the token is stored.
alter table public.creators add column portal_token_hash text, add column portal_created_at timestamptz;
create unique index creators_portal_token on public.creators (portal_token_hash) where portal_token_hash is not null;
