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


-- AMAGOSO Digital Library — demo data. GENERATED by frontend/scripts/generate-seed-sql.mjs; do not edit by hand.
-- Idempotent: safe to run more than once.

-- Languages
insert into public.languages (name, code) values
  ('isiZulu', 'zu'),
  ('isiXhosa', 'xh'),
  ('Afrikaans', 'af'),
  ('English', 'en'),
  ('Sepedi', 'nso'),
  ('Sesotho', 'st'),
  ('Setswana', 'tn'),
  ('siSwati', 'ss'),
  ('Tshivenda', 've'),
  ('Xitsonga', 'ts'),
  ('isiNdebele', 'nr')
on conflict (name) do update set code = excluded.code;

-- Genres
insert into public.genres (name) values
  ('Folk Tales'),
  ('Poetry'),
  ('Fiction'),
  ('History'),
  ('Philosophy'),
  ('Biography'),
  ('Heritage'),
  ('Children'),
  ('Business'),
  ('Academic')
on conflict (name) do nothing;

-- Partner libraries
insert into public.libraries (slug, name, location, province, type, member_count, partner_since, contact, description, status) values
  ('l001', 'Durban Central Library', 'Durban', 'KwaZulu-Natal', 'Public', 45000, '2024', 'library@durban.gov.za', 'The largest public library in eThekwini Municipality, serving over 45,000 registered members.', 'active'),
  ('l002', 'University of KwaZulu-Natal Library', 'Durban/Pietermaritzburg', 'KwaZulu-Natal', 'University', 32000, '2024', 'library@ukzn.ac.za', 'Academic library network serving UKZN''s five campuses and research community.', 'active'),
  ('l003', 'Johannesburg Public Library', 'Johannesburg', 'Gauteng', 'Public', 78000, '2024', 'library@joburg.org.za', 'Historic library at the heart of South Africa''s largest city, founded in 1889.', 'active'),
  ('l004', 'Cape Town City Library', 'Cape Town', 'Western Cape', 'Public', 56000, '2025', 'library@capetown.gov.za', 'Cape Town''s premier public library with extensive multilingual collections.', 'active'),
  ('l005', 'Vryheid Public Library', 'Vryheid', 'KwaZulu-Natal', 'Municipal', 8500, '2024', 'library@vryheid.gov.za', 'Community library serving the Vryheid district with strong indigenous language collections.', 'active'),
  ('l006', 'University of Fort Hare Library', 'Alice', 'Eastern Cape', 'University', 12000, '2025', 'library@ufh.ac.za', 'Historic library of South Africa''s first institution of higher learning for Black Africans.', 'active'),
  ('l007', 'Polokwane City Library', 'Polokwane', 'Limpopo', 'Municipal', 15000, '2025', 'library@polokwane.gov.za', 'Hub for Sepedi, Tshivenda, and Xitsonga literature in the Limpopo capital.', 'active'),
  ('l008', 'Sol Plaatje Municipal Library', 'Kimberley', 'Northern Cape', 'Municipal', 11000, '2025', 'library@solplaatje.org.za', 'Named in honour of the great South African writer and journalist Sol Plaatje.', 'active')
on conflict (slug) do update set name = excluded.name, location = excluded.location, province = excluded.province,
  type = excluded.type, member_count = excluded.member_count, partner_since = excluded.partner_since,
  contact = excluded.contact, description = excluded.description;

-- Books (covers: frontend/public/book-covers/<slug>.svg, readable PDFs: frontend/public/book-pdfs/<slug>.pdf)
insert into public.books (slug, title, author_name, description, cover_url, cover_color, book_file_path, isbn, publisher,
  publication_year, pages, rating, rating_count, tags, language_id, genre_id, status, is_featured, is_new, is_popular, published_at)
select v.slug, v.title, v.author_name, v.description, v.cover_url, v.cover_color, v.book_file_path, v.isbn, v.publisher,
  v.publication_year, v.pages, v.rating, v.rating_count, v.tags, l.id, g.id, 'published', v.is_featured, v.is_new, v.is_popular,
  make_timestamptz(v.publication_year, 1, 1, 0, 0, 0, 'UTC') + (v.ord || ' hours')::interval
