-- Amagoso Books — security hardening, library operations, billing, refunds and support.
--
-- ADDITIVE / NON-DESTRUCTIVE:
--   * no table, column, row or policy is dropped;
--   * existing functions are only replaced where noted (originals preserved in
--     supabase/rollback/20261221000200_rollback.sql);
--   * new columns are nullable or have defaults; safe to re-run.
-- Requires 20261220000100_commerce_access.sql and 20261221000100_operations_role.sql first.

begin;

-- =====================================================================================
-- 1. SECURITY FIXES (found in the audit, exploitable with the public publishable key)
-- =====================================================================================

-- 1a. Sign-up trusted raw_user_meta_data->>'role': anyone could self-register as super_admin.
--     Public registration now ALWAYS creates an individual_user. Privileged roles are
--     assigned only by the API's administrative workflows.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, first_name, last_name, email, role, status)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'first_name', ''), 80),
    left(coalesce(new.raw_user_meta_data ->> 'last_name', ''), 80),
    new.email,
    'individual_user',
    'active'
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

-- 1b. "Users can update own profile" had no column restriction: a user could PATCH their own
--     role/status through PostgREST. Guard privileged columns for client (JWT) sessions.
--     The API connects as a server role and is unaffected (it enforces its own rules).
create or replace function public.guard_user_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id or new.email is distinct from old.email or new.created_at is distinct from old.created_at then
      raise exception 'These account fields cannot be changed directly.' using errcode = '42501';
    end if;
    if new.role is distinct from old.role and not public.is_super_admin() then
      raise exception 'Only a super administrator can change roles.' using errcode = '42501';
    end if;
    if new.status is distinct from old.status and not public.is_amagoso_staff() then
      raise exception 'You cannot change account status.' using errcode = '42501';
    end if;
    if old.role = 'super_admin' and old.id <> (select auth.uid()) and not public.is_super_admin() then
      raise exception 'Super administrator accounts can only be changed by a super administrator.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_users_guard_privileged on public.users;
create trigger trg_users_guard_privileged
  before update on public.users
  for each row execute function public.guard_user_privileged_columns();

-- 1c. Library admins could insert/update memberships with role = library_admin (self-propagating
--     privilege) and change their library's status. Only Amagoso staff may do that from a client.
create or replace function public.guard_library_member_privileges()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_amagoso_staff() then
    if tg_op = 'INSERT' and new.role = 'library_admin' then
      raise exception 'Only Amagoso can appoint library administrators.' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and (new.role is distinct from old.role or new.user_id is distinct from old.user_id
                             or new.library_id is distinct from old.library_id) then
      raise exception 'Membership role, user and library cannot be changed.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_library_members_guard on public.library_members;
create trigger trg_library_members_guard
  before insert or update on public.library_members
  for each row execute function public.guard_library_member_privileges();

create or replace function public.guard_library_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_amagoso_staff()
     and new.status is distinct from old.status then
    raise exception 'Library status is managed by Amagoso.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_libraries_guard_status on public.libraries;
create trigger trg_libraries_guard_status
  before update on public.libraries
  for each row execute function public.guard_library_status();

-- =====================================================================================
-- 2. BOOKS: catalogue metadata and formats
-- =====================================================================================
alter table public.books add column if not exists page_count integer;
alter table public.books add column if not exists library_eligible boolean not null default true;
alter table public.books add column if not exists file_format text;
alter table public.books add column if not exists file_size_bytes bigint;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'books_page_count_positive') then
    alter table public.books add constraint books_page_count_positive check (page_count is null or page_count > 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'books_file_format_check') then
    alter table public.books add constraint books_file_format_check check (file_format is null or file_format in ('pdf', 'epub'));
  end if;
end $$;
comment on column public.books.library_eligible is 'Included in library subscriptions (members of an active library can read it).';

