import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-device-id',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!;
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || anonKey;
function dbForDevice(deviceIdentifier: string) {
  return createClient(supabaseUrl, anonKey, { auth: { persistSession: false }, global: { headers: { 'x-device-id': deviceIdentifier } } });
}
function serviceDb() { return createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } }); }
function response(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }); }
function clean(value: unknown, max = 500) { return String(value ?? '').trim().slice(0, max); }
function level(value: unknown) { const text = clean(value, 30).toLowerCase(); return ['administrador', 'trabajador', 'solo lectura'].includes(text) ? text : 'solo lectura'; }
function messageFromRow(row: Record<string, unknown>) {
  return {
    id: row.id,
    asunto: row.title,
    contenido: row.body,
    tipo: row.message_type,
    destino: row.target_type === 'dispositivo' ? 'device' : 'all',
    dispositivo_destino: row.target_device_id,
    creadoEn: row.created_at,
    fechaProgramada: row.scheduled_for,
    leido: Boolean(row.is_read),
  };
}
function fechaLocalHoy() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date()); }
function normalizarFechaAgenda(value: unknown) {
  const text = clean(value, 30).split('T')[0];
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(text)) {
    const [year, month, day] = text.split('-');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  const parts = text.split('/');
  if (parts.length === 3 && /^\d{4}$/.test(parts[2])) return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  return text;
}

async function guardarResumenDiario(db: ReturnType<typeof serviceDb>, fecha: string, title: string, body: string, appointmentId: string, senderDeviceId: string) {
  for (const role of ['administrador', 'trabajador']) {
    const { data: existing, error: findError } = await db.from('peluditos_mensajes')
      .select('id').eq('scheduled_for', fecha).eq('message_type', 'agenda_diaria').eq('target_role', role).limit(1).maybeSingle();
    if (findError) throw findError;
    const values = {
      scheduled_for: fecha, message_type: 'agenda_diaria', target_type: 'rol', target_role: role,
      target_device_id: null, sender_device_id: senderDeviceId, title, body, appointment_id: appointmentId,
      appointment_details: { generated_by: 'daily_scheduler', date: fecha }, is_read: false, read_at: null,
    };
    if (existing?.id) {
      const { error } = await db.from('peluditos_mensajes').update(values).eq('id', existing.id);
      if (error) throw error;
    } else {
      const { error } = await db.from('peluditos_mensajes').insert(values);
      if (error) throw error;
    }
  }
}