from (values
  (0, 'b001', 'Izinganekwane: Tales from the Zulu Heartland', 'Nomvula Dlamini', 'A richly illustrated collection of traditional Zulu folktales passed down through generations of storytellers from the hills of KwaZulu-Natal. These stories carry the wisdom of ancestors, exploring themes of courage, community, and the sacred relationship between humans and nature.', '/book-covers/b001.svg', '#8B4513', '/book-pdfs/b001.pdf', '978-0-620-99001-1', 'Ubuntu Press', 2022, 312, 4.8, 234, array['folklore','tradition','KwaZulu-Natal','oral heritage']::text[], 'isiZulu', 'Folk Tales', true, false, true),
  (1, 'b002', 'Umthombo Wezibongo: Praise Poetry of the Xhosa Nation', 'Sipho Mthembu', 'An authoritative anthology of izibongo — the ancient praise poetry tradition of the Xhosa people. Featuring both classical compositions and contemporary voices, this collection bridges centuries of oral tradition and modern expression.', '/book-covers/b002.svg', '#2C5F2E', '/book-pdfs/b002.pdf', '978-0-620-99002-8', 'Nal''ibali Press', 2021, 248, 4.9, 187, array['poetry','izibongo','oral tradition','Xhosa']::text[], 'isiXhosa', 'Poetry', true, false, false),
  (2, 'b003', 'Die Stilte van die Karoo', 'Elna van der Berg', 'A lyrical novel set in the vast semi-desert of the Karoo, following three generations of a Coloured family as they navigate identity, memory, and belonging in post-apartheid South Africa. Widely praised for its spare, evocative prose.', '/book-covers/b003.svg', '#C4622D', '/book-pdfs/b003.pdf', '978-0-620-99003-5', 'Tafelberg Publishers', 2023, 389, 4.7, 312, array['Karoo','identity','family saga','post-apartheid']::text[], 'Afrikaans', 'Fiction', true, true, true),
  (3, 'b004', 'Moriti wa Motse: Shadow of the Village', 'Dineo Khumalo', 'A groundbreaking historical account of the Sotho kingdoms from pre-colonial times through the reign of Moshoeshoe I. Drawing on oral histories, missionary records, and community archives, this work reclaims a narrative too long filtered through colonial perspectives.', '/book-covers/b004.svg', '#4A235A', '/book-pdfs/b004.pdf', '978-0-620-99004-2', 'Lesedi Academic Press', 2020, 456, 4.6, 145, array['history','Sotho','Moshoeshoe','precolonial']::text[], 'Sesotho', 'History', false, false, false),
  (4, 'b005', 'Bagale ba Lefase: Warriors of the Earth', 'Kelebogile Setlhare', 'Heroic tales from Tswana oral tradition featuring the legendary warriors, tricksters, and spirit guides who shaped the moral universe of Batswana society. Each story is accompanied by cultural commentary and historical context.', '/book-covers/b005.svg', '#1B4F72', '/book-pdfs/b005.pdf', '978-0-620-99005-9', 'Botho Press', 2022, 278, 4.5, 98, array['folklore','Tswana','heroes','moral tales']::text[], 'Setswana', 'Folk Tales', false, false, false),
  (5, 'b006', 'Vhu Ḽa Vhathu: The Humanity of People', 'Murendeni Tshivhase', 'A philosophical exploration of Ubuntu through the lens of Venda thought, examining how communal values, spiritual practice, and ancestral connection form the foundation of a meaningful African life. A landmark work in indigenous philosophy.', '/book-covers/b006.svg', '#117A65', '/book-pdfs/b006.pdf', '978-0-620-99006-6', 'Dzivha Academic Press', 2021, 334, 4.9, 89, array['Ubuntu','Venda','philosophy','African thought']::text[], 'Tshivenda', 'Philosophy', true, false, false),
  (6, 'b007', 'Ku Famba hi Ntlawa: Walking Together', 'Hlanani Baloyi', 'The extraordinary memoir of a Tsonga community leader who built a network of village schools across Limpopo, transforming educational access for thousands of children while preserving indigenous languages and cultural practices.', '/book-covers/b007.svg', '#6E2C00', '/book-pdfs/b007.pdf', '978-0-620-99007-3', 'Mhlambo Publishing', 2023, 298, 4.7, 156, array['education','community','Limpopo','memoir']::text[], 'Xitsonga', 'Biography', false, true, false),
  (7, 'b008', 'Timhaka ta Vito: Stories of the Name', 'Ntsakisi Chauke', 'A collection of Tsonga naming stories and praise poetry, exploring how names carry destiny, history, and spiritual power in traditional Tsonga culture. Features extensive glossary and pronunciation guide.', '/book-covers/b008.svg', '#784212', '/book-pdfs/b008.pdf', '978-0-620-99008-0', 'Mhlambo Publishing', 2020, 201, 4.4, 67, array['names','praise','Tsonga','identity']::text[], 'Xitsonga', 'Folk Tales', false, false, false),
  (8, 'b009', 'Impepho: Sacred Smoke', 'Zanele Mokoena', 'An intimate exploration of izinyanga and izangoma healing traditions in contemporary South Africa. Through interviews, rituals, and case studies, this work bridges traditional healing knowledge with modern healthcare contexts.', '/book-covers/b009.svg', '#6C3483', '/book-pdfs/b009.pdf', '978-0-620-99009-7', 'Ubuntu Press', 2022, 367, 4.8, 203, array['healing','traditional medicine','sangoma','spirituality']::text[], 'isiZulu', 'Heritage', true, false, true),
  (9, 'b010', 'Maatla a Basadi: Power of Women', 'Boipelo Ramotswe', 'Profiles of twenty remarkable Tswana women across five centuries — queens, warriors, educators, and freedom fighters — whose stories have been largely absent from official histories. A vital contribution to African feminist historiography.', '/book-covers/b010.svg', '#922B21', '/book-pdfs/b010.pdf', '978-0-620-99010-3', 'Botho Press', 2021, 412, 4.9, 278, array['women','biography','feminism','African history']::text[], 'Setswana', 'Biography', true, false, true),
  (10, 'b011', 'The Ndebele Murals: Art as Language', 'Thandi Mahlangu', 'A stunning scholarly and visual exploration of Ndebele mural art — its geometry, symbolism, social function, and enduring relevance. With over 200 photographs and interviews with master painters, this is the definitive study of this extraordinary tradition.', '/book-covers/b011.svg', '#F39C12', '/book-pdfs/b011.pdf', '978-0-620-99011-0', 'Iziko Cultural Press', 2023, 289, 4.8, 167, array['art','murals','Ndebele','cultural heritage']::text[], 'isiNdebele', 'Heritage', false, true, false),
  (11, 'b012', 'Sibeko sa Sesotho: The Taste of Sesotho', 'Palesa Moshoeshoe', 'A beautifully illustrated children''s book series celebrating everyday life, food, and celebration in a Sotho village. Perfect for mother-tongue literacy at primary school level, with dual Sesotho-English text.', '/book-covers/b012.svg', '#28B463', '/book-pdfs/b012.pdf', '978-0-620-99012-7', 'Lesedi Academic Press', 2022, 96, 4.7, 445, array['children','bilingual','literacy','village life']::text[], 'Sesotho', 'Children', false, false, true),
  (12, 'b013', 'Umuntu Ngumuntu: I Am Because We Are', 'Dr. Thabo Nkosi', 'A rigorous philosophical treatise on Ubuntu as a foundation for African political thought, ethics, and governance. Dr. Nkosi argues for a return to relational ontology as an antidote to Western individualism and as a genuine African contribution to global philosophy.', '/book-covers/b013.svg', '#1A5276', '/book-pdfs/b013.pdf', '978-0-620-99013-4', 'Wits University Press', 2020, 523, 4.8, 389, array['Ubuntu','philosophy','politics','governance']::text[], 'English', 'Philosophy', true, false, true),
  (13, 'b014', 'Likhuba la Siswati: Sweet Stories in Swati', 'Ntombi Nkambule', 'Classic Swati folktales retold for a new generation — stories of clever hares, proud lions, and wise grandmothers that encode the values and humor of Swati culture. Collected from Mpumalanga and Eswatini storytellers.', '/book-covers/b014.svg', '#7D6608', '/book-pdfs/b014.pdf', '978-0-620-99014-1', 'Siswati Heritage Books', 2021, 224, 4.5, 123, array['Swati','folktales','animals','oral tradition']::text[], 'siSwati', 'Folk Tales', false, false, false),
  (14, 'b015', 'Mmako wa Pele: First Business', 'Kabelo Sithole', 'A practical guide to entrepreneurship grounded in African communal values, drawing on case studies from small businesses in Limpopo and Mpumalanga. Includes both Sepedi and English text throughout, making it accessible to first-generation entrepreneurs.', '/book-covers/b015.svg', '#145A32', '/book-pdfs/b015.pdf', '978-0-620-99015-8', 'Kganya Business Press', 2023, 287, 4.6, 198, array['entrepreneurship','Limpopo','bilingual','business']::text[], 'Sepedi', 'Business', false, true, false),
  (15, 'b016', 'Inganekwane yeMpumalanga: Eastern Stories', 'Sifiso Zwane', 'Stories from the Mpumalanga region where Zulu, Swati, and Tsonga traditions converge. This collection reflects the beautiful cultural crossroads of this region, featuring multilingual riddles and interwoven narrative traditions.', '/book-covers/b016.svg', '#784212', '/book-pdfs/b016.pdf', '978-0-620-99016-5', 'Ubuntu Press', 2022, 267, 4.4, 87, array['Mpumalanga','multicultural','riddles','stories']::text[], 'isiZulu', 'Folk Tales', false, false, false),
  (16, 'b017', 'Bua Setswana: Speak Tswana', 'Ontlametse Segoe', 'The most comprehensive modern reference grammar of Setswana, designed for both native speakers seeking formal linguistic knowledge and second-language learners. Includes extensive examples, exercises, and cultural context.', '/book-covers/b017.svg', '#1F618D', '/book-pdfs/b017.pdf', '978-0-620-99017-2', 'Botho Press', 2020, 634, 4.7, 134, array['language','grammar','Setswana','linguistics']::text[], 'Setswana', 'Academic', false, false, false),
  (17, 'b018', 'Kuyabuswa: Stories of Governance', 'Lungisa Dube', 'An examination of traditional governance systems among Xhosa-speaking peoples, from the amaXhosa kingdoms through colonial disruption to present-day attempts at reviving customary law and traditional leadership structures.', '/book-covers/b018.svg', '#1A5276', '/book-pdfs/b018.pdf', '978-0-620-99018-9', 'Nal''ibali Press', 2021, 398, 4.6, 112, array['governance','amaXhosa','history','customary law']::text[], 'isiXhosa', 'History', false, false, false),
  (18, 'b019', 'Isizwe Sikhona: The Nation Endures', 'Prof. Nokwanda Cele', 'A sweeping narrative history of the Zulu nation from Shaka''s unification through the Anglo-Zulu War, colonial period, and into democracy. Written for a general audience without sacrificing scholarly rigor.', '/book-covers/b019.svg', '#6E2C00', '/book-pdfs/b019.pdf', '978-0-620-99019-6', 'Ubuntu Press', 2023, 589, 4.9, 567, array['Zulu','history','Shaka','Anglo-Zulu War']::text[], 'isiZulu', 'History', true, true, true),
  (19, 'b020', 'Thito ya Afrika: The African Hearth', 'Malesela Ramphele', 'A celebration of Northern Sotho food culture, healing plants, and domestic rituals. Beautifully written and documented across six months of fieldwork in Limpopo villages, this book captures a way of life that is rapidly transforming.', '/book-covers/b020.svg', '#7D3C98', '/book-pdfs/b020.pdf', '978-0-620-99020-2', 'Kganya Business Press', 2022, 245, 4.7, 143, array['food','culture','Limpopo','heritage']::text[], 'Sepedi', 'Heritage', false, false, false)
) as v(ord, slug, title, author_name, description, cover_url, cover_color, book_file_path, isbn, publisher,
        publication_year, pages, rating, rating_count, tags, language, genre, is_featured, is_new, is_popular)
