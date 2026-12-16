-- Hours spent on a deal, for profit per hour (Payments > Profit).
alter table public.deals add column hours_logged numeric(7,2) not null default 0 check (hours_logged between 0 and 100000);
