-- Temporary Cherta PRO licenses. NULL duration/expiry means lifetime.
alter table public.pro_codes
  add column if not exists duration_days integer;

alter table public.pro_codes
  drop constraint if exists pro_codes_duration_days_check;

alter table public.pro_codes
  add constraint pro_codes_duration_days_check
  check (duration_days is null or duration_days between 1 and 3650);

alter table public.pro_entitlements
  add column if not exists expires_at timestamptz;

create or replace function public.activate_pro_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_code public.pro_codes%rowtype;
  v_expires_at timestamptz;
begin
  if v_user is null then
    raise exception 'Необходимо войти в аккаунт.';
  end if;

  if exists (
    select 1 from public.pro_entitlements
    where user_id = v_user
      and (expires_at is null or expires_at > now())
  ) then
    return jsonb_build_object('success', true, 'already_active', true);
  end if;

  select * into v_code
  from public.pro_codes
  where code_hash = encode(extensions.digest(upper(trim(p_code)), 'sha256'), 'hex')
    and redeemed_by is null
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Код недействителен или уже использован.');
  end if;

  if v_code.duration_days is not null then
    v_expires_at := now() + make_interval(days => v_code.duration_days);
  else
    v_expires_at := null;
  end if;

  update public.pro_codes
  set redeemed_by = v_user, redeemed_at = now()
  where id = v_code.id;

  insert into public.pro_entitlements(user_id, code_id, expires_at)
  values (v_user, v_code.id, v_expires_at)
  on conflict (user_id) do update
    set code_id = excluded.code_id,
        activated_at = now(),
        expires_at = excluded.expires_at;

  return jsonb_build_object(
    'success', true,
    'expires_at', v_expires_at,
    'duration_days', v_code.duration_days
  );
end;
$$;

revoke all on function public.activate_pro_code(text) from public, anon;
grant execute on function public.activate_pro_code(text) to authenticated;

create or replace function public.has_pro_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.pro_entitlements
    where user_id = auth.uid()
      and (expires_at is null or expires_at > now())
  );
$$;

revoke all on function public.has_pro_access() from public, anon;
grant execute on function public.has_pro_access() to authenticated;