join public.languages l on l.name = v.language
join public.genres g on g.name = v.genre
on conflict (slug) do update set
  title = excluded.title, author_name = excluded.author_name, description = excluded.description,
  cover_url = excluded.cover_url, cover_color = excluded.cover_color, book_file_path = excluded.book_file_path,
  isbn = excluded.isbn, publisher = excluded.publisher, publication_year = excluded.publication_year,
  pages = excluded.pages, rating = excluded.rating, rating_count = excluded.rating_count, tags = excluded.tags,
  language_id = excluded.language_id, genre_id = excluded.genre_id, status = excluded.status,
  is_featured = excluded.is_featured, is_new = excluded.is_new, is_popular = excluded.is_popular,
  published_at = excluded.published_at;

-- Collections for the homepage
insert into public.collections (name, description, sort_order) values
  ('Featured Reads', 'Hand-picked titles from the AMAGOSO editorial team', 1),
  ('Oral Heritage', 'Folk tales and praise poetry from across South Africa', 2)
on conflict (name) do nothing;
insert into public.collection_books (collection_id, book_id, sort_order)
select c.id, b.id, row_number() over (order by b.slug)
from public.collections c join public.books b on b.is_featured
where c.name = 'Featured Reads'
on conflict do nothing;
insert into public.collection_books (collection_id, book_id, sort_order)
select c.id, b.id, row_number() over (order by b.slug)
from public.collections c join public.books b on b.genre_id in (select id from public.genres where name in ('Folk Tales','Poetry'))
where c.name = 'Oral Heritage'
on conflict do nothing;

