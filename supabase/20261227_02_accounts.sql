-- Zalupa City: accounts, sessions and account-bound cities.
-- Applied after 20261227_01_backup_pre_accounts.sql.
--
-- Design:
--  * Login is nickname + password only. Passwords and recovery codes are hashed
--    in Postgres with pgcrypto (bcrypt for passwords, SHA-256 for random codes).
--  * Sessions are opaque 256-bit random tokens. Only a SHA-256 hash of the token
--    is stored. Several sessions (devices) per account are allowed, 30 days each.
--  * Every function is SECURITY DEFINER with a fixed search_path. Execute rights
--    are revoked from PUBLIC and granted only on the public RPC functions.
--  * public.cities gets a nullable unique account_id. Existing rows stay as is
--    (account_id is null) and work through the old city_load/city_save.
--  * account_claim binds a legacy city to an account and rotates its
--    player_key, so the old key cannot read or write the city any more.
--  * Legacy city_load/city_save ignore rows that belong to an account.
--
-- Note: the auth functions below are replaced by 20261227_03_auth_failures.sql,
-- which returns expected failures as JSON so brute-force attempts are saved.

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (char_length(nickname) between 3 and 20),
  nickname_lower text not null unique,
  password_hash text not null,
  recovery_hash text not null,
  created_at timestamptz not null default now(),
  password_changed_at timestamptz not null default now()
);

