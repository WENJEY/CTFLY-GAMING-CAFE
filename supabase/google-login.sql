-- Google sign-in stores the account in public."User".
-- email_verified already exists, so it is not added again.
-- LoginWithGoogle and CompleteGoogleProfile are only for the Edge Function
-- (service_role). The browser cannot call them with a made-up email.

alter table public."User"
  add column if not exists google_id text,
  add column if not exists auth_provider text not null default 'email';

alter table public."User"
  alter column password_hash drop not null,
  alter column username drop not null;

alter table public."User" drop constraint if exists chk_user_auth_provider;
alter table public."User"
  add constraint chk_user_auth_provider
  check (auth_provider in ('email', 'google', 'both'));

-- One Google account, and one row per email even if the letters change case.
create unique index if not exists uq_user_google_id on public."User" (google_id);
create unique index if not exists uq_user_email_lower on public."User" (lower(email));

-- Shared shape for a successful Google sign-in.
create or replace function private.user_login_payload(p_user_id text)
returns jsonb
language sql
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'needs_profile_completion',
      u.username is null or btrim(u.username) = ''
      or u.phone is null or btrim(u.phone) = '',
    'user', jsonb_build_object(
      'user_id', u.user_id,
      'username', u.username,
      'email', u.email,
      'first_name', u.first_name,
      'last_name', u.last_name,
      'phone', u.phone,
      'auth_provider', u.auth_provider,
      'email_verified', u.email_verified
    )
  )
  from public."User" u
  where u.user_id = p_user_id;
$function$;

revoke all on function private.user_login_payload(text) from public;
revoke all on function private.user_login_payload(text) from anon, authenticated;