-- Subscription plans (ZAR)
insert into public.plans (name, plan_type, billing_interval, price) values
  ('Reader', 'individual', 'monthly', 49.00),
  ('Reader', 'individual', 'annual', 490.00),
  ('Library', 'library', 'monthly', 1499.00),
  ('Library', 'library', 'annual', 14990.00)
on conflict (name, billing_interval) do update set price = excluded.price, plan_type = excluded.plan_type;

-- Demo accounts in Supabase Auth (password for all: demo1234).
-- Skips any email that already exists, then sets each profile's role and library.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', md5('amagoso-demo-u001')::uuid, 'authenticated', 'authenticated', 'andisomagoso@gmail.com',
  extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{"first_name":"Andiso","last_name":"Magoso","institution":"AMAGOSO HOLDINGS"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where lower(email) = lower('andisomagoso@gmail.com'));
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', md5('amagoso-demo-u005')::uuid, 'authenticated', 'authenticated', 'thandiwe.zulu@amagoso.com',
  extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{"first_name":"Thandiwe","last_name":"Zulu","institution":"AMAGOSO HOLDINGS"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where lower(email) = lower('thandiwe.zulu@amagoso.com'));
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', md5('amagoso-demo-u002')::uuid, 'authenticated', 'authenticated', 'nomsa.khoza@durban.gov.za',
  extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{"first_name":"Nomsa","last_name":"Khoza","institution":"Durban Central Library"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where lower(email) = lower('nomsa.khoza@durban.gov.za'));
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', md5('amagoso-demo-u003')::uuid, 'authenticated', 'authenticated', 'sipho.ndlovu@student.ukzn.ac.za',
  extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{"first_name":"Siphamandla","last_name":"Ndlovu","institution":"UKZN"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where lower(email) = lower('sipho.ndlovu@student.ukzn.ac.za'));
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', md5('amagoso-demo-u004')::uuid, 'authenticated', 'authenticated', 'lerato@ufh.ac.za',
  extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{"first_name":"Lerato","last_name":"Molefe","institution":"University of Fort Hare"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where lower(email) = lower('lerato@ufh.ac.za'));
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', md5('amagoso-demo-u006')::uuid, 'authenticated', 'authenticated', 'zanele.mokoena@durban.gov.za',
  extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{"first_name":"Zanele","last_name":"Mokoena","institution":"Durban Central Library"}'::jsonb, now(), now(), '', '', '', ''
