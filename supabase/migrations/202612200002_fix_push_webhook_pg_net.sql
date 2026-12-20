create or replace function public.peluditos_push_webhook() returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform net.http_post(
    url := 'https://gixfexkbblslkrksnazw.supabase.co/functions/v1/peluditos-push',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object(
      'type', TG_OP,
      'table', TG_TABLE_NAME,
      'schema', TG_TABLE_SCHEMA,
      'record', case when TG_OP = 'DELETE' then null else to_jsonb(NEW) end,
      'old_record', case when TG_OP = 'INSERT' then null else to_jsonb(OLD) end
    ),
    timeout_milliseconds := 1000
  );
  return coalesce(NEW, OLD);
end;
$$;

revoke all on function public.peluditos_push_webhook() from public;
