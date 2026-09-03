create or replace function public.peluditos_request_device_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-device-id'), '');
$$;

create or replace function public.peluditos_actor_authorized()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.peluditos_dispositivos
    where device_id = public.peluditos_request_device_id()
      and authorized = true
  );
$$;

create or replace function public.peluditos_actor_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.peluditos_dispositivos
    where device_id = public.peluditos_request_device_id()
      and authorized = true
      and access_level = 'administrador'
  );
$$;

revoke all on function public.peluditos_request_device_id() from public;
revoke all on function public.peluditos_actor_authorized() from public;
revoke all on function public.peluditos_actor_admin() from public;
grant execute on function public.peluditos_request_device_id() to anon, authenticated;
grant execute on function public.peluditos_actor_authorized() to anon, authenticated;
grant execute on function public.peluditos_actor_admin() to anon, authenticated;

drop policy if exists peluditos_dispositivos_select_own_or_admin on public.peluditos_dispositivos;
create policy peluditos_dispositivos_select_own_or_admin
on public.peluditos_dispositivos for select to anon, authenticated
using (device_id = public.peluditos_request_device_id() or public.peluditos_actor_admin());

drop policy if exists peluditos_dispositivos_insert_own on public.peluditos_dispositivos;
create policy peluditos_dispositivos_insert_own
on public.peluditos_dispositivos for insert to anon, authenticated
with check (device_id = public.peluditos_request_device_id());

drop policy if exists peluditos_dispositivos_update_admin on public.peluditos_dispositivos;
create policy peluditos_dispositivos_update_admin
on public.peluditos_dispositivos for update to anon, authenticated
using (public.peluditos_actor_admin())
with check (public.peluditos_actor_admin());

drop policy if exists peluditos_dispositivos_update_own_last_seen on public.peluditos_dispositivos;
create policy peluditos_dispositivos_update_own_last_seen
on public.peluditos_dispositivos for update to anon, authenticated
using (device_id = public.peluditos_request_device_id())
with check (device_id = public.peluditos_request_device_id());

drop policy if exists peluditos_auditoria_insert_authorized on public.peluditos_auditoria;
create policy peluditos_auditoria_insert_authorized
on public.peluditos_auditoria for insert to anon, authenticated
with check (public.peluditos_actor_authorized() and device_identifier = public.peluditos_request_device_id());