where not exists (select 1 from auth.users where lower(email) = lower('zanele.mokoena@durban.gov.za'));
insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id::text, u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
from auth.users u
where u.email in ('andisomagoso@gmail.com', 'thandiwe.zulu@amagoso.com', 'nomsa.khoza@durban.gov.za', 'sipho.ndlovu@student.ukzn.ac.za', 'lerato@ufh.ac.za', 'zanele.mokoena@durban.gov.za')
  and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

-- Profiles (the on_auth_user_created trigger made them as readers; promote the demo roles here)
insert into public.users (id, email, first_name, last_name, institution, role, library_id)
select au.id, au.email, 'Andiso', 'Magoso', 'AMAGOSO HOLDINGS', 'super_admin',
  null
from auth.users au where lower(au.email) = lower('andisomagoso@gmail.com')
on conflict (id) do update set role = excluded.role, library_id = excluded.library_id,
  first_name = excluded.first_name, last_name = excluded.last_name, institution = excluded.institution;
insert into public.users (id, email, first_name, last_name, institution, role, library_id)
select au.id, au.email, 'Thandiwe', 'Zulu', 'AMAGOSO HOLDINGS', 'amagoso_staff',
  null
from auth.users au where lower(au.email) = lower('thandiwe.zulu@amagoso.com')
on conflict (id) do update set role = excluded.role, library_id = excluded.library_id,
  first_name = excluded.first_name, last_name = excluded.last_name, institution = excluded.institution;
