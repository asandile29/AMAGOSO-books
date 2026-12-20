-- AMAGOSO Digital Library — core schema for Supabase Postgres.
-- Column names match backend/Data/AppDbContext.cs so the .NET API and the
-- Next.js API routes read the same tables. Safe to re-run.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- enums
do $$ begin
  if not exists (select 1 from pg_type where typname = 'user_role' and typnamespace = 'public'::regnamespace) then
    create type public.user_role as enum ('super_admin','amagoso_staff','library_admin','library_user','individual_user');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'user_status' and typnamespace = 'public'::regnamespace) then
    create type public.user_status as enum ('active','disabled');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'library_status' and typnamespace = 'public'::regnamespace) then
    create type public.library_status as enum ('active','suspended','pending');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'member_role' and typnamespace = 'public'::regnamespace) then
    create type public.member_role as enum ('library_admin','library_user');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'plan_type' and typnamespace = 'public'::regnamespace) then
    create type public.plan_type as enum ('individual','library');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'billing_interval' and typnamespace = 'public'::regnamespace) then
    create type public.billing_interval as enum ('monthly','annual');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'subscription_status' and typnamespace = 'public'::regnamespace) then
    create type public.subscription_status as enum ('pending','active','cancelled','expired','past_due');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'payment_status' and typnamespace = 'public'::regnamespace) then
    create type public.payment_status as enum ('pending','successful','failed','refunded','cancelled');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'invoice_status' and typnamespace = 'public'::regnamespace) then
    create type public.invoice_status as enum ('pending','paid','overdue','cancelled');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'book_status' and typnamespace = 'public'::regnamespace) then
    create type public.book_status as enum ('draft','published','archived');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'licence_status' and typnamespace = 'public'::regnamespace) then
    create type public.licence_status as enum ('pending','active','expired','revoked');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'support_priority' and typnamespace = 'public'::regnamespace) then
    create type public.support_priority as enum ('low','medium','high','urgent');
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_type where typname = 'support_status' and typnamespace = 'public'::regnamespace) then
    create type public.support_status as enum ('open','in_progress','resolved','closed');
  end if;
end $$;

