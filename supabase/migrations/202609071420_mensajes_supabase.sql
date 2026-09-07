-- La tabla peluditos_mensajes ya existe en el proyecto Supabase.
-- Esta migración conserva su modelo actual, agrega índices seguros y deja
-- documentado el contrato utilizado por la app y la preparación diaria.
create index if not exists peluditos_mensajes_scheduled_role_idx
  on public.peluditos_mensajes (scheduled_for, message_type, target_role);
create index if not exists peluditos_mensajes_target_device_idx
  on public.peluditos_mensajes (target_device_id)
  where target_device_id is not null;
create index if not exists peluditos_mensajes_created_at_idx
  on public.peluditos_mensajes (created_at desc);