insert into public.users (id, email, first_name, last_name, institution, role, library_id)
select au.id, au.email, 'Nomsa', 'Khoza', 'Durban Central Library', 'library_admin',
  (select id from public.libraries where slug = 'l001')
from auth.users au where lower(au.email) = lower('nomsa.khoza@durban.gov.za')
on conflict (id) do update set role = excluded.role, library_id = excluded.library_id,
  first_name = excluded.first_name, last_name = excluded.last_name, institution = excluded.institution;
insert into public.users (id, email, first_name, last_name, institution, role, library_id)
select au.id, au.email, 'Siphamandla', 'Ndlovu', 'UKZN', 'individual_user',
  null
from auth.users au where lower(au.email) = lower('sipho.ndlovu@student.ukzn.ac.za')
on conflict (id) do update set role = excluded.role, library_id = excluded.library_id,
  first_name = excluded.first_name, last_name = excluded.last_name, institution = excluded.institution;
insert into public.users (id, email, first_name, last_name, institution, role, library_id)
select au.id, au.email, 'Lerato', 'Molefe', 'University of Fort Hare', 'library_admin',
  (select id from public.libraries where slug = 'l006')
from auth.users au where lower(au.email) = lower('lerato@ufh.ac.za')
on conflict (id) do update set role = excluded.role, library_id = excluded.library_id,
  first_name = excluded.first_name, last_name = excluded.last_name, institution = excluded.institution;
insert into public.users (id, email, first_name, last_name, institution, role, library_id)
select au.id, au.email, 'Zanele', 'Mokoena', 'Durban Central Library', 'library_user',
  (select id from public.libraries where slug = 'l001')
from auth.users au where lower(au.email) = lower('zanele.mokoena@durban.gov.za')
on conflict (id) do update set role = excluded.role, library_id = excluded.library_id,
  first_name = excluded.first_name, last_name = excluded.last_name, institution = excluded.institution;
insert into public.library_members (library_id, user_id, role)
select u.library_id, u.id, case when u.role = 'library_admin' then 'library_admin'::public.member_role else 'library_user'::public.member_role end
from public.users u
where u.library_id is not null and u.role in ('library_admin','library_user')
on conflict (library_id, user_id) do update set role = excluded.role;

