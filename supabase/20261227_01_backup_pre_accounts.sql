-- Zalupa City: backup of cloud cities before the accounts migration.
-- Creates a closed copy of public.cities (data + keys) so nothing is lost.
-- Safe to run twice: the existing backup table is kept as is.

do $$
begin
  if to_regclass('public.cities_backup_pre_accounts') is null then
    create table public.cities_backup_pre_accounts as table public.cities;
  end if;
end $$;

alter table public.cities_backup_pre_accounts enable row level security;
revoke all on table public.cities_backup_pre_accounts from public, anon, authenticated;
grant select on table public.cities_backup_pre_accounts to service_role;

comment on table public.cities_backup_pre_accounts is
  'Zalupa City: copy of public.cities made before the accounts migration (2026-12-27). Read-only for admin, closed for anon/authenticated.';