create or replace function public."LoginWithGoogle"(
  email text,
  google_id text,
  email_verified boolean,
  full_name text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  clean_email text;
  clean_sub text;
  full_name_text text;
  first_name_text text;
  last_name_text text;
  found_id text;
  found_google_id text;
  new_id text;
begin
  clean_email := lower(btrim(coalesce(email, '')));
  clean_sub := btrim(coalesce(google_id, ''));

  if clean_sub = '' then
    raise exception 'Google did not provide an account id.';
  end if;
  if clean_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Google did not provide a valid email.';
  end if;
  -- An unverified Google email is never linked and never creates a row.
  if coalesce(email_verified, false) is not true then
    raise exception 'Google has not verified this email.';
  end if;

  -- Rule 1a: this Google account already has a row.
  select u.user_id
    into found_id
  from public."User" u
  where u.google_id = clean_sub;

  if found_id is not null then
    update public."User"
    set last_login_at = now()
    where user_id = found_id;
    return private.user_login_payload(found_id);
  end if;

  -- Rule 1b: same email, and Google says the email is verified.
  select u.user_id, u.google_id
    into found_id, found_google_id
  from public."User" u
  where lower(u.email) = clean_email;

  if found_id is not null then
    if found_google_id is not null and found_google_id <> clean_sub then
      raise exception 'This email is already registered.';
    end if;

    update public."User" as u
    set
      google_id = clean_sub,
      email_verified = true,
      auth_provider = 'both',
      -- Drop the password only when this email was never verified here.
      password_hash = case when u.email_verified then u.password_hash else null end,
      last_login_at = now()
    where u.user_id = found_id;

    return private.user_login_payload(found_id);
  end if;

  -- Rule 1c: new Google account. Username and phone are filled in next.
  full_name_text := btrim(coalesce(full_name, ''));
  if position(' ' in full_name_text) > 0 then
    last_name_text := left(regexp_replace(full_name_text, '^.* ', ''), 50);
    first_name_text := left(btrim(regexp_replace(full_name_text, '[[:space:]]+' || last_name_text || '$', '')), 50);
  else
    first_name_text := left(nullif(full_name_text, ''), 50);
    last_name_text := null;
  end if;
  if first_name_text is null or first_name_text = '' then
    first_name_text := 'Member';
  end if;
  if last_name_text is null or last_name_text = '' then
    last_name_text := '-';
  end if;

  new_id := gen_random_uuid()::text;
  insert into public."User" (
    user_id, username, email, password_hash, first_name, last_name, phone,
    email_verified, auth_provider, google_id, verification_attempts, last_login_at
  ) values (
    new_id, null, clean_email, null, first_name_text, last_name_text, null,
    true, 'google', clean_sub, 0, now()
  );

  return private.user_login_payload(new_id);
exception
  when unique_violation then
    -- Another request saved this email or Google id first. Use that row.
    select u.user_id
      into found_id
    from public."User" u
    where u.google_id = clean_sub;

    if found_id is null then
      select u.user_id, u.google_id
        into found_id, found_google_id
      from public."User" u
      where lower(u.email) = clean_email;
    end if;

    if found_id is null or (found_google_id is not null and found_google_id <> clean_sub) then
      raise exception 'This email is already registered.';
    end if;

    update public."User" as u
    set
      google_id = clean_sub,
      email_verified = true,
      auth_provider = case when u.auth_provider = 'google' then 'google' else 'both' end,
      password_hash = case when u.email_verified then u.password_hash else null end,
      last_login_at = now()
    where u.user_id = found_id;

    return private.user_login_payload(found_id);
end;
$function$;

revoke all on function public."LoginWithGoogle"(text, text, boolean, text) from public;
revoke all on function public."LoginWithGoogle"(text, text, boolean, text) from anon, authenticated;
grant execute on function public."LoginWithGoogle"(text, text, boolean, text) to service_role;

-- Saves the username and phone asked for after a new Google sign-in.
create or replace function public."CompleteGoogleProfile"(
  google_id text,
  username text,
  phone text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  clean_sub text;
  clean_username text;
  clean_phone text;
  found_id text;
  stored_username text;
  stored_phone text;
  chosen_username text;
  chosen_phone text;
begin
  clean_sub := btrim(coalesce(google_id, ''));
  clean_username := btrim(coalesce(username, ''));
  clean_phone := left(nullif(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), ''), 20);

  if clean_sub = '' then
    raise exception 'Sign in with Google first.';
  end if;

  select u.user_id, u.username::text, u.phone::text
    into found_id, stored_username, stored_phone
  from public."User" u
  where u.google_id = clean_sub;

  if found_id is null then
    raise exception 'Sign in with Google first.';
  end if;

  if stored_username is null or btrim(stored_username) = '' then
    if clean_username !~ '^[A-Za-z0-9_]{3,30}$' then
      raise exception 'Use 3 to 30 letters, numbers, or underscores.';
    end if;
    if exists (
      select 1 from public."User" u
      where lower(u.username) = lower(clean_username)
        and u.user_id <> found_id
    ) then
      raise exception 'That username is already taken.';
    end if;
    chosen_username := clean_username;
  else
    chosen_username := stored_username;
  end if;

  if stored_phone is null or btrim(stored_phone) = '' then
    if clean_phone is null or char_length(clean_phone) < 8 or char_length(clean_phone) > 15 then
      raise exception 'Enter a valid phone number.';
    end if;
    chosen_phone := clean_phone;
  else
    chosen_phone := stored_phone;
  end if;

  update public."User"
  set username = chosen_username,
      phone = chosen_phone
  where user_id = found_id;

  return private.user_login_payload(found_id);
end;
$function$;

revoke all on function public."CompleteGoogleProfile"(text, text, text) from public;
revoke all on function public."CompleteGoogleProfile"(text, text, text) from anon, authenticated;
grant execute on function public."CompleteGoogleProfile"(text, text, text) to service_role;

-- Manual login. Every failure uses the same sentence.
create or replace function public.login_user(p_email text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  found_id text;
  found_email text;
  found_first text;
  found_last text;
  found_hash text;
begin
  select u.user_id, u.email::text, u.first_name::text, u.last_name::text, u.password_hash::text
    into found_id, found_email, found_first, found_last, found_hash
  from public."User" u
  where lower(u.email) = lower(btrim(coalesce(p_email, '')))
    and u.is_active;

  if found_id is null
     or found_hash is null
     or found_hash is distinct from extensions.crypt(coalesce(p_password, ''), found_hash) then
    raise exception 'Invalid email or password.';
  end if;

  update public."User"
  set last_login_at = now()
  where user_id = found_id;

  return jsonb_build_object(
    'user_id', found_id,
    'email', found_email,
    'first_name', found_first,
    'last_name', found_last
  );
end;
$function$;

-- Signup check. Google-only emails get a different sentence from a normal duplicate.
create or replace function public.account_available(p_username text, p_email text)
returns jsonb
language sql
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'username_taken', exists (
      select 1 from public."User" u
      where lower(u.username) = lower(btrim(coalesce(p_username, '')))
    ),
    'email_taken', exists (
      select 1 from public."User" u
      where lower(u.email) = lower(btrim(coalesce(p_email, '')))
    ),
    'same_account_unverified', exists (
      select 1 from public."User" u
      where lower(u.username) = lower(btrim(coalesce(p_username, '')))
        and lower(u.email) = lower(btrim(coalesce(p_email, '')))
        and u.email_verified = false
        and u.password_hash is not null
    ),
    'email_message', case
      when exists (
        select 1 from public."User" u
        where lower(u.email) = lower(btrim(coalesce(p_email, '')))
          and (u.password_hash is null or u.auth_provider = 'google')
      ) then 'This email is already registered. Please log in with Google.'
      when exists (
        select 1 from public."User" u
        where lower(u.email) = lower(btrim(coalesce(p_email, '')))
      ) then 'This email is already registered.'
      else null
    end
  );
$function$;

create or replace function public."Registration"(
  p_username text,
  p_email text,
  p_full_name text,
  p_phone text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  clean_username text;
  clean_email text;
  full_name_text text;
  first_name_text text;
  last_name_text text;
  phone_text text;
  new_id text;
begin
  clean_username := btrim(coalesce(p_username, ''));
  clean_email := lower(btrim(coalesce(p_email, '')));
  full_name_text := btrim(coalesce(p_full_name, ''));
  phone_text := left(nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), ''), 20);

  if clean_username !~ '^[A-Za-z0-9_]{3,30}$' then
    raise exception 'Use 3 to 30 letters, numbers, or underscores.';
  end if;
  if clean_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address.';
  end if;
  if position(' ' in full_name_text) = 0 then
    raise exception 'First name and last name are required.';
  end if;
  if p_password is null or char_length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters.';
  end if;
  if exists (select 1 from public."User" u where lower(u.username) = lower(clean_username)) then
    raise exception 'That username is already taken.';
  end if;
  if exists (
    select 1 from public."User" u
    where lower(u.email) = clean_email
      and (u.password_hash is null or u.auth_provider = 'google')
  ) then
    raise exception 'This email is already registered. Please log in with Google.';
  end if;
  if exists (select 1 from public."User" u where lower(u.email) = clean_email) then
    raise exception 'This email is already registered.';
  end if;

  last_name_text := left(regexp_replace(full_name_text, '^.* ', ''), 50);
  first_name_text := left(btrim(regexp_replace(full_name_text, '[[:space:]]+' || last_name_text || '$', '')), 50);

  new_id := gen_random_uuid()::text;
  insert into public."User" (
    user_id, username, email, password_hash, first_name, last_name, phone,
    email_verified, verification_attempts, auth_provider
  ) values (
    new_id,
    clean_username,
    clean_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    first_name_text,
    last_name_text,
    phone_text,
    false,
    0,
    'email'
  );

  return jsonb_build_object(
    'user_id', new_id,
    'username', clean_username,
    'email', clean_email,
    'full_name', full_name_text
  );
end;
$function$;