-- Reading activity for the demo readers
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 72, round(b.pages * 72 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b001'
where lower(pu.email) = lower('andisomagoso@gmail.com')
on conflict (user_id, book_id) do nothing;
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 35, round(b.pages * 35 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b002'
where lower(pu.email) = lower('andisomagoso@gmail.com')
on conflict (user_id, book_id) do nothing;
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 100, round(b.pages * 100 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b013'
where lower(pu.email) = lower('andisomagoso@gmail.com')
on conflict (user_id, book_id) do nothing;
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b001'
where lower(pu.email) = lower('andisomagoso@gmail.com')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b013'
where lower(pu.email) = lower('andisomagoso@gmail.com')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b019'
where lower(pu.email) = lower('andisomagoso@gmail.com')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 72, round(b.pages * 72 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b001'
where lower(pu.email) = lower('nomsa.khoza@durban.gov.za')
on conflict (user_id, book_id) do nothing;
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 35, round(b.pages * 35 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b009'
where lower(pu.email) = lower('nomsa.khoza@durban.gov.za')
on conflict (user_id, book_id) do nothing;
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 100, round(b.pages * 100 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b019'
where lower(pu.email) = lower('nomsa.khoza@durban.gov.za')
on conflict (user_id, book_id) do nothing;
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b001'
where lower(pu.email) = lower('nomsa.khoza@durban.gov.za')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b009'
where lower(pu.email) = lower('nomsa.khoza@durban.gov.za')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 72, round(b.pages * 72 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b013'
where lower(pu.email) = lower('sipho.ndlovu@student.ukzn.ac.za')
on conflict (user_id, book_id) do nothing;
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 35, round(b.pages * 35 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b006'
where lower(pu.email) = lower('sipho.ndlovu@student.ukzn.ac.za')
on conflict (user_id, book_id) do nothing;
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 100, round(b.pages * 100 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b002'
where lower(pu.email) = lower('sipho.ndlovu@student.ukzn.ac.za')
on conflict (user_id, book_id) do nothing;
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b013'
where lower(pu.email) = lower('sipho.ndlovu@student.ukzn.ac.za')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b006'
where lower(pu.email) = lower('sipho.ndlovu@student.ukzn.ac.za')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 72, round(b.pages * 72 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b018'
where lower(pu.email) = lower('lerato@ufh.ac.za')
on conflict (user_id, book_id) do nothing;
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 35, round(b.pages * 35 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b002'
where lower(pu.email) = lower('lerato@ufh.ac.za')
on conflict (user_id, book_id) do nothing;
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 100, round(b.pages * 100 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b015'
where lower(pu.email) = lower('lerato@ufh.ac.za')
on conflict (user_id, book_id) do nothing;
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b018'
where lower(pu.email) = lower('lerato@ufh.ac.za')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b002'
where lower(pu.email) = lower('lerato@ufh.ac.za')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);
insert into public.reading_progress (user_id, book_id, progress_percentage, current_page, total_pages)
select pu.id, b.id, 72, round(b.pages * 72 / 100.0), b.pages
from public.users pu join public.books b on b.slug = 'b009'
where lower(pu.email) = lower('zanele.mokoena@durban.gov.za')
on conflict (user_id, book_id) do nothing;
insert into public.bookmarks (user_id, book_id, label, page_number)
select pu.id, b.id, 'Saved', 1
from public.users pu join public.books b on b.slug = 'b009'
where lower(pu.email) = lower('zanele.mokoena@durban.gov.za')
  and not exists (select 1 from public.bookmarks x where x.user_id = pu.id and x.book_id = b.id);

-- Licences: every partner library can lend every published book for a year
insert into public.book_licences (book_id, library_id, starts_at, ends_at, status)
select b.id, l.id, now(), now() + interval '1 year', 'active'
from public.books b cross join public.libraries l
where not exists (select 1 from public.book_licences x where x.book_id = b.id and x.library_id = l.id);
