-- Which tutorials someone has finished or skipped, so each is shown once per person and not once per device.
alter table public.profiles add column tutorials_seen text[] not null default '{}' check (cardinality(tutorials_seen) <= 20);
-- Anyone who already has an account isn't new.
update public.profiles set tutorials_seen = '{welcome,cooking}';
