-- Amagoso Books — Library Operations Administrator role.
-- ADDITIVE ONLY. Kept in its own file: a new enum value cannot be used in the same
-- transaction that adds it, and 20261221000200 references it.
alter type public.user_role add value if not exists 'library_operations_admin';
