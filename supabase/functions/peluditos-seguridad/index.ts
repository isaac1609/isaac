import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!;
function dbForDevice(deviceIdentifier: string) {
  return createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false },
    global: { headers: { 'x-device-id': deviceIdentifier } },
  });
}

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function clean(value: unknown, max = 500) {
  return String(value ?? '').trim().slice(0, max);
}

function level(value: unknown) {
  const valueText = clean(value, 30).toLowerCase();
  return ['administrador', 'trabajador', 'solo lectura'].includes(valueText) ? valueText : 'solo lectura';
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return response({ ok: false, error: 'Método no permitido' }, 405);

  try {
    const input = await request.json();
    const action = clean(input?.action, 30);
    const deviceIdentifier = clean(input?.device_id, 160);
    if (!deviceIdentifier) return response({ ok: false, error: 'Falta device_id' }, 400);
    const admin = dbForDevice(deviceIdentifier);

    if (action === 'identify' || action === 'register') {
      const { data: existing, error: findError } = await admin
        .from('peluditos_dispositivos')
        .select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at')
        .eq('device_id', deviceIdentifier)
        .limit(1)
        .maybeSingle();
      if (findError) throw findError;

      if (existing) {
        const { data: updated, error: updateError } = await admin
          .from('peluditos_dispositivos')
          .update({ last_seen_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq('id', existing.id)
          .select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at')
          .limit(1)
          .maybeSingle();
        if (updateError) throw updateError;
        return response({ ok: true, device: updated ?? existing });
      }

      if (action === 'identify') return response({ ok: true, device: null });

      const requestedName = clean(input?.device_name, 120) || 'Dispositivo sin nombre';
      const { data: created, error: createError } = await admin
        .from('peluditos_dispositivos')
        .insert({
          device_id: deviceIdentifier,
          device_name: requestedName,
          access_level: 'solo lectura',
          authorized: false,
          code_hash: clean(input?.code_hash, 300) || null,
          last_seen_at: new Date().toISOString(),
        })
        .select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at')
        .limit(1)
        .maybeSingle();
      if (createError) throw createError;
      return response({ ok: true, device: created });
    }

    if (action === 'update_device' || action === 'audit' || action === 'list') {
      const { data: actor, error: actorError } = await admin
        .from('peluditos_dispositivos')
        .select('id, device_id, device_name, access_level, authorized')
        .eq('device_id', deviceIdentifier)
        .limit(1)
        .maybeSingle();
      if (actorError) throw actorError;
      if (!actor?.authorized) return response({ ok: false, error: 'Dispositivo no autorizado' }, 403);

      if (action === 'update_device') {
        if (actor.access_level !== 'administrador') return response({ ok: false, error: 'Permiso insuficiente' }, 403);
        const targetId = clean(input?.target_id, 80);
        if (!targetId) return response({ ok: false, error: 'Falta target_id' }, 400);
        const changes: Record<string, unknown> = {};
        if (typeof input?.authorized === 'boolean') changes.authorized = input.authorized;
        if (input?.access_level) changes.access_level = level(input.access_level);
        if (input?.device_name) changes.device_name = clean(input.device_name, 120);
        changes.updated_at = new Date().toISOString();
        const { data: updated, error: updateError } = await admin
          .from('peluditos_dispositivos')
          .update(changes)
          .eq('id', targetId)
          .select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at')
          .limit(1)
          .maybeSingle();
        if (updateError) throw updateError;
        if (!updated) return response({ ok: false, error: 'Dispositivo no encontrado' }, 404);
        return response({ ok: true, device: updated });
      }

      if (action === 'list') {
        if (actor.access_level !== 'administrador') return response({ ok: false, error: 'Permiso insuficiente' }, 403);
        const { data, error } = await admin
          .from('peluditos_dispositivos')
          .select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at')
          .order('created_at', { ascending: false })
          .limit(100);
        if (error) throw error;
        return response({ ok: true, devices: data ?? [] });
      }

      const device = input?.device || {};
      const { error } = await admin.from('peluditos_auditoria').insert({
        device_id: clean(device.id, 80) || null,
        device_identifier: deviceIdentifier,
        device_name: clean(device.device_name, 120) || null,
        access_level: level(device.access_level),
        action: clean(input?.event?.action, 60) || 'editar',
        entity_type: clean(input?.event?.entity_type, 60) || 'agenda',
        entity_id: clean(input?.event?.entity_id, 160) || null,
        description: clean(input?.event?.description, 500) || null,
        metadata: typeof input?.event?.metadata === 'object' && input.event.metadata !== null ? input.event.metadata : {},
      });
      if (error) throw error;
      return response({ ok: true });
    }

    return response({ ok: false, error: 'Acción no válida' }, 400);
  } catch (error) {
    console.error('peluditos-seguridad:', error);
    return response({ ok: false, error: 'Error interno de seguridad' }, 500);
  }
});
