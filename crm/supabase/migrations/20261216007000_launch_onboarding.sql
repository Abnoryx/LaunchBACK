-- Launch tracker and creator onboarding.
-- Deals gain two statuses (prelaunch, evergreen) and a launch date. Moving a deal to prelaunch creates dated
-- follow-ups from the owner's launch plan; a new deal gets the owner's onboarding checklist.
alter table public.deals drop constraint deals_status_check;
alter table public.deals add constraint deals_status_check check (status in ('building','prelaunch','live','evergreen','paused','ended'));
alter table public.deals
  add column launch_on date,
  add column launch_tasks_at timestamptz; -- when the launch follow-ups were made (only once per deal)

alter table public.settings
  -- [{ "day": -14, "title": "Teaser story" }, ...]: day is relative to the launch date
  add column launch_plan jsonb not null default '[
    {"day": -14, "title": "Teaser story: something is coming"},
    {"day": -10, "title": "Story poll: what they struggle with"},
    {"day": -7, "title": "Behind-the-scenes story of the product"},
    {"day": -5, "title": "Open the waitlist (link sticker)"},
    {"day": -3, "title": "Story: results or a testimonial"},
    {"day": -1, "title": "Countdown sticker: launches tomorrow"},
    {"day": 0, "title": "Launch day: link in bio and stories"},
    {"day": 1, "title": "Story: first buyers and reactions"},
    {"day": 3, "title": "Story: answer questions"},
    {"day": 7, "title": "Check launch numbers with the creator"}
  ]'::jsonb,
  add column onboarding_plan jsonb not null default '["Agreement sent and agreed", "Creator set up their Whop store", "Whop webhook added in launchback", "Product outline approved", "Content recorded", "Sales page live"]'::jsonb;

create table public.deal_steps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  deal_id uuid not null references public.deals on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  position int not null default 0,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index deal_steps_deal on public.deal_steps (deal_id, position);
create trigger deal_steps_same_owner before insert or update on public.deal_steps for each row execute function public.assert_same_owner();
alter table public.deal_steps enable row level security;
revoke all on public.deal_steps from anon;
create policy owner_all on public.deal_steps for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
