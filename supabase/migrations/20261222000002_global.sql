-- PantryChef worldwide: countries, cuisines, cookbooks, a shared recipe library, community submissions and administration.

-- ── Administrators ──────────────────────────────────────────────────────────
-- Nobody can add themselves from the app. The project owner adds the first one in the SQL editor (see the README).
create table public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ── Languages, regions and countries ────────────────────────────────────────
create table public.languages (
  code text primary key check (code ~ '^[a-z]{2,8}$'),
  name text not null check (char_length(name) <= 60),
  native_name text not null check (char_length(native_name) <= 60),
  speech_code text not null check (char_length(speech_code) <= 12),
  rtl boolean not null default false,
  sort integer not null default 100
);
create table public.world_regions (
  code text primary key check (code ~ '^[a-z-]{2,40}$'),
  name text not null check (char_length(name) <= 60),
  sort integer not null default 100
);
create table public.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  name text not null check (char_length(name) between 1 and 80),
  region_code text not null references public.world_regions (code),
  food_notes text not null default '' check (char_length(food_notes) <= 2000)
);
create index countries_region on public.countries (region_code);
-- Regional and local food traditions inside a country.
create table public.country_regions (
  id bigint generated always as identity primary key,
  country_code text not null references public.countries (code) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  unique (country_code, name)
);
create table public.cuisines (
  name text primary key check (char_length(name) between 1 and 60),
  country_code text references public.countries (code) on delete set null,
  description text not null default '' check (char_length(description) <= 2000)
);
create index cuisines_country on public.cuisines (country_code);

-- ── Ingredients ─────────────────────────────────────────────────────────────
create table public.ingredients (
  key text primary key check (char_length(key) between 1 and 80),
  name text not null check (char_length(name) between 1 and 80),
  category text not null check (char_length(category) <= 20),
  unit text not null default 'g' check (char_length(unit) <= 12),
  shelf_days integer check (shelf_days > 0),
  aliases text[] not null default '{}',
  parent text,
  traits text[] not null default '{}',
  origin_countries text[] not null default '{}',
  description text not null default '' check (char_length(description) <= 1000),
  substitutes text not null default '' check (char_length(substitutes) <= 500),
  storage text not null default '' check (char_length(storage) <= 500),
  -- Built-in ingredients also live in the app's safety rules, so the database copy can't change their allergens.
  built_in boolean not null default false
);
create index ingredients_origin on public.ingredients using gin (origin_countries);
create table public.ingredient_translations (
  ingredient_key text not null references public.ingredients (key) on delete cascade,
  lang text not null references public.languages (code),
  names text[] not null check (cardinality(names) between 1 and 10),
  primary key (ingredient_key, lang)
);

-- ── Recipe library ──────────────────────────────────────────────────────────
create table public.library_recipes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,120}$'),
  title text not null check (char_length(title) between 1 and 160),
  local_title text check (char_length(local_title) <= 160),
  country_code text references public.countries (code) on delete set null,
  country_region text check (char_length(country_region) <= 80),
  cuisine text not null references public.cuisines (name) on update cascade,
  -- home_version: PantryChef's own take on a dish. open_source: from licensed or public-domain material. community: sent in by a member.
  kind text not null default 'home_version' check (kind in ('traditional', 'regional', 'home_version', 'open_source', 'adaptation', 'community', 'ai')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  culture text not null default '' check (char_length(culture) <= 2000),
  techniques text[] not null default '{}',
  -- Worked out from the recipe when it is saved, for filtering.
  diets text[] not null default '{}',
  meals text[] not null default '{}',
  level text not null default 'easy' check (level in ('easy', 'medium', 'hard')),
  contributor uuid references auth.users (id) on delete set null,
  contributor_name text check (char_length(contributor_name) <= 80),
  image_path text,
  image_credit text check (char_length(image_credit) <= 200),
  search_text text not null default '',
  verified_at timestamptz,
  verified_by uuid references auth.users (id) on delete set null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- "Traditional" is a claim. It needs a person who checked it.
  constraint traditional_needs_verification check (kind not in ('traditional', 'regional') or verified_at is not null)
);
create index library_country on public.library_recipes (country_code) where status = 'published';
create index library_cuisine on public.library_recipes (cuisine) where status = 'published';
create index library_newest on public.library_recipes (created_at desc) where status = 'published';
create index library_techniques on public.library_recipes using gin (techniques);
create index library_diets on public.library_recipes using gin (diets);
create index library_contributor on public.library_recipes (contributor);

create table public.library_recipe_ingredients (
  recipe_id uuid not null references public.library_recipes (id) on delete cascade,
  ingredient_key text not null,
  name text not null,
  optional boolean not null default false,
  primary key (recipe_id, ingredient_key)
);
create index library_ingredient on public.library_recipe_ingredients (ingredient_key);

