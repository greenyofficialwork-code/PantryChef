-- PantryChef schema. Every user-owned table has RLS restricting rows to their owner, and
-- cross-table references use (id, user_id) keys so a row can never point at another user's data.

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- ── Profiles ────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_path text,
  language text not null default 'en' check (language in ('en', 'fil', 'taglish')),
  skill_level text not null default 'beginner' check (skill_level in ('beginner', 'intermediate', 'advanced')),
  dietary text[] not null default '{}' check (cardinality(dietary) <= 20),
  allergies text[] not null default '{}' check (cardinality(allergies) <= 40),
  cuisines text[] not null default '{}' check (cardinality(cuisines) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80));
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Pantry ──────────────────────────────────────────────────────────────────
create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  item_key text not null check (char_length(item_key) between 1 and 80),
  category text not null default 'other' check (category in (
    'meat','seafood','vegetables','fruits','dairy','eggs','grains','pasta','spices','sauces','baking','canned','frozen','other')),
  quantity numeric(12,3) not null default 1 check (quantity >= 0),
  unit text not null default 'pcs' check (char_length(unit) <= 12),
  expires_on date,
  notes text not null default '' check (char_length(notes) <= 500),
  photo_path text,
  use_count integer not null default 0 check (use_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, item_key)
);
create index pantry_items_expiry on public.pantry_items (user_id, expires_on);

-- ── Recipes ─────────────────────────────────────────────────────────────────
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source text not null check (source in ('ai', 'cookbook')),
  cookbook_slug text,
  title text not null check (char_length(title) between 1 and 160),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  image_path text,
  is_favorite boolean not null default false,
  rating smallint check (rating between 1 and 5),
  notes text not null default '' check (char_length(notes) <= 4000),
  last_viewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, cookbook_slug)
);
create index recipes_recent on public.recipes (user_id, created_at desc);
create index recipes_viewed on public.recipes (user_id, last_viewed_at desc nulls last);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, name)
);

create table public.collection_recipes (
  collection_id uuid not null,
  recipe_id uuid not null,
  user_id uuid not null default auth.uid(),
  added_at timestamptz not null default now(),
  primary key (collection_id, recipe_id),
  foreign key (collection_id, user_id) references public.collections (id, user_id) on delete cascade,
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete cascade
);
create index collection_recipes_recipe on public.collection_recipes (recipe_id, user_id);

-- ── Shopping ────────────────────────────────────────────────────────────────
create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  item_key text not null check (char_length(item_key) between 1 and 80),
  category text not null default 'other' check (char_length(category) <= 20),
  quantity numeric(12,3) check (quantity >= 0),
  unit text check (char_length(unit) <= 12),
  recipe_title text check (char_length(recipe_title) <= 160),
  purchased_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index shopping_items_one_open on public.shopping_items (user_id, item_key) where purchased_at is null;

-- ── Cooking sessions ────────────────────────────────────────────────────────
create table public.cooking_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipe_id uuid,
  recipe_title text not null check (char_length(recipe_title) <= 160),
  servings numeric(6,2) not null check (servings > 0),
  current_step integer not null default 0 check (current_step >= 0),
  status text not null default 'active' check (status in ('active', 'completed', 'abandoned')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  -- History survives when the recipe itself is deleted.
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete set null (recipe_id)
);
create unique index cooking_sessions_one_active on public.cooking_sessions (user_id, recipe_id) where status = 'active';
create index cooking_sessions_history on public.cooking_sessions (user_id, started_at desc);
create index cooking_sessions_recipe on public.cooking_sessions (recipe_id, user_id);

-- ── Assistant conversation ──────────────────────────────────────────────────
create table public.chat_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 12000),
  created_at timestamptz not null default now()
);
create index chat_messages_recent on public.chat_messages (user_id, id desc);

-- ── AI usage quota ──────────────────────────────────────────────────────────
-- Users can read their usage but only the function below can write it, so quotas can't be reset.
create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (char_length(kind) <= 20),
  created_at timestamptz not null default now()
);
create index ai_usage_window on public.ai_usage (user_id, kind, created_at desc);

create function public.consume_ai_quota(p_kind text, p_limit integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  -- Serialise per user and kind so parallel requests can't slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended(uid::text || p_kind, 0));
  if (select count(*) from public.ai_usage
      where user_id = uid and kind = p_kind and created_at > now() - interval '1 day') >= p_limit then
    return false;
  end if;
  insert into public.ai_usage (user_id, kind) values (uid, p_kind);
  return true;
end $$;

create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.consume_ai_quota(text, integer), public.delete_account() from public, anon;
grant execute on function public.consume_ai_quota(text, integer), public.delete_account() to authenticated;

-- ── updated_at, RLS and grants ──────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['profiles','pantry_items','recipes','shopping_items','cooking_sessions'] loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;

  foreach t in array array['pantry_items','recipes','collections','collection_recipes','shopping_items','cooking_sessions','chat_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner only" on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke all on public.profiles from anon, authenticated;
grant select, update on public.profiles to authenticated;

alter table public.ai_usage enable row level security;
create policy "read own usage" on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;

-- ── Storage: one private bucket, one folder per user ────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('user-media', 'user-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "own media only" on storage.objects for all to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
