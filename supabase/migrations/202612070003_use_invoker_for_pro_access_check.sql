-- The entitlement check only reads the caller's own row under RLS.
create or replace function public.has_pro_access()
returns boolean
language sql
stable
security invoker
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
