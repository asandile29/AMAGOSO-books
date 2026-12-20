-- Amagoso Books — commerce, entitlements and administration support.
-- ADDITIVE ONLY: no drops, no type changes, no changes to existing RLS policies.
-- Safe to re-run. Written against the live schema documented in docs/AUDIT.md.

begin;

-- ------------------------------------------------------------------ books: individual pricing
alter table public.books add column if not exists price numeric(10,2);
alter table public.books add column if not exists currency text not null default 'ZAR';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'books_price_non_negative') then
    alter table public.books add constraint books_price_non_negative check (price is null or price >= 0);
  end if;
end $$;
comment on column public.books.price is 'Individual access price. NULL = not available for individual purchase.';
comment on column public.books.book_file_path is 'Object path inside the private amagoso-books storage bucket ('' = no file uploaded yet).';

-- ------------------------------------------------------------------ payments: purpose + idempotency
alter table public.payments add column if not exists purpose text;
alter table public.payments add column if not exists book_id uuid references public.books(id) on delete set null;
alter table public.payments add column if not exists plan_id uuid references public.plans(id) on delete set null;
alter table public.payments add column if not exists reference text;
alter table public.payments add column if not exists failure_reason text;
alter table public.payments add column if not exists updated_at timestamptz not null default now();
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'payments_purpose_check') then
    alter table public.payments add constraint payments_purpose_check
      check (purpose is null or purpose in ('book_purchase', 'library_subscription', 'individual_subscription'));
  end if;
end $$;
create unique index if not exists payments_reference_key on public.payments (reference) where reference is not null;
create unique index if not exists payments_provider_payment_key on public.payments (provider, provider_payment_id) where provider_payment_id is not null;
create index if not exists payments_user_id_idx on public.payments (user_id);
create index if not exists payments_library_id_idx on public.payments (library_id);
create index if not exists payments_book_id_idx on public.payments (book_id);

-- ------------------------------------------------------------------ book entitlements (individual purchases)
create table if not exists public.book_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  source text not null default 'purchase' check (source in ('purchase', 'grant')),
  status text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint book_entitlements_user_book_key unique (user_id, book_id)
);
create index if not exists book_entitlements_book_id_idx on public.book_entitlements (book_id);
create index if not exists book_entitlements_payment_id_idx on public.book_entitlements (payment_id);

-- ------------------------------------------------------------------ library invitations
create table if not exists public.library_invitations (
  id uuid primary key default gen_random_uuid(),
  library_id uuid not null references public.libraries(id) on delete cascade,
  email text not null,
  invited_by uuid references public.users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists library_invitations_pending_key
  on public.library_invitations (library_id, lower(email)) where status = 'pending';
create index if not exists library_invitations_email_idx on public.library_invitations (lower(email));

-- ------------------------------------------------------------------ notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_id_idx on public.notifications (user_id, created_at desc);

-- ------------------------------------------------------------------ staff permissions
create table if not exists public.staff_permissions (
  user_id uuid not null references public.users(id) on delete cascade,
  permission text not null check (permission in (
    -- company staff (content)
    'books.manage', 'books.publish', 'books.pricing', 'catalogue.manage', 'support.content',
    -- library operations
    'libraries.manage', 'subscriptions.manage', 'billing.manage', 'payments.verify',
    'refunds.request', 'support.manage',
    -- shared
    'users.manage', 'transactions.view', 'reports.view', 'audit.view'
  )),
  granted_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, permission)
);

-- ------------------------------------------------------------------ platform settings (super admin)
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ indexes the access check relies on
create index if not exists library_members_user_id_idx on public.library_members (user_id);
create index if not exists library_members_library_id_idx on public.library_members (library_id);
create index if not exists subscriptions_library_id_idx on public.subscriptions (library_id);
create index if not exists subscriptions_user_id_idx on public.subscriptions (user_id);
create index if not exists reading_progress_user_book_idx on public.reading_progress (user_id, book_id);
create index if not exists bookmarks_user_book_idx on public.bookmarks (user_id, book_id);
create index if not exists reading_history_user_idx on public.reading_history (user_id, started_at desc);

-- ------------------------------------------------------------------ RLS on new tables
-- The .NET API connects with a privileged role and enforces authorisation itself.
-- These policies only govern direct access with a user's Supabase token.
alter table public.book_entitlements   enable row level security;
alter table public.library_invitations enable row level security;
alter table public.notifications       enable row level security;
alter table public.staff_permissions   enable row level security;
alter table public.platform_settings   enable row level security;

drop policy if exists amagoso_entitlements_read_own on public.book_entitlements;
create policy amagoso_entitlements_read_own on public.book_entitlements
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists amagoso_notifications_read_own on public.notifications;
create policy amagoso_notifications_read_own on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists amagoso_notifications_mark_read_own on public.notifications;
create policy amagoso_notifications_mark_read_own on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists amagoso_staff_permissions_read_own on public.staff_permissions;
create policy amagoso_staff_permissions_read_own on public.staff_permissions
  for select to authenticated using (user_id = (select auth.uid()));
-- library_invitations and platform_settings: no direct client access (API only).

-- ------------------------------------------------------------------ storage buckets
-- Book files reuse the EXISTING private bucket "amagoso-books" (already holds content and has
-- staff policies); no duplicate bucket is created. Covers get a public bucket because they are
-- marketing images shown to anonymous visitors.
update storage.buckets set public = false where id = 'amagoso-books';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('book-covers', 'book-covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

commit;
