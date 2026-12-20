-- Agrega el rol propietario sin renombrar ni modificar los roles/dispositivos existentes.
-- propietario conserva los permisos equivalentes a administrador en la aplicación.

alter table public.peluditos_dispositivos
  drop constraint if exists peluditos_dispositivos_access_level_check;

alter table public.peluditos_dispositivos
  add constraint peluditos_dispositivos_access_level_check
  check (access_level in ('administrador', 'trabajador', 'solo lectura', 'propietario'));

alter table public.peluditos_auditoria
  drop constraint if exists peluditos_auditoria_access_level_check;

alter table public.peluditos_auditoria
  add constraint peluditos_auditoria_access_level_check
  check (access_level is null or access_level in ('administrador', 'trabajador', 'solo lectura', 'propietario'));

create or replace function public.peluditos_actor_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.peluditos_dispositivos
    where device_id = public.peluditos_request_device_id()
      and authorized = true
      and access_level in ('administrador', 'propietario')
  );
$$;

revoke all on function public.peluditos_actor_admin() from public;
grant execute on function public.peluditos_actor_admin() to anon, authenticated;
