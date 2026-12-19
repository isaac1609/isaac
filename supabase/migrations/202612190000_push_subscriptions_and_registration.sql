create table if not exists public.peluditos_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  device_id text not null references public.peluditos_dispositivos(device_id) on delete cascade,
  endpoint text not null,
  subscription jsonb not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_success_at timestamptz,
  last_error text,
  active boolean not null default true,
  unique (device_id, endpoint)
);
create index if not exists peluditos_push_subscriptions_active_idx on public.peluditos_push_subscriptions(active, device_id);
alter table public.peluditos_push_subscriptions enable row level security;
revoke all on public.peluditos_push_subscriptions from anon, authenticated;
create or replace function public.registrar_suscripcion_push(p_device_id text, p_subscription jsonb, p_user_agent text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_device public.peluditos_dispositivos; v_endpoint text;
begin
  v_endpoint := nullif(trim(p_subscription->>'endpoint'), '');
  if nullif(trim(p_device_id), '') is null or v_endpoint is null then raise exception 'Faltan datos del dispositivo o endpoint'; end if;
  if not (p_subscription ? 'keys') then raise exception 'La suscripción Push no tiene claves'; end if;
  select * into v_device from public.peluditos_dispositivos where device_id = trim(p_device_id) limit 1;
  if not found or coalesce(v_device.authorized,false) is not true or lower(coalesce(v_device.access_level,'')) not in ('trabajador','administrador') then raise exception 'El dispositivo no está autorizado para recibir alertas'; end if;
  insert into public.peluditos_push_subscriptions(device_id,endpoint,subscription,user_agent,updated_at,active,last_error)
  values(trim(p_device_id),v_endpoint,p_subscription,nullif(trim(p_user_agent),''),now(),true,null)
  on conflict(device_id,endpoint) do update set subscription=excluded.subscription,user_agent=excluded.user_agent,updated_at=now(),active=true,last_error=null;
  return jsonb_build_object('ok',true,'device_id',trim(p_device_id),'endpoint',v_endpoint);
end;
$$;
revoke all on function public.registrar_suscripcion_push(text,jsonb,text) from public;
grant execute on function public.registrar_suscripcion_push(text,jsonb,text) to anon, authenticated;
create or replace function public.desactivar_suscripcion_push(p_device_id text, p_endpoint text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update public.peluditos_push_subscriptions set active=false,updated_at=now() where device_id=trim(p_device_id) and endpoint=trim(p_endpoint);
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function public.desactivar_suscripcion_push(text,text) from public;
grant execute on function public.desactivar_suscripcion_push(text,text) to anon, authenticated;
