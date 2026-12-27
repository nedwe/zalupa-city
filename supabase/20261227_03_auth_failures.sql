-- Zalupa City: persist failed auth attempts.
-- Before: functions raised an exception after recording a failed attempt; the
-- exception rolled back the INSERT, so brute-force counters stayed empty.
-- Now expected auth failures return JSON {ok:false, error:'...'} and commit the
-- attempt row. Validation errors (bad nickname, weak password) still raise.
-- Signature and EXECUTE grants do not change.

create or replace function public.account_register(p_nickname text, p_password text)
returns jsonb
language plpgsql
security definer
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
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;
  perform public._auth_record('register', v_lower, v_ip, false);
  if exists (select 1 from public.accounts where nickname_lower = v_lower) then
    return jsonb_build_object('ok', false, 'error', 'nickname_taken');
  end if;
  begin
    insert into public.accounts (nickname, nickname_lower, password_hash, recovery_hash)
    values (v_nick, v_lower, crypt(p_password, gen_salt('bf', 12)), '')
    returning id into v_id;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'nickname_taken');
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
    'ok', true, 'token', v_token, 'expires_at', v_exp, 'nickname', v_nick,
    'recovery_code', format('%s-%s-%s-%s-%s',
      substr(v_code, 1, 4), substr(v_code, 5, 4), substr(v_code, 9, 4),
      substr(v_code, 13, 4), substr(v_code, 17, 4)));
end;
$$;
create or replace function public.account_login(p_nickname text, p_password text)
returns jsonb
language plpgsql
security definer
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
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;
  select * into v_acc from public.accounts where nickname_lower = v_lower;
  if v_acc.id is null then
    perform crypt(coalesce(p_password, ''), gen_salt('bf', 12));
    perform public._auth_record('login', v_lower, v_ip, false);
    return jsonb_build_object('ok', false, 'error', 'invalid_credentials');
  end if;
  if p_password is null or crypt(p_password, v_acc.password_hash) <> v_acc.password_hash then
    perform public._auth_record('login', v_lower, v_ip, false);
    return jsonb_build_object('ok', false, 'error', 'invalid_credentials');
  end if;
  perform public._auth_record('login', v_lower, v_ip, true);
  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.sessions (token_hash, account_id, expires_at)
  values (public._auth_hash_token(v_token), v_acc.id, v_exp);
  return jsonb_build_object('ok', true, 'token', v_token, 'expires_at', v_exp, 'nickname', v_acc.nickname);
end;
$$;
create or replace function public.account_change_password(p_token text, p_old text, p_new text)
returns jsonb
language plpgsql
security definer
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
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;
  if p_old is null or crypt(p_old, v_row.password_hash) <> v_row.password_hash then
    perform public._auth_record('password', v_row.nickname_lower, v_ip, false);
    return jsonb_build_object('ok', false, 'error', 'wrong_password');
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
language plpgsql
security definer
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
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;
  select * into v_row from public.accounts where nickname_lower = v_lower for update;
  if v_row.id is null or v_norm = '' then
    perform crypt(coalesce(p_code, ''), gen_salt('bf', 12));
    perform public._auth_record('recovery', v_lower, v_ip, false);
    return jsonb_build_object('ok', false, 'error', 'invalid_recovery');
  end if;
  if encode(digest(convert_to(v_norm, 'UTF8'), 'sha256'), 'hex') <> v_row.recovery_hash then
    perform public._auth_record('recovery', v_lower, v_ip, false);
    return jsonb_build_object('ok', false, 'error', 'invalid_recovery');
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
    'ok', true, 'token', v_token, 'expires_at', v_exp, 'nickname', v_row.nickname,
    'recovery_code', format('%s-%s-%s-%s-%s',
      substr(v_code, 1, 4), substr(v_code, 5, 4), substr(v_code, 9, 4),
      substr(v_code, 13, 4), substr(v_code, 17, 4)));
end;
$$;
