-- Click-test fixes (2026-12-16).
-- 1. New workspaces default to the owner's timezone, and a workspace still on the old default
--    (never changed in Settings) moves to it, so times stop showing in New York time.
alter table public.settings alter column timezone set default 'Asia/Kolkata';
update public.settings set timezone = 'Asia/Kolkata' where timezone = 'America/New_York';
-- 2. Forms show up in the audit log (and its Forms filter).
create trigger forms_audit after insert or update or delete on public.forms for each row execute function public.write_audit();