create table if not exists public.sessions (
  token_hash text primary key,
  account_id uuid not null references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sessions_account_idx on public.sessions (account_id);
create index if not exists sessions_expires_idx on public.sessions (expires_at);

create table if not exists public.auth_attempts (
  id bigserial primary key,
  kind text not null,
  nick text not null default '',
  ip text not null default 'unknown',
  ok boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists auth_attempts_nick_idx on public.auth_attempts (nick, created_at desc);
create index if not exists auth_attempts_ip_idx on public.auth_attempts (ip, created_at desc);
create index if not exists auth_attempts_created_idx on public.auth_attempts (created_at);

alter table public.accounts enable row level security;
alter table public.sessions enable row level security;
alter table public.auth_attempts enable row level security;

revoke all on table public.accounts from public, anon, authenticated;
revoke all on table public.sessions from public, anon, authenticated;
revoke all on table public.auth_attempts from public, anon, authenticated;
revoke all on sequence public.auth_attempts_id_seq from public, anon, authenticated;
grant select on table public.accounts, public.sessions, public.auth_attempts to service_role;

alter table public.cities add column if not exists account_id uuid references public.accounts(id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'cities_account_id_key' and conrelid = 'public.cities'::regclass
  ) then
    alter table public.cities add constraint cities_account_id_key unique (account_id);
  end if;
end $$;

create or replace function public._auth_client_ip()
returns text
language plpgsql stable security definer
set search_path = public, extensions
as $$
declare
  v_hdr text;
  v_ip text;
begin
  begin
    v_hdr := current_setting('request.headers', true);
  exception when others then
    v_hdr := null;
  end;
  if v_hdr is not null and v_hdr <> '' then
    begin
      v_ip := (v_hdr::jsonb) ->> 'x-forwarded-for';
    exception when others then
      v_ip := null;
    end;
  end if;
  if v_ip is not null then
    v_ip := btrim(split_part(v_ip, ',', 1));
  end if;
  if v_ip is null or v_ip = '' then
    v_ip := 'unknown';
  end if;
  return left(v_ip, 64);
end;
$$;

create or replace function public._auth_hash_token(p_token text)
returns text
language sql immutable security definer
set search_path = public, extensions
as $$
  select encode(digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');
$$;

create or replace function public._auth_account_id(p_token text)
returns uuid
language plpgsql stable security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return null;
  end if;
  select s.account_id into v_id
  from public.sessions s
  where s.token_hash = public._auth_hash_token(p_token)
    and s.expires_at > now();
  return v_id;
end;
$$;

create or replace function public._auth_cleanup()
returns void
language sql security definer
set search_path = public
as $$
  delete from public.auth_attempts where created_at < now() - interval '2 days';
$$;

create or replace function public._auth_nick_blocked(p_nick text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select count(*) >= 5
  from public.auth_attempts
  where nick = p_nick
    and not ok
    and kind in ('login', 'password', 'recovery')
    and created_at > now() - interval '15 minutes';
$$;

create or replace function public._auth_ip_blocked(p_ip text, p_register boolean)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select case
    when p_register then (
      select count(*) >= 10 from public.auth_attempts
      where ip = p_ip and kind = 'register' and created_at > now() - interval '1 hour'
    )
    else (
      select count(*) >= 30 from public.auth_attempts
      where ip = p_ip and not ok and kind in ('login', 'register', 'recovery', 'password')
        and created_at > now() - interval '15 minutes'
    )
  end;
$$;

create or replace function public._auth_record(p_kind text, p_nick text, p_ip text, p_ok boolean)
returns void
language sql security definer
set search_path = public
as $$
  insert into public.auth_attempts (kind, nick, ip, ok)
  values (p_kind, coalesce(p_nick, ''), coalesce(p_ip, 'unknown'), coalesce(p_ok, false));
$$;

create or replace function public.city_load(p_key text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select data from public.cities where player_key = p_key and account_id is null;
$$;

create or replace function public.city_save(p_key text, p_data jsonb)
returns timestamptz
language plpgsql security definer
set search_path = public
as $$
declare
  ts timestamptz := now();
begin
  if p_key is null or p_key !~ '^[a-f0-9]{32}$' then
    raise exception 'invalid player key';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'invalid save data';
  end if;
  if pg_column_size(p_data) > 524288 then
    raise exception 'save data is too large';
  end if;
  insert into public.cities as c (player_key, data, updated_at)
  values (p_key, p_data, ts)
  on conflict (player_key) do update
    set data = excluded.data, updated_at = excluded.updated_at
    where c.account_id is null;
  if not found then
    raise exception 'invalid player key';
  end if;
  return ts;
end;
$$;

create or replace function public.account_register(p_nickname text, p_password text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_nick text := btrim(coalesce(p_nickname, ''));
  v_lower text;
  v_ip text := public._auth_client_ip();
  v_id uuid;
  v_token text;
  v_code text;
  v_exp timestamptz := now() + interval '30 days';
begin
  if v_nick !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'invalid_nickname';
  end if;
  if p_password is null or char_length(p_password) < 8 or char_length(p_password) > 200 then
    raise exception 'weak_password';
  end if;
  v_lower := lower(v_nick);
  perform public._auth_cleanup();
  if public._auth_ip_blocked(v_ip, true) then
    raise exception 'too_many_attempts';
  end if;
  perform public._auth_record('register', v_lower, v_ip, false);
  if exists (select 1 from public.accounts where nickname_lower = v_lower) then
    raise exception 'nickname_taken';
  end if;
  begin
    insert into public.accounts (nickname, nickname_lower, password_hash, recovery_hash)
    values (v_nick, v_lower, crypt(p_password, gen_salt('bf', 12)), '')
    returning id into v_id;
  exception when unique_violation then
    raise exception 'nickname_taken';
  end;
  v_code := upper(encode(gen_random_bytes(10), 'hex'));
  update public.accounts
    set recovery_hash = encode(digest(convert_to(v_code, 'UTF8'), 'sha256'), 'hex')
    where id = v_id;
  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.sessions (token_hash, account_id, expires_at)
  values (public._auth_hash_token(v_token), v_id, v_exp);
  update public.auth_attempts set ok = true
    where id = (select max(id) from public.auth_attempts where kind = 'register' and nick = v_lower);
  return jsonb_build_object(
    'token', v_token, 'expires_at', v_exp, 'nickname', v_nick,
    'recovery_code', format('%s-%s-%s-%s-%s',
      substr(v_code, 1, 4), substr(v_code, 5, 4), substr(v_code, 9, 4),
      substr(v_code, 13, 4), substr(v_code, 17, 4)));
end;
$$;

create or replace function public.account_login(p_nickname text, p_password text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_lower text := lower(btrim(coalesce(p_nickname, '')));
  v_ip text := public._auth_client_ip();
  v_acc public.accounts%rowtype;
  v_token text;
  v_exp timestamptz := now() + interval '30 days';
begin
  perform public._auth_cleanup();
  if public._auth_nick_blocked(v_lower) or public._auth_ip_blocked(v_ip, false) then
    raise exception 'too_many_attempts';
  end if;
  select * into v_acc from public.accounts where nickname_lower = v_lower;
  if v_acc.id is null then
    perform crypt(coalesce(p_password, ''), gen_salt('bf', 12));
    perform public._auth_record('login', v_lower, v_ip, false);
    raise exception 'invalid_credentials';
  end if;
  if p_password is null or crypt(p_password, v_acc.password_hash) <> v_acc.password_hash then
    perform public._auth_record('login', v_lower, v_ip, false);
    raise exception 'invalid_credentials';
  end if;
  perform public._auth_record('login', v_lower, v_ip, true);
  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.sessions (token_hash, account_id, expires_at)
  values (public._auth_hash_token(v_token), v_acc.id, v_exp);
  return jsonb_build_object('token', v_token, 'expires_at', v_exp, 'nickname', v_acc.nickname);
end;
$$;

create or replace function public.account_logout(p_token text)
returns boolean
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_n bigint;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return false;
  end if;
  delete from public.sessions where token_hash = public._auth_hash_token(p_token);
  get diagnostics v_n = row_count;
  return v_n > 0;
end;
$$;

create or replace function public.account_me(p_token text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_acc public.accounts%rowtype;
  v_hash text;
  v_s public.sessions%rowtype;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return null;
  end if;
  v_hash := public._auth_hash_token(p_token);
  select * into v_s from public.sessions
    where token_hash = v_hash and expires_at > now();
  if v_s.token_hash is null then
    return null;
  end if;
  update public.sessions set last_used_at = now() where token_hash = v_hash;
  select * into v_acc from public.accounts where id = v_s.account_id;
  if v_acc.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'nickname', v_acc.nickname,
    'created_at', v_acc.created_at,
    'expires_at', v_s.expires_at,
    'has_city', exists (select 1 from public.cities where account_id = v_acc.id));
end;
$$;

create or replace function public.account_load_city(p_token text)
returns jsonb
language plpgsql stable security definer
set search_path = public, extensions
as $$
declare
  v_acc uuid := public._auth_account_id(p_token);
  v_data jsonb;
begin
  if v_acc is null then
    raise exception 'session_expired';
  end if;
  select data into v_data from public.cities where account_id = v_acc;
  return v_data;
end;
$$;

create or replace function public.account_save_city(p_token text, p_data jsonb)
returns timestamptz
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_acc uuid := public._auth_account_id(p_token);
  v_ts timestamptz;
begin
  if v_acc is null then
    raise exception 'session_expired';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'invalid save data';
  end if;
  if pg_column_size(p_data) > 524288 then
    raise exception 'save data is too large';
  end if;
  update public.cities
    set data = p_data, updated_at = now()
    where account_id = v_acc
    returning updated_at into v_ts;
  if v_ts is null then
    insert into public.cities (player_key, data, account_id, updated_at)
    values (encode(gen_random_bytes(16), 'hex'), p_data, v_acc, now())
    on conflict (account_id) do update
      set data = excluded.data, updated_at = excluded.updated_at
    returning updated_at into v_ts;
  end if;
  return v_ts;
end;
$$;

create or replace function public.account_claim(p_token text, p_key text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_acc uuid := public._auth_account_id(p_token);
  v_old text;
  v_new text;
  v_try int := 0;
begin
  if v_acc is null then
    raise exception 'session_expired';
  end if;
  if p_key is null or p_key !~ '^[a-f0-9]{32}$' then
    return jsonb_build_object('claimed', false, 'reason', 'invalid_key');
  end if;
  perform 1 from public.accounts where id = v_acc for update;
  if exists (select 1 from public.cities where account_id = v_acc) then
    return jsonb_build_object('claimed', false, 'reason', 'account_has_city');
  end if;
  select player_key into v_old from public.cities
    where player_key = p_key and account_id is null
    for update;
  if v_old is null then
    return jsonb_build_object('claimed', false, 'reason', 'not_found');
  end if;
  loop
    v_try := v_try + 1;
    v_new := encode(gen_random_bytes(16), 'hex');
    begin
      update public.cities
        set account_id = v_acc, player_key = v_new, updated_at = now()
        where player_key = v_old and account_id is null;
      if found then
        exit;
      end if;
      return jsonb_build_object('claimed', false, 'reason', 'not_found');
    exception when unique_violation then
      if v_try >= 5 then
        raise exception 'claim_failed';
      end if;
    end;
  end loop;
  return jsonb_build_object('claimed', true);
end;
$$;

create or replace function public.account_change_password(p_token text, p_old text, p_new text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_acc uuid := public._auth_account_id(p_token);
  v_ip text := public._auth_client_ip();
  v_row public.accounts%rowtype;
begin
  if v_acc is null then
    raise exception 'session_expired';
  end if;
  if p_new is null or char_length(p_new) < 8 or char_length(p_new) > 200 then
    raise exception 'weak_password';
  end if;
  select * into v_row from public.accounts where id = v_acc for update;
  if v_row.id is null then
    raise exception 'session_expired';
  end if;
  perform public._auth_cleanup();
  if public._auth_nick_blocked(v_row.nickname_lower) or public._auth_ip_blocked(v_ip, false) then
    raise exception 'too_many_attempts';
  end if;
  if p_old is null or crypt(p_old, v_row.password_hash) <> v_row.password_hash then
    perform public._auth_record('password', v_row.nickname_lower, v_ip, false);
    raise exception 'wrong_password';
  end if;
  update public.accounts
    set password_hash = crypt(p_new, gen_salt('bf', 12)), password_changed_at = now()
    where id = v_acc;
  delete from public.sessions
    where account_id = v_acc and token_hash <> public._auth_hash_token(p_token);
  perform public._auth_record('password', v_row.nickname_lower, v_ip, true);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.account_recover(p_nickname text, p_code text, p_new_password text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_lower text := lower(btrim(coalesce(p_nickname, '')));
  v_ip text := public._auth_client_ip();
  v_row public.accounts%rowtype;
  v_norm text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_code text;
  v_token text;
  v_exp timestamptz := now() + interval '30 days';
begin
  if p_new_password is null or char_length(p_new_password) < 8 or char_length(p_new_password) > 200 then
    raise exception 'weak_password';
  end if;
  perform public._auth_cleanup();
  if public._auth_nick_blocked(v_lower) or public._auth_ip_blocked(v_ip, false) then
    raise exception 'too_many_attempts';
  end if;
  select * into v_row from public.accounts where nickname_lower = v_lower for update;
  if v_row.id is null or v_norm = '' then
    perform crypt(coalesce(p_code, ''), gen_salt('bf', 12));
    perform public._auth_record('recovery', v_lower, v_ip, false);
    raise exception 'invalid_recovery';
  end if;
  if encode(digest(convert_to(v_norm, 'UTF8'), 'sha256'), 'hex') <> v_row.recovery_hash then
    perform public._auth_record('recovery', v_lower, v_ip, false);
    raise exception 'invalid_recovery';
  end if;
  v_code := upper(encode(gen_random_bytes(10), 'hex'));
  update public.accounts
    set password_hash = crypt(p_new_password, gen_salt('bf', 12)),
        recovery_hash = encode(digest(convert_to(v_code, 'UTF8'), 'sha256'), 'hex'),
        password_changed_at = now()
    where id = v_row.id;
  delete from public.sessions where account_id = v_row.id;
  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.sessions (token_hash, account_id, expires_at)
  values (public._auth_hash_token(v_token), v_row.id, v_exp);
  perform public._auth_record('recovery', v_lower, v_ip, true);
  return jsonb_build_object(
    'token', v_token, 'expires_at', v_exp, 'nickname', v_row.nickname,
    'recovery_code', format('%s-%s-%s-%s-%s',
      substr(v_code, 1, 4), substr(v_code, 5, 4), substr(v_code, 9, 4),
      substr(v_code, 13, 4), substr(v_code, 17, 4)));
end;
$$;

revoke all on function public._auth_client_ip() from public, anon, authenticated;
revoke all on function public._auth_hash_token(text) from public, anon, authenticated;
revoke all on function public._auth_account_id(text) from public, anon, authenticated;
revoke all on function public._auth_cleanup() from public, anon, authenticated;
revoke all on function public._auth_nick_blocked(text) from public, anon, authenticated;
revoke all on function public._auth_ip_blocked(text, boolean) from public, anon, authenticated;
revoke all on function public._auth_record(text, text, text, boolean) from public, anon, authenticated;

revoke all on function public.city_load(text) from public, anon, authenticated;
revoke all on function public.city_save(text, jsonb) from public, anon, authenticated;
revoke all on function public.account_register(text, text) from public, anon, authenticated;
revoke all on function public.account_login(text, text) from public, anon, authenticated;
revoke all on function public.account_logout(text) from public, anon, authenticated;
revoke all on function public.account_me(text) from public, anon, authenticated;
revoke all on function public.account_load_city(text) from public, anon, authenticated;
revoke all on function public.account_save_city(text, jsonb) from public, anon, authenticated;
revoke all on function public.account_claim(text, text) from public, anon, authenticated;
revoke all on function public.account_change_password(text, text, text) from public, anon, authenticated;
revoke all on function public.account_recover(text, text, text) from public, anon, authenticated;

grant execute on function public.city_load(text) to anon, authenticated, service_role;
grant execute on function public.city_save(text, jsonb) to anon, authenticated, service_role;
grant execute on function public.account_register(text, text) to anon, authenticated, service_role;
grant execute on function public.account_login(text, text) to anon, authenticated, service_role;
grant execute on function public.account_logout(text) to anon, authenticated, service_role;
grant execute on function public.account_me(text) to anon, authenticated, service_role;
grant execute on function public.account_load_city(text) to anon, authenticated, service_role;
grant execute on function public.account_save_city(text, jsonb) to anon, authenticated, service_role;
grant execute on function public.account_claim(text, text) to anon, authenticated, service_role;
grant execute on function public.account_change_password(text, text, text) to anon, authenticated, service_role;
grant execute on function public.account_recover(text, text, text) to anon, authenticated, service_role;