create table public.library_recipe_sources (
  id bigint generated always as identity primary key,
  recipe_id uuid not null references public.library_recipes (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  url text check (url ~ '^https?://' and char_length(url) <= 1000),
  license text not null check (char_length(license) between 1 and 200),
  -- evidence supports what we say about the dish; content is where the recipe text itself came from.
  role text not null default 'evidence' check (role in ('evidence', 'content'))
);
create index library_sources_recipe on public.library_recipe_sources (recipe_id);

create table public.library_recipe_translations (
  recipe_id uuid not null references public.library_recipes (id) on delete cascade,
  lang text not null references public.languages (code),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  -- The recipe version this was translated from. An older one is out of date and isn't shown.
  version integer not null,
  reviewed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (recipe_id, lang)
);

create table public.library_recipe_versions (
  recipe_id uuid not null references public.library_recipes (id) on delete cascade,
  version integer not null,
  title text not null,
  data jsonb not null,
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now(),
  primary key (recipe_id, version)
);

create table public.library_opens (
  recipe_id uuid not null references public.library_recipes (id) on delete cascade,
  day date not null default current_date,
  opens integer not null default 1,
  primary key (recipe_id, day)
);

create function public.library_recipe_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.data is distinct from old.data then
    insert into public.library_recipe_versions (recipe_id, version, title, data, changed_by)
    values (old.id, old.version, old.title, old.data, auth.uid());
    new.version := old.version + 1;
    -- The check was made on the old text, so it no longer counts.
    if new.verified_at is not distinct from old.verified_at then
      new.verified_at := null;
      new.verified_by := null;
      if new.kind in ('traditional', 'regional') then new.kind := 'home_version'; end if;
    end if;
  end if;
  -- When a contributor deletes their account, their name goes too.
  if tg_op = 'UPDATE' and old.contributor is not null and new.contributor is null then new.contributor_name := null; end if;
  if new.verified_at is not null and not exists (select 1 from public.library_recipe_sources s where s.recipe_id = new.id and s.role = 'evidence') then
    raise exception 'a verified recipe needs a source' using errcode = 'P0002';
  end if;
  return new;
end $$;
create function public.library_recipe_after() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.library_recipe_ingredients where recipe_id = new.id;
  insert into public.library_recipe_ingredients (recipe_id, ingredient_key, name, optional)
  select new.id, i ->> 'key', max(i ->> 'name'), bool_and(coalesce((i ->> 'optional')::boolean, false))
  from jsonb_array_elements(coalesce(new.data -> 'ingredients', '[]')) i
  where i ->> 'key' is not null group by i ->> 'key';
  return null;
end $$;
create function public.keep_evidence() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.library_recipes r where r.id = old.recipe_id and r.verified_at is not null)
    and not exists (select 1 from public.library_recipe_sources s where s.recipe_id = old.recipe_id and s.role = 'evidence') then
    raise exception 'a verified recipe needs a source' using errcode = 'P0002';
  end if;
  return null;
end $$;
create trigger keep_evidence after update or delete on public.library_recipe_sources for each row execute function public.keep_evidence();
revoke execute on function public.library_recipe_before(), public.library_recipe_after(), public.keep_evidence() from public, anon, authenticated;
create trigger before_change before insert or update on public.library_recipes for each row execute function public.library_recipe_before();
create trigger after_change after insert or update of data on public.library_recipes for each row execute function public.library_recipe_after();
create trigger touch before update on public.library_recipes for each row execute function public.touch_updated_at();

-- Counts openings per day without recording who opened what.
create function public.record_library_open(p_slug text) returns void
language sql security definer set search_path = '' as $$
  insert into public.library_opens (recipe_id) select id from public.library_recipes where slug = p_slug and status = 'published' and auth.uid() is not null
  on conflict (recipe_id, day) do update set opens = public.library_opens.opens + 1;
$$;
revoke execute on function public.record_library_open(text) from public, anon;
grant execute on function public.record_library_open(text) to authenticated;

-- How many recipes each country has. Follows the reader's own access, so members only count published ones.
create view public.country_coverage with (security_invoker = true) as
  select c.code, c.name, c.region_code, count(r.id)::integer as recipes, count(r.verified_at)::integer as verified
  from public.countries c left join public.library_recipes r on r.country_code = c.code and r.status = 'published'
  group by c.code;
create view public.trending_recipes with (security_invoker = true) as
  select r.slug, sum(o.opens)::integer as opens from public.library_opens o join public.library_recipes r on r.id = o.recipe_id
  where r.status = 'published' and o.day > current_date - 14 group by r.slug;
revoke all on public.country_coverage, public.trending_recipes from anon;
grant select on public.country_coverage, public.trending_recipes to authenticated;