-- ---------------------------------------------------------------- tables
create table if not exists public.libraries (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  name text not null unique,
  location text,
  province text,
  type text not null default 'Public',
  member_count integer not null default 0,
  partner_since text,
  contact text,
  description text,
  status public.library_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One profile row per Supabase Auth user.
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  first_name text,
  last_name text,
  role public.user_role not null default 'individual_user',
  status public.user_status not null default 'active',
  library_id uuid references public.libraries(id) on delete set null,
  institution text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists users_library_id_idx on public.users(library_id);

create table if not exists public.library_members (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role public.member_role not null default 'library_user',
  status public.user_status not null default 'active',
  created_at timestamptz not null default now(),
  unique (library_id, user_id)
);
create index if not exists library_members_user_id_idx on public.library_members(user_id);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan_type public.plan_type not null default 'individual',
  billing_interval public.billing_interval not null default 'monthly',
  price numeric(10,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, billing_interval)
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  library_id uuid references public.libraries(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  status public.subscription_status not null default 'pending',
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists subscriptions_user_id_idx on public.subscriptions(user_id);
create index if not exists subscriptions_library_id_idx on public.subscriptions(library_id);
create index if not exists subscriptions_plan_id_idx on public.subscriptions(plan_id);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  library_id uuid references public.libraries(id) on delete set null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  amount numeric(10,2) not null,
  currency text not null default 'ZAR',
  status public.payment_status not null default 'pending',
  provider_payment_id text,
  created_at timestamptz not null default now()
);
create index if not exists payments_user_id_idx on public.payments(user_id);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  library_id uuid references public.libraries(id) on delete set null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  amount numeric(10,2) not null,
  currency text not null default 'ZAR',
  status public.invoice_status not null default 'pending',
  issued_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists invoices_user_id_idx on public.invoices(user_id);

create table if not exists public.languages (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text,
  created_at timestamptz not null default now()
);

create table if not exists public.genres (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  author_name text,
  description text,
  cover_url text,
  cover_color text,
  book_file_path text,
  isbn text,
  publisher text,
  publication_year integer,
  pages integer,
  rating numeric(2,1) not null default 0,
  rating_count integer not null default 0,
  tags text[] not null default '{}',
  language_id uuid references public.languages(id),
  genre_id uuid references public.genres(id),
  status public.book_status not null default 'draft',
  is_featured boolean not null default false,
  is_new boolean not null default false,
  is_popular boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index if not exists books_language_id_idx on public.books(language_id);
create index if not exists books_genre_id_idx on public.books(genre_id);
create index if not exists books_status_published_idx on public.books(status, published_at desc);

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.collection_books (
  collection_id uuid not null references public.collections(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (collection_id, book_id)
);
create index if not exists collection_books_book_id_idx on public.collection_books(book_id);

create table if not exists public.book_licences (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  library_id uuid references public.libraries(id) on delete cascade,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status public.licence_status not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists book_licences_book_id_idx on public.book_licences(book_id);
create index if not exists book_licences_library_id_idx on public.book_licences(library_id);

create table if not exists public.reading_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  progress_percentage numeric(5,2) not null default 0,
  current_page integer,
  total_pages integer,
  updated_at timestamptz not null default now(),
  unique (user_id, book_id)
);
create index if not exists reading_progress_book_id_idx on public.reading_progress(book_id);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  label text,
  page_number integer,
  location text,
  created_at timestamptz not null default now()
);
create index if not exists bookmarks_user_id_idx on public.bookmarks(user_id);
create index if not exists bookmarks_book_id_idx on public.bookmarks(book_id);

create table if not exists public.reading_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer not null default 0,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists reading_history_user_id_idx on public.reading_history(user_id);
create index if not exists reading_history_book_id_idx on public.reading_history(book_id);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  library_id uuid references public.libraries(id) on delete set null,
  subject text not null,
  description text not null,
  priority public.support_priority not null default 'medium',
  status public.support_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_tickets_user_id_idx on public.support_tickets(user_id);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references public.users(id) on delete set null,
  action text not null,
  resource_type text,
  resource_id text,
  metadata_json text,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_actor_idx on public.audit_logs(actor_user_id);

-- ---------------------------------------------------------------- public catalogue view
-- security_invoker: the view obeys the caller's RLS on books (published only for the public).
create or replace view public.books_public with (security_invoker = true) as
select
  b.id,
  b.slug,
  b.title,
  b.author_name,
  b.description,
  b.cover_url,
  b.cover_color,
  b.book_file_path,
  b.isbn,
  b.publisher,
  b.publication_year,
  b.pages,
  b.rating,
  b.rating_count,
  b.tags,
  l.name as language,
  g.name as genre,
  b.status::text as status,
  b.is_featured,
  b.is_new,
  b.is_popular,
  b.published_at,
  b.created_at
from public.books b
left join public.languages l on l.id = b.language_id
left join public.genres g on g.id = b.genre_id
where b.status = 'published';

-- ---------------------------------------------------------------- helpers
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['libraries','users','books','support_tickets'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- Role of the signed-in user. SECURITY DEFINER so policies on public.users can call it without recursion.
create or replace function public.current_app_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.users where id = (select auth.uid())
$$;

create or replace function public.current_library_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select library_id from public.users where id = (select auth.uid())
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_app_role() in ('super_admin','amagoso_staff'), false)
$$;

-- New Supabase Auth sign-ups always get a plain reader profile.
-- Elevated roles are only ever granted by staff (or the seed script), never from sign-up metadata.
create or replace function public.handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, email, first_name, last_name, institution, role)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data->>'first_name', ''),
    nullif(new.raw_user_meta_data->>'last_name', ''),
    nullif(new.raw_user_meta_data->>'institution', ''),
    'individual_user'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Users may edit their own name, never their role, status or library.
revoke update on public.users from authenticated;
grant update (first_name, last_name, institution, avatar_url) on public.users to authenticated;