-- =====================================================================================
-- 3. LIBRARY ONBOARDING: applications + invitation roles
-- =====================================================================================
create table if not exists public.library_applications (
  id uuid primary key default gen_random_uuid(),
  organisation_name text not null,
  organisation_type text,
  contact_person text not null,
  email text not null,
  phone text,
  address text,
  city text,
  province text,
  country text not null default 'South Africa',
  estimated_members integer check (estimated_members is null or estimated_members >= 0),
  plan_id uuid references public.plans(id) on delete set null,
  message text,
  status text not null default 'submitted'
    check (status in ('submitted', 'under_review', 'approved', 'rejected', 'withdrawn')),
  submitted_by uuid references public.users(id) on delete set null,
  reviewed_by uuid references public.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  library_id uuid references public.libraries(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists library_applications_status_idx on public.library_applications (status, created_at desc);
create index if not exists library_applications_email_idx on public.library_applications (lower(email));

alter table public.library_invitations add column if not exists role text not null default 'library_user';
alter table public.library_invitations add column if not exists send_count integer not null default 1;
alter table public.library_invitations add column if not exists last_sent_at timestamptz not null default now();
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'library_invitations_role_check') then
    alter table public.library_invitations add constraint library_invitations_role_check check (role in ('library_user', 'library_admin'));
  end if;
end $$;

-- =====================================================================================
-- 4. BILLING: invoices, manual payments with verification, refunds
-- =====================================================================================
alter table public.invoices add column if not exists payment_id uuid references public.payments(id) on delete set null;
alter table public.invoices add column if not exists plan_id uuid references public.plans(id) on delete set null;
alter table public.invoices add column if not exists description text;
alter table public.invoices add column if not exists period_start timestamptz;
alter table public.invoices add column if not exists period_end timestamptz;
alter table public.invoices add column if not exists issued_by uuid references public.users(id) on delete set null;
alter table public.invoices add column if not exists notes text;
alter table public.invoices add column if not exists updated_at timestamptz not null default now();
create index if not exists invoices_payment_id_idx on public.invoices (payment_id);

-- Manual (EFT) payments: recorded by one person, verified by a different authorised person.
alter table public.payments add column if not exists invoice_id uuid references public.invoices(id) on delete set null;
alter table public.payments add column if not exists manual_reference text;
alter table public.payments add column if not exists notes text;
alter table public.payments add column if not exists recorded_by uuid references public.users(id) on delete set null;
alter table public.payments add column if not exists verified_by uuid references public.users(id) on delete set null;
alter table public.payments add column if not exists verified_at timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'payments_four_eyes_check') then
    alter table public.payments add constraint payments_four_eyes_check
      check (verified_by is null or recorded_by is null or verified_by <> recorded_by);
  end if;
end $$;
create index if not exists payments_invoice_id_idx on public.payments (invoice_id);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete restrict,
  amount numeric(10,2) not null check (amount > 0),
  currency text not null default 'ZAR',
  reason text not null,
  status text not null default 'requested' check (status in ('requested', 'approved', 'rejected', 'processed')),
  requested_by uuid references public.users(id) on delete set null,
  decided_by uuid references public.users(id) on delete set null,
  decided_at timestamptz,
  decision_notes text,
  provider_reference text,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint refunds_four_eyes_check check (decided_by is null or requested_by is null or decided_by <> requested_by)
);
create index if not exists refunds_payment_id_idx on public.refunds (payment_id);
create index if not exists refunds_status_idx on public.refunds (status, created_at desc);

alter table public.subscriptions add column if not exists notes text;
alter table public.subscriptions add column if not exists created_by uuid references public.users(id) on delete set null;