-- ── Cookbooks ───────────────────────────────────────────────────────────────
create table public.cookbooks (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,80}$'),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  background text not null default '' check (char_length(background) <= 4000),
  country_code text references public.countries (code) on delete set null,
  region_code text references public.world_regions (code) on delete set null,
  published boolean not null default true,
  sort integer not null default 100
);
create table public.cookbook_recipes (
  cookbook_slug text not null references public.cookbooks (slug) on delete cascade on update cascade,
  recipe_id uuid not null references public.library_recipes (id) on delete cascade,
  sort integer not null default 100,
  primary key (cookbook_slug, recipe_id)
);
create index cookbook_recipes_recipe on public.cookbook_recipes (recipe_id);

-- ── Community submissions ───────────────────────────────────────────────────
create table public.recipe_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  local_title text check (char_length(local_title) <= 160),
  country_code text not null references public.countries (code),
  country_region text check (char_length(country_region) <= 80),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 60000),
  culture text not null default '' check (char_length(culture) <= 2000),
  source_note text not null default '' check (char_length(source_note) <= 500),
  credit_name text not null check (char_length(credit_name) between 1 and 80),
  photo_path text check (photo_path is null or photo_path like user_id::text || '/submission/%'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewer_note text not null default '' check (char_length(reviewer_note) <= 1000),
  reviewed_at timestamptz,
  library_id uuid references public.library_recipes (id) on delete set null,
  created_at timestamptz not null default now()
);
create index submissions_user on public.recipe_submissions (user_id, created_at desc);
create index submissions_queue on public.recipe_submissions (created_at) where status = 'pending';
create index submissions_country on public.recipe_submissions (country_code);
create index submissions_library on public.recipe_submissions (library_id);
-- A cap, so the review queue can't be flooded by one account.
create function public.limit_submissions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text || 'submission', 0));
  if (select count(*) from public.recipe_submissions where user_id = new.user_id and status = 'pending') >= 10 then
    raise exception 'too many waiting' using errcode = 'P0003';
  end if;
  return new;
end $$;
revoke execute on function public.limit_submissions() from public, anon, authenticated;
create trigger limit_pending before insert on public.recipe_submissions for each row execute function public.limit_submissions();

-- ── Access ──────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  -- Reference content: every member reads it, only administrators change it.
  foreach t in array array['languages','world_regions','countries','country_regions','cuisines','ingredients','ingredient_translations','library_opens'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (true)', t);
    if t <> 'library_opens' then
      execute format('create policy "admins add" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
      execute format('create policy "admins change" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
      execute format('create policy "admins remove" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
    end if;
  end loop;
  foreach t in array array['library_recipes','library_recipe_ingredients','library_recipe_sources','library_recipe_translations','library_recipe_versions','cookbooks','cookbook_recipes','recipe_submissions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "admins manage" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;
create policy "members read published" on public.library_recipes for select to authenticated using (status = 'published');
create policy "members read published" on public.library_recipe_ingredients for select to authenticated using (exists (select 1 from public.library_recipes r where r.id = recipe_id and r.status = 'published'));
create policy "members read published" on public.library_recipe_sources for select to authenticated using (exists (select 1 from public.library_recipes r where r.id = recipe_id and r.status = 'published'));
create policy "members read published" on public.library_recipe_translations for select to authenticated using (exists (select 1 from public.library_recipes r where r.id = recipe_id and r.status = 'published'));
create policy "members read published" on public.cookbooks for select to authenticated using (published);
create policy "members read published" on public.cookbook_recipes for select to authenticated using (exists (select 1 from public.cookbooks c where c.slug = cookbook_slug and c.published));
create policy "own submissions" on public.recipe_submissions for select to authenticated using (user_id = (select auth.uid()));
create policy "submit as yourself" on public.recipe_submissions for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and library_id is null and reviewer_note = '' and reviewed_at is null);
create policy "withdraw own" on public.recipe_submissions for delete to authenticated using (user_id = (select auth.uid()) and status <> 'approved');

alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

-- ── Profiles and saved recipes ──────────────────────────────────────────────
alter table public.profiles drop constraint profiles_language_check;
alter table public.profiles
  add column country text check (country ~ '^[A-Z]{2}$'),
  add column region text check (char_length(region) <= 80),
  add column units text not null default 'original' check (units in ('original', 'metric', 'us')),
  add column equipment text[] not null default '{}' check (cardinality(equipment) <= 20);
-- New accounts start in the language they signed up in.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, language)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80),
    coalesce((select code from public.languages where code = new.raw_user_meta_data ->> 'language'), 'en'));
  return new;
end $$;

-- Translations of a person's saved recipe, by language code. The original is never replaced.
alter table public.recipes add column translations jsonb not null default '{}' check (jsonb_typeof(translations) = 'object');

-- ── Pictures ────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('library-media', 'library-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);
create policy "admins manage library media" on storage.objects for all to authenticated
  using (bucket_id = 'library-media' and (select public.is_admin()))
  with check (bucket_id = 'library-media' and (select public.is_admin()));
-- Reviewers can see photos people attach to a submission, and nothing else in their folder.
create policy "admins see submitted photos" on storage.objects for select to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[2] = 'submission' and (select public.is_admin()));