function citaParaTexto(cita: Record<string, unknown>) {
  return [
    `Cliente: ${clean(cita.cliente || cita.nombre_cliente || cita.nombre, 180) || 'Sin nombre'}`,
    `Teléfono: ${clean(cita.telefono || cita.fono || cita.numero_telefono, 80) || 'No registrado'}`,
    `Mascota: ${clean(cita.mascota || cita.nombre_mascota, 120) || 'Sin nombre'}`,
    `Fecha y hora: ${clean(cita.fecha, 30)} ${clean(cita.hora, 20)}`.trim(),
    `Modalidad: ${clean(cita.modalidad || cita.tipo_atencion || cita.traslado, 120) || 'No indicada'}`,
    `Observaciones: ${clean(cita.observaciones || cita.obs || cita['obs peluquero'], 500) || 'Sin observaciones'}`,
  ].join('\n');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return response({ ok: false, error: 'Método no permitido' }, 405);
  try {
    const input = await request.json();
    const action = clean(input?.action, 40);
    const deviceIdentifier = clean(input?.device_id, 160);

    if (action === 'prepare_daily_messages') {
      const db = serviceDb();
      const fecha = clean(input?.date, 10) || fechaLocalHoy();
      const { data: existing } = await db.from('peluditos_mensajes').select('id').eq('scheduled_for', fecha).eq('message_type', 'agenda_diaria').limit(1).maybeSingle();
      if (existing?.id && input?.force !== true) return response({ ok: true, prepared: false, reason: 'already_prepared', date: fecha });
      const { data: devices, error: devicesError } = await db.from('peluditos_dispositivos').select('id, device_id').eq('access_level', 'administrador').eq('authorized', true).order('created_at', { ascending: true }).limit(1);
      if (devicesError) throw devicesError;
      const senderDeviceId = devices?.[0]?.id;
      if (!senderDeviceId) return response({ ok: false, error: 'No hay administrador autorizado para preparar el mensaje' }, 409);
      let appointments = Array.isArray(input?.appointments) ? input.appointments : [];
      // El payload puede incluir solo la cita seleccionada en pantalla. La
      // agenda remota es la fuente de verdad para incluir todas las del día.
      try {
        const agendaResponse = await fetch('https://sheetdb.io/api/v1/ax90cxjeqm0v4', { cache: 'no-store' });
        if (!agendaResponse.ok) throw new Error(`No se pudo consultar la agenda (${agendaResponse.status})`);
        const agenda = await agendaResponse.json();
        if (Array.isArray(agenda)) {
          appointments = agenda.filter((cita: Record<string, unknown>) => normalizarFechaAgenda(cita.fecha) === fecha);
        }
      } catch (error) {
        // Conserva el payload recibido como respaldo si la fuente externa falla.
        console.warn('No se pudo actualizar la agenda completa:', error);
      }
      appointments.sort((a: Record<string, unknown>, b: Record<string, unknown>) => clean(a.hora, 20).localeCompare(clean(b.hora, 20)));
      const title = clean(input?.title, 180) || `Agenda del día ${fecha}`;
      const body = clean(input?.body, 8000) || (appointments.length === 0
        ? 'No hay citas programadas para hoy.'
        : [`Citas para hoy: ${appointments.length}`, '', ...appointments.map(citaParaTexto).flatMap((texto: string, indice: number) => [`${indice + 1}.`, texto, ''])].join('\n'));
      await guardarResumenDiario(db, fecha, title, body, `agenda-${fecha}`, senderDeviceId);
      return response({ ok: true, prepared: true, date: fecha, appointments: appointments.length });
    }

    if (!deviceIdentifier) return response({ ok: false, error: 'Falta device_id' }, 400);
    const db = dbForDevice(deviceIdentifier);
    if (action === 'identify' || action === 'register') {
      const { data: existing, error: findError } = await db.from('peluditos_dispositivos').select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at').eq('device_id', deviceIdentifier).limit(1).maybeSingle();
      if (findError) throw findError;
      if (existing) {
        const { data: updated, error } = await db.from('peluditos_dispositivos').update({ last_seen_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', existing.id).select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at').limit(1).maybeSingle();
        if (error) throw error;
        return response({ ok: true, device: updated ?? existing });
      }
      if (action === 'identify') return response({ ok: true, device: null });
      const { data: created, error } = await db.from('peluditos_dispositivos').insert({ device_id: deviceIdentifier, device_name: clean(input?.device_name, 120) || 'Dispositivo sin nombre', access_level: 'solo lectura', authorized: false, code_hash: clean(input?.code_hash, 300) || null, last_seen_at: new Date().toISOString() }).select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at').limit(1).maybeSingle();
      if (error) throw error;
      return response({ ok: true, device: created });
    }

    const { data: actor, error: actorError } = await db.from('peluditos_dispositivos').select('id, device_id, device_name, access_level, authorized').eq('device_id', deviceIdentifier).limit(1).maybeSingle();
    if (actorError) throw actorError;
    if (!actor?.authorized) return response({ ok: false, error: 'Dispositivo no autorizado' }, 403);

    if (action === 'services_list') {
      const finanzasDb = serviceDb();
      const { data, error } = await finanzasDb.from('finanzas_servicios').select('id, tipo, nombre, activo, created_at, updated_at').eq('activo', true).order('tipo', { ascending: true }).order('nombre', { ascending: true }).limit(200);
      if (error) throw error;
      return response({ ok: true, services: data ?? [] });
    }
    if (action === 'service_create' || action === 'service_update' || action === 'service_delete') {
      if (actor.access_level !== 'administrador') return response({ ok: false, error: 'Solo un administrador puede modificar la configuración de servicios' }, 403);
      const finanzasDb = serviceDb();
      if (action === 'service_create') {
        const tipo = clean(input?.tipo, 20), nombre = clean(input?.nombre, 100);
        if (!['servicio', 'traslado', 'otros'].includes(tipo) || !nombre) return response({ ok: false, error: 'Tipo y nombre son obligatorios' }, 400);
        const { data, error } = await finanzasDb.from('finanzas_servicios').insert({ tipo, nombre, activo: true }).select('id, tipo, nombre, activo, created_at, updated_at').limit(1).maybeSingle();
        if (error) return response({ ok: false, error: error.code === '23505' ? 'Ese servicio ya existe' : error.message }, error.code === '23505' ? 409 : 500);
        return response({ ok: true, service: data });
      }
      const serviceId = clean(input?.service_id, 80);
      if (!serviceId) return response({ ok: false, error: 'Falta service_id' }, 400);
      if (action === 'service_delete') {
        const { error } = await finanzasDb.from('finanzas_servicios').update({ activo: false, updated_at: new Date().toISOString() }).eq('id', serviceId);
        if (error) throw error;
        return response({ ok: true });
      }
      const tipo = clean(input?.tipo, 20), nombre = clean(input?.nombre, 100);
      if (!['servicio', 'traslado', 'otros'].includes(tipo) || !nombre) return response({ ok: false, error: 'Tipo y nombre son obligatorios' }, 400);
      const { data, error } = await finanzasDb.from('finanzas_servicios').update({ tipo, nombre, updated_at: new Date().toISOString() }).eq('id', serviceId).select('id, tipo, nombre, activo, created_at, updated_at').limit(1).maybeSingle();
      if (error) return response({ ok: false, error: error.code === '23505' ? 'Ese servicio ya existe' : error.message }, error.code === '23505' ? 409 : 500);
      return response({ ok: true, service: data });
    }
    if (action === 'sales_list') {
      const finanzasDb = serviceDb();
      const { data, error } = await finanzasDb.from('finanzas_ventas').select('id, cita_id, cita_fecha, mascota, servicio, traslado, otros_servicios, monto, forma_pago, trabajador_device_id, trabajador_nombre, created_at').order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      return response({ ok: true, sales: data ?? [] });
    }
    if (action === 'sale_create') {
      if (!['trabajador', 'administrador'].includes(actor.access_level)) return response({ ok: false, error: 'Solo un trabajador o administrador puede registrar ventas' }, 403);
      const servicio = clean(input?.servicio, 100), formaPago = clean(input?.forma_pago, 20), monto = Number(input?.monto || 0);
      if (!servicio || !['cuenta', 'efectivo'].includes(formaPago) || !Number.isFinite(monto) || monto <= 0) return response({ ok: false, error: 'Servicio, monto y forma de pago son obligatorios' }, 400);
      const finanzasDb = serviceDb();
      const { data, error } = await finanzasDb.from('finanzas_ventas').insert({
        cita_id: clean(input?.cita_id, 120) || null,
        cita_fecha: normalizarFechaAgenda(input?.cita_fecha) || null,
        mascota: clean(input?.mascota, 120) || null,
        servicio,
        traslado: clean(input?.traslado, 100) || null,
        otros_servicios: clean(input?.otros_servicios, 100) || null,
        monto,
        forma_pago: formaPago,
        trabajador_device_id: actor.id,
        trabajador_nombre: clean(actor.device_name, 120) || null,
      }).select('id, cita_id, cita_fecha, mascota, servicio, traslado, otros_servicios, monto, forma_pago, trabajador_device_id, trabajador_nombre, created_at').limit(1).maybeSingle();
      if (error) throw error;
      return response({ ok: true, sale: data });
    }

    if (action === 'update_device') {
      if (actor.access_level !== 'administrador') return response({ ok: false, error: 'Permiso insuficiente' }, 403);
      const changes: Record<string, unknown> = {};
      if (typeof input?.authorized === 'boolean') changes.authorized = input.authorized;
      if (input?.access_level) changes.access_level = level(input.access_level);
      if (input?.device_name) changes.device_name = clean(input.device_name, 120);
      changes.updated_at = new Date().toISOString();
      const { data, error } = await db.from('peluditos_dispositivos').update(changes).eq('id', clean(input?.target_id, 80)).select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at').limit(1).maybeSingle();
      if (error) throw error;
      if (!data) return response({ ok: false, error: 'Dispositivo no encontrado' }, 404);
      return response({ ok: true, device: data });
    }
    if (action === 'list') {
      if (actor.access_level !== 'administrador') return response({ ok: false, error: 'Permiso insuficiente' }, 403);
      const { data, error } = await db.from('peluditos_dispositivos').select('id, device_id, device_name, access_level, authorized, first_seen_at, last_seen_at').order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return response({ ok: true, devices: data ?? [] });
    }
    if (action === 'messages_list') {
      const { data, error } = await db.from('peluditos_mensajes').select('id, created_at, scheduled_for, message_type, target_type, target_role, target_device_id, sender_device_id, title, body, appointment_id, appointment_details, is_read, read_at').order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return response({ ok: true, messages: (data ?? []).map(messageFromRow) });
    }
    if (action === 'messages_cleanup') {
      const limite = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { error } = await db.from('peluditos_mensajes')
        .delete()
        .or(`is_read.eq.true,created_at.lt.${limite}`);
      if (error) throw error;
      return response({ ok: true });
    }
    if (action === 'audit_list') {
      if (actor.access_level !== 'administrador') return response({ ok: false, error: 'Permiso insuficiente' }, 403);
      const auditDb = serviceDb();
      const { data, error } = await auditDb.from('peluditos_auditoria')
        .select('id, device_id, device_identifier, device_name, access_level, action, entity_type, entity_id, description, metadata, created_at')
        .order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      return response({ ok: true, audit: data ?? [] });
    }
    if (action === 'message_read') {
      const { data, error } = await db.from('peluditos_mensajes').update({ is_read: true, read_at: new Date().toISOString() }).eq('id', Number(input?.message_id)).select('id').limit(1).maybeSingle();
      if (error) throw error;
      return response({ ok: true, message: data });
    }
    if (action === 'message_create') {
      if (actor.access_level !== 'administrador') return response({ ok: false, error: 'Permiso insuficiente' }, 403);
      const title = clean(input?.subject, 120), body = clean(input?.content, 8000);
      if (!title || !body) return response({ ok: false, error: 'Asunto y contenido son obligatorios' }, 400);
      const direct = input?.target_type === 'device';
      let targetDeviceId = null;
      if (direct) {
        const { data: target, error } = await db.from('peluditos_dispositivos').select('id').eq('device_id', clean(input?.target_device_identifier, 160)).limit(1).maybeSingle();
        if (error) throw error;
        if (!target) return response({ ok: false, error: 'Dispositivo destinatario no encontrado' }, 404);
        targetDeviceId = target.id;
      }
      const targets = direct ? [null] : ['administrador', 'trabajador'];
      const rows = targets.map(targetRole => ({ scheduled_for: fechaLocalHoy(), message_type: 'directo', target_type: direct ? 'dispositivo' : 'rol', target_role: targetRole, target_device_id: targetDeviceId, sender_device_id: actor.id, title, body, appointment_id: null, appointment_details: {}, is_read: false }));
      const { data, error } = await db.from('peluditos_mensajes').insert(rows).select('id, created_at, scheduled_for, message_type, target_type, target_role, target_device_id, sender_device_id, title, body, appointment_id, appointment_details, is_read, read_at').limit(10);
      if (error) throw error;
      return response({ ok: true, message: messageFromRow((data ?? [])[0]) });
    }
    if (action === 'audit') {
      const device = input?.device || {};
      const { error } = await db.from('peluditos_auditoria').insert({ device_id: clean(device.id, 80) || null, device_identifier: deviceIdentifier, device_name: clean(device.device_name, 120) || null, access_level: level(device.access_level), action: clean(input?.event?.action, 60) || 'editar', entity_type: clean(input?.event?.entity_type, 60) || 'agenda', entity_id: clean(input?.event?.entity_id, 160) || null, description: clean(input?.event?.description, 500) || null, metadata: typeof input?.event?.metadata === 'object' && input.event.metadata !== null ? input.event.metadata : {} });
      if (error) throw error;
      return response({ ok: true });
    }
    return response({ ok: false, error: 'Acción no válida' }, 400);
  } catch (error) {
    console.error('peluditos-seguridad:', error);
    return response({ ok: false, error: 'Error interno de seguridad' }, 500);
  }
});
