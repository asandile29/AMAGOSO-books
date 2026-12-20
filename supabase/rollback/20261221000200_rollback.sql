-- Rollback for 20261221000200 (security triggers + replaced function). Captured from the live DB before applying.
-- WARNING: restoring handle_new_user re-opens the self-assigned-role vulnerability. Use only to revert.
begin;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin

    insert into public.users (
        id,
        first_name,
        last_name,
        email,
        role,
        status
    )
    values (
        new.id,

        coalesce(
            new.raw_user_meta_data ->> 'first_name',
            ''
        ),

        coalesce(
            new.raw_user_meta_data ->> 'last_name',
            ''
        ),

        new.email,

        coalesce(
            (
                new.raw_user_meta_data ->> 'role'
            )::public.user_role,
            'individual_user'
        ),

        'active'
    )

    on conflict (id)
    do update set
        email = excluded.email;

    return new;

exception
    when invalid_text_representation then

        insert into public.users (
            id,
            first_name,
            last_name,
            email,
            role,
            status
        )
        values (
            new.id,
            coalesce(new.raw_user_meta_data ->> 'first_name', ''),
            coalesce(new.raw_user_meta_data ->> 'last_name', ''),
            new.email,
            'individual_user',
            'active'
        )
        on conflict (id)
        do update set
            email = excluded.email;

        return new;
end;
$function$
;
drop trigger if exists trg_users_guard_privileged on public.users;
drop trigger if exists trg_library_members_guard on public.library_members;
drop trigger if exists trg_libraries_guard_status on public.libraries;
drop policy if exists amagoso_readers_sign_entitled_books on storage.objects;
drop policy if exists amagoso_staff_upload_covers on storage.objects;
drop policy if exists amagoso_staff_update_covers on storage.objects;
drop policy if exists amagoso_staff_read_covers on storage.objects;
-- New tables/columns are left in place (additive; dropping them could lose data).
commit;