-- ---------------------------------------------------------------- row level security
alter table public.libraries        enable row level security;
alter table public.users            enable row level security;
alter table public.library_members  enable row level security;
alter table public.plans            enable row level security;
alter table public.subscriptions    enable row level security;
alter table public.payments         enable row level security;
alter table public.invoices         enable row level security;
alter table public.languages        enable row level security;
alter table public.genres           enable row level security;
alter table public.books            enable row level security;
alter table public.collections      enable row level security;
alter table public.collection_books enable row level security;
alter table public.book_licences    enable row level security;
alter table public.reading_progress enable row level security;
alter table public.bookmarks        enable row level security;
alter table public.reading_history  enable row level security;
alter table public.support_tickets  enable row level security;
alter table public.audit_logs       enable row level security;

do $$
declare r record;
begin
  -- drop our policies so the file can be re-run
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and policyname like 'amagoso_%' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Public catalogue data
create policy amagoso_languages_read   on public.languages   for select to anon, authenticated using (true);
create policy amagoso_genres_read      on public.genres      for select to anon, authenticated using (true);
create policy amagoso_libraries_read   on public.libraries   for select to anon, authenticated using (status = 'active' or (select public.is_staff()));
create policy amagoso_plans_read       on public.plans       for select to anon, authenticated using (is_active or (select public.is_staff()));
create policy amagoso_collections_read on public.collections for select to anon, authenticated using (is_active or (select public.is_staff()));
create policy amagoso_collection_books_read on public.collection_books for select to anon, authenticated using (true);
create policy amagoso_books_read       on public.books       for select to anon, authenticated using (status = 'published' or (select public.is_staff()));

-- Staff manage the catalogue
create policy amagoso_books_staff_write       on public.books       for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy amagoso_libraries_staff_write   on public.libraries   for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy amagoso_languages_staff_write   on public.languages   for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy amagoso_genres_staff_write      on public.genres      for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy amagoso_collections_staff_write on public.collections for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy amagoso_collection_books_staff_write on public.collection_books for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy amagoso_plans_staff_write       on public.plans       for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

-- Profiles: yourself, your library's admin, or staff
create policy amagoso_users_read on public.users for select to authenticated using (
  id = (select auth.uid())
  or (select public.is_staff())
  or ((select public.current_app_role()) = 'library_admin' and library_id = (select public.current_library_id()))
);
create policy amagoso_users_update_self on public.users for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy amagoso_library_members_read on public.library_members for select to authenticated using (
  user_id = (select auth.uid())
  or (select public.is_staff())
  or ((select public.current_app_role()) = 'library_admin' and library_id = (select public.current_library_id()))
);

create policy amagoso_book_licences_read on public.book_licences for select to authenticated using (
  (select public.is_staff()) or library_id = (select public.current_library_id())
);

-- Billing: own records, own library's records, or staff
create policy amagoso_subscriptions_read on public.subscriptions for select to authenticated using (
  user_id = (select auth.uid()) or (select public.is_staff())
  or ((select public.current_app_role()) = 'library_admin' and library_id = (select public.current_library_id()))
);
create policy amagoso_payments_read on public.payments for select to authenticated using (
  user_id = (select auth.uid()) or (select public.is_staff())
  or ((select public.current_app_role()) = 'library_admin' and library_id = (select public.current_library_id()))
);
create policy amagoso_invoices_read on public.invoices for select to authenticated using (
  user_id = (select auth.uid()) or (select public.is_staff())
  or ((select public.current_app_role()) = 'library_admin' and library_id = (select public.current_library_id()))
);

-- Personal reading data
create policy amagoso_progress_own  on public.reading_progress for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy amagoso_bookmarks_own on public.bookmarks        for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy amagoso_history_own   on public.reading_history  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Support
create policy amagoso_tickets_read   on public.support_tickets for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy amagoso_tickets_insert on public.support_tickets for insert to authenticated with check (user_id = (select auth.uid()));

-- Audit log: staff only
create policy amagoso_audit_read on public.audit_logs for select to authenticated using ((select public.is_staff()));

grant select on public.books_public to anon, authenticated;