-- =====================================================================================
-- 5. SUPPORT: public enquiries, ticket teams, conversation history
-- =====================================================================================
alter table public.support_tickets add column if not exists contact_name text;
alter table public.support_tickets add column if not exists contact_email text;
alter table public.support_tickets add column if not exists source text not null default 'portal';
alter table public.support_tickets add column if not exists team text not null default 'general';
alter table public.support_tickets add column if not exists escalated boolean not null default false;
alter table public.support_tickets add column if not exists resolution_notes text;
alter table public.support_tickets add column if not exists closed_at timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'support_tickets_source_check') then
    alter table public.support_tickets add constraint support_tickets_source_check check (source in ('portal', 'contact_form'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'support_tickets_team_check') then
    alter table public.support_tickets add constraint support_tickets_team_check
      check (team in ('general', 'library_operations', 'content', 'technical', 'billing'));
  end if;
end $$;
create index if not exists support_tickets_team_status_idx on public.support_tickets (team, status);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid references public.users(id) on delete set null,
  body text not null check (length(body) between 1 and 5000),
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

-- =====================================================================================
-- 6. updated_at triggers for new/extended tables (reuses existing public.update_updated_at)
-- =====================================================================================
drop trigger if exists trg_library_applications_updated_at on public.library_applications;
create trigger trg_library_applications_updated_at before update on public.library_applications
  for each row execute function public.update_updated_at();
drop trigger if exists trg_refunds_updated_at on public.refunds;
create trigger trg_refunds_updated_at before update on public.refunds
  for each row execute function public.update_updated_at();
drop trigger if exists trg_invoices_updated_at on public.invoices;
create trigger trg_invoices_updated_at before update on public.invoices
  for each row execute function public.update_updated_at();

-- =====================================================================================
-- 7. RLS for new tables. The API (server role) enforces authorisation itself; these
--    policies govern direct access with a user's Supabase token: own rows only.
-- =====================================================================================
alter table public.library_applications enable row level security;
alter table public.refunds enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists amagoso_applications_read_own on public.library_applications;
create policy amagoso_applications_read_own on public.library_applications
  for select to authenticated using (submitted_by = (select auth.uid()));

drop policy if exists amagoso_support_messages_read on public.support_messages;
create policy amagoso_support_messages_read on public.support_messages
  for select to authenticated using (
    exists (select 1 from public.support_tickets t
            where t.id = ticket_id and t.user_id = (select auth.uid()))
    and not is_internal
  );
-- refunds: no client policy (API only).

-- =====================================================================================
-- 8. STORAGE: let the API act with the CALLER's token (no service-role key needed).
--    Readers may sign a URL for a book file only when they are entitled to that book;
--    this mirrors BookAccessService (purchase entitlement, or active library membership
--    with an active subscription for a library-eligible title, or staff preview).
-- =====================================================================================
create or replace function public.can_access_book_file(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    join public.books b on b.book_file_path = object_name and b.book_file_path <> ''
    where u.id = (select auth.uid())
      and u.status = 'active'
      and (
        u.role in ('super_admin', 'amagoso_staff')
        or (
          b.status = 'published'
          and (
            exists (
              select 1 from public.book_entitlements e
              where e.user_id = u.id and e.book_id = b.id and e.status = 'active'
                and e.revoked_at is null and (e.expires_at is null or e.expires_at > now())
            )
            or (
              b.library_eligible
              and exists (
                select 1
                from public.library_members m
                join public.libraries l on l.id = m.library_id
                join public.subscriptions s on s.library_id = m.library_id
                where m.user_id = u.id and m.status = 'active' and l.status = 'active'
                  and s.status in ('active', 'trial')
                  and s.start_date <= now()
                  and (s.end_date is null or s.end_date >= date_trunc('day', now()))
              )
            )
          )
        )
      )
  );
$$;
revoke all on function public.can_access_book_file(text) from public;
grant execute on function public.can_access_book_file(text) to authenticated;

drop policy if exists amagoso_readers_sign_entitled_books on storage.objects;
create policy amagoso_readers_sign_entitled_books on storage.objects
  for select to authenticated
  using (bucket_id = 'amagoso-books' and public.can_access_book_file(name));

drop policy if exists amagoso_staff_upload_covers on storage.objects;
create policy amagoso_staff_upload_covers on storage.objects
  for insert to authenticated with check (bucket_id = 'book-covers' and public.is_amagoso_staff());
drop policy if exists amagoso_staff_update_covers on storage.objects;
create policy amagoso_staff_update_covers on storage.objects
  for update to authenticated using (bucket_id = 'book-covers' and public.is_amagoso_staff())
  with check (bucket_id = 'book-covers' and public.is_amagoso_staff());
drop policy if exists amagoso_staff_read_covers on storage.objects;
create policy amagoso_staff_read_covers on storage.objects
  for select to authenticated using (bucket_id = 'book-covers' and public.is_amagoso_staff());

commit;
