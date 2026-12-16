-- Public application forms. Answers are saved as people type (partial saves), and a finished form adds or
-- updates the lead. Written only by the server (service role) for the public side; owners read and manage.
create table public.forms (
  id uuid primary key default gen_random_uuid(),       -- also the public link: /f/{id}
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  intro text check (intro is null or length(intro) <= 1000),
  questions jsonb not null default '[]',               -- extra questions: ["What do you sell?", ...]
  stage_id uuid references public.stages on delete set null, -- new leads land here
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.form_responses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  form_id uuid not null references public.forms on delete cascade,
  token_hash text not null,                            -- the browser's draft key, hashed
  answers jsonb not null default '{}',
  completed_at timestamptz,
  creator_id uuid references public.creators on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (form_id, token_hash)
);
create index form_responses_form on public.form_responses (form_id, updated_at desc);
create trigger forms_same_owner before insert or update on public.forms for each row execute function public.assert_same_owner();
create trigger form_responses_same_owner before insert or update on public.form_responses for each row execute function public.assert_same_owner();
alter table public.forms enable row level security;
alter table public.form_responses enable row level security;
revoke all on public.forms, public.form_responses from anon;
create policy owner_all on public.forms for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy owner_read on public.form_responses for select to authenticated using (owner_id = (select auth.uid()));
create policy owner_delete on public.form_responses for delete to authenticated using (owner_id = (select auth.uid()));
