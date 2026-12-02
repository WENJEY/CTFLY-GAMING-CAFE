-- Password recovery uses its own columns so it does not wipe a signup code.
-- issue_recovery_code and clear_recovery_code are only for the Edge Function.
-- The browser calls reset_password_with_code after the user types the code.

alter table public."User"
  add column if not exists recovery_code text,
  add column if not exists recovery_expires_at timestamptz,
  add column if not exists recovery_attempts integer not null default 0;

-- Returns the 6-digit code for any active account, including Google-only.
-- Returns null when no active account exists, so the page does not
-- confirm the address or say that it uses Google.
create or replace function public.issue_recovery_code(p_email text)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  normalized text := lower(btrim(coalesce(p_email, '')));
  account record;
  fresh_code text;
begin
  if normalized = '' then
    raise exception 'Enter an email address.';
  end if;

  select email, password_hash, auth_provider, is_active, recovery_expires_at
    into account
  from public."User"
  where lower(email) = normalized;

  if not found or account.is_active is not true then
    return null;
  end if;

  if account.recovery_expires_at is not null
     and account.recovery_expires_at > pg_catalog.now() + interval '9 minutes' then
    raise exception 'Please wait a minute before requesting another code.';
  end if;

  fresh_code := pg_catalog.lpad(
    (pg_catalog.floor(pg_catalog.random() * 1000000))::integer::text,
    6,
    '0'
  );

  update public."User"
  set
    recovery_code = extensions.crypt(fresh_code, extensions.gen_salt('bf')),
    recovery_expires_at = pg_catalog.now() + interval '10 minutes',
    recovery_attempts = 0
  where lower(email) = normalized;

  return fresh_code;
end;
$function$;

create or replace function public.clear_recovery_code(p_email text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  update public."User"
  set
    recovery_code = null,
    recovery_expires_at = null,
    recovery_attempts = 0
  where lower(email) = lower(btrim(coalesce(p_email, '')));
end;
$function$;

-- Checks the code without using it up, so the password step can still submit it.
create or replace function public.check_recovery_code(p_email text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  normalized text := lower(btrim(coalesce(p_email, '')));
  submitted text := btrim(coalesce(p_code, ''));
  account record;
begin
  select recovery_code, recovery_expires_at, recovery_attempts
    into account
  from public."User"
  where lower(email) = normalized
    and is_active;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'That code is wrong or expired.');
  end if;

  if coalesce(account.recovery_attempts, 0) >= 5 then
    return jsonb_build_object('ok', false, 'message', 'Too many tries. Use Resend code.');
  end if;

  if account.recovery_code is null
     or account.recovery_expires_at is null
     or account.recovery_expires_at < pg_catalog.now()
     or account.recovery_code is distinct from extensions.crypt(submitted, account.recovery_code) then
    update public."User"
    set recovery_attempts = coalesce(recovery_attempts, 0) + 1
    where lower(email) = normalized;
    return jsonb_build_object('ok', false, 'message', 'That code is wrong or expired.');
  end if;

  return jsonb_build_object('ok', true);
end;
$function$;

create or replace function public.reset_password_with_code(
  p_email text,
  p_code text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  normalized text := lower(btrim(coalesce(p_email, '')));
  submitted text := btrim(coalesce(p_code, ''));
  account record;
begin
  if p_password is null or char_length(p_password) < 8 then
    return jsonb_build_object('ok', false, 'message', 'Password must be at least 8 characters.');
  end if;

  select password_hash, recovery_code, recovery_expires_at, recovery_attempts
    into account
  from public."User"
  where lower(email) = normalized
    and is_active;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'That code is wrong or expired.');
  end if;

  if coalesce(account.recovery_attempts, 0) >= 5 then
    return jsonb_build_object('ok', false, 'message', 'Too many tries. Use Resend code.');
  end if;

  if account.recovery_code is null
     or account.recovery_expires_at is null
     or account.recovery_expires_at < pg_catalog.now()
     or account.recovery_code is distinct from extensions.crypt(submitted, account.recovery_code) then
    update public."User"
    set recovery_attempts = coalesce(recovery_attempts, 0) + 1
    where lower(email) = normalized;
    return jsonb_build_object('ok', false, 'message', 'That code is wrong or expired.');
  end if;

  update public."User"
  set
    password_hash = extensions.crypt(p_password, extensions.gen_salt('bf')),
    auth_provider = case
      when auth_provider = 'google' or google_id is not null then 'both'
      else auth_provider
    end,
    email_verified = true,
    recovery_code = null,
    recovery_expires_at = null,
    recovery_attempts = 0
  where lower(email) = normalized;

  return jsonb_build_object('ok', true);
end;
$function$;

revoke all on function public.issue_recovery_code(text) from public;
revoke all on function public.issue_recovery_code(text) from anon, authenticated;
grant execute on function public.issue_recovery_code(text) to service_role;

revoke all on function public.clear_recovery_code(text) from public;
revoke all on function public.clear_recovery_code(text) from anon, authenticated;
grant execute on function public.clear_recovery_code(text) to service_role;

revoke all on function public.check_recovery_code(text, text) from public;
grant execute on function public.check_recovery_code(text, text) to anon, authenticated, service_role;

revoke all on function public.reset_password_with_code(text, text, text) from public;
grant execute on function public.reset_password_with_code(text, text, text) to anon, authenticated, service_role;
