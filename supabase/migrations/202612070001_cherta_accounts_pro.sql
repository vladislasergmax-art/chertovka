-- Cherta account sync and lifetime PRO activation. Run once in Supabase SQL Editor.
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.user_backups (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null, updated_at timestamptz not null default now()
);
alter table public.user_backups enable row level security;
drop policy if exists "Users manage their own backup" on public.user_backups;
create policy "Users manage their own backup" on public.user_backups for all to authenticated
 using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.user_backups to authenticated;
revoke all on public.user_backups from anon;
create table if not exists public.pro_codes (
 id uuid primary key default gen_random_uuid(), code_hash text not null unique,
 created_at timestamptz not null default now(), redeemed_by uuid references auth.users(id) on delete set null,
 redeemed_at timestamptz
);
alter table public.pro_codes enable row level security;
revoke all on public.pro_codes from anon, authenticated;
create table if not exists public.pro_entitlements (
 user_id uuid primary key references auth.users(id) on delete cascade,
 code_id uuid not null unique references public.pro_codes(id), activated_at timestamptz not null default now()
);
alter table public.pro_entitlements enable row level security;
drop policy if exists "Users read their own PRO status" on public.pro_entitlements;
create policy "Users read their own PRO status" on public.pro_entitlements for select to authenticated using (auth.uid() = user_id);
grant select on public.pro_entitlements to authenticated;
revoke all on public.pro_entitlements from anon;
create or replace function public.activate_pro_code(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_code public.pro_codes%rowtype;
begin
 if v_user is null then raise exception 'Необходимо войти в аккаунт.'; end if;
 if exists (select 1 from public.pro_entitlements where user_id = v_user) then return jsonb_build_object('success', true, 'already_active', true); end if;
 select * into v_code from public.pro_codes
  where code_hash = encode(extensions.digest(upper(trim(p_code)), 'sha256'), 'hex') and redeemed_by is null
  for update;
 if not found then return jsonb_build_object('success', false, 'message', 'Код недействителен или уже использован.'); end if;
 update public.pro_codes set redeemed_by = v_user, redeemed_at = now() where id = v_code.id;
 insert into public.pro_entitlements(user_id, code_id) values (v_user, v_code.id);
 return jsonb_build_object('success', true);
end; $$;
revoke all on function public.activate_pro_code(text) from public;
grant execute on function public.activate_pro_code(text) to authenticated;
-- Issue a code: insert into public.pro_codes(code_hash)
-- values (encode(extensions.digest('CHERTA-ABCD-EFGH', 'sha256'), 'hex'));
