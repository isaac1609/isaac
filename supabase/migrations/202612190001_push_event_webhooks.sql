create or replace function public.peluditos_push_webhook() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform supabase_functions.http_request(
    'https://gixfexkbblslkrksnazw.supabase.co/functions/v1/peluditos-push',
    'POST',
    '{"Content-Type":"application/json"}'::jsonb,
    jsonb_build_object('type', TG_OP, 'table', TG_TABLE_NAME, 'schema', TG_TABLE_SCHEMA, 'record', case when TG_OP = 'DELETE' then null else to_jsonb(NEW) end, 'old_record', case when TG_OP = 'INSERT' then null else to_jsonb(OLD) end)::text,
    '1000'
  );
  return coalesce(NEW, OLD);
end;
$$;
revoke all on function public.peluditos_push_webhook() from public;
drop trigger if exists peluditos_push_agenda_webhook on public.agenda_peluditos;
create trigger peluditos_push_agenda_webhook after insert or update on public.agenda_peluditos for each row execute function public.peluditos_push_webhook();
drop trigger if exists peluditos_push_mensajes_webhook on public.peluditos_mensajes;
create trigger peluditos_push_mensajes_webhook after insert on public.peluditos_mensajes for each row execute function public.peluditos_push_webhook();
drop trigger if exists peluditos_push_ventas_webhook on public.finanzas_ventas;
create trigger peluditos_push_ventas_webhook after insert or update on public.finanzas_ventas for each row execute function public.peluditos_push_webhook();
