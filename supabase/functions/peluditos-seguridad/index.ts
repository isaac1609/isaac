import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-device-id',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!;
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || anonKey;

function dbForDevice(id: string) {
  return createClient(supabaseUrl, anonKey, { auth: { persistSession: false }, global: { headers: { 'x-device-id': id } } });
}
function serviceDb() {
  return createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
}
function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}
function clean(value: unknown, max = 500) {
  return String(value ?? '').trim().slice(0, max);
}
function level(value: unknown) {
  const text = clean(value, 30).toLowerCase();
  return ['administrador', 'trabajador', 'solo lectura', 'propietario'].includes(text) ? text : 'solo lectura';
}
function isAdminLevel(value: unknown) {
  return ['administrador', 'propietario'].includes(clean(value, 30).toLowerCase());
}
function isWorkerOrAdmin(value: unknown) {
  const role = clean(value, 30).toLowerCase();
  return role === 'trabajador' || isAdminLevel(role);
}
function fechaLocalHoy() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
}
function fecha(value: unknown) {
  const text = clean(value, 30).split('T')[0];
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(text)) {
    const [year, month, day] = text.split('-');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  const parts = text.split('/');
  return parts.length === 3 && /^\d{4}$/.test(parts[2])
    ? `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
    : text;
}
function fechaValida(value: unknown) {
  const normalized = fecha(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return false;
  const [year, month, day] = normalized.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
function msg(row: any) {
  return {
    id: row.id,
    asunto: row.title,
    contenido: row.body,
    tipo: row.message_type,
    destino: row.target_type === 'dispositivo' ? 'device' : 'all',
    dispositivo_destino: row.target_device_id,
    creadoEn: row.created_at,
    fechaProgramada: row.scheduled_for,
    leido: Boolean(row.is_read)
  };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return response({ ok: false, error: 'Método no permitido' }, 405);

  try {
    const x = await req.json();
    const action = clean(x?.action);
    const deviceId = clean(x?.device_id);
    if (!deviceId) return response({ ok: false, error: 'Falta device_id' }, 400);

    const db = dbForDevice(deviceId);
    if (action === 'identify' || action === 'register') {
      const q = await db.from('peluditos_dispositivos')
        .select('id,device_id,device_name,access_level,authorized,first_seen_at,last_seen_at')
        .eq('device_id', deviceId).limit(1).maybeSingle();
      if (q.error) throw q.error;
      if (q.data) {
        const updated = await db.from('peluditos_dispositivos')
          .update({ last_seen_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq('id', q.data.id)
          .select('id,device_id,device_name,access_level,authorized,first_seen_at,last_seen_at').limit(1).maybeSingle();
        if (updated.error) throw updated.error;
        return response({ ok: true, device: updated.data || q.data });
      }
      if (action === 'identify') return response({ ok: true, device: null });
      const created = await db.from('peluditos_dispositivos').insert({
        device_id: deviceId,
        device_name: clean(x?.device_name, 120) || 'Dispositivo sin nombre',
        access_level: 'solo lectura',
        authorized: false,
        code_hash: clean(x?.code_hash, 300) || null,
        last_seen_at: new Date().toISOString()
      }).select('id,device_id,device_name,access_level,authorized,first_seen_at,last_seen_at').limit(1).maybeSingle();
      if (created.error) throw created.error;
      return response({ ok: true, device: created.data });
    }

    const authResult = await db.from('peluditos_dispositivos')
      .select('id,device_id,device_name,access_level,authorized')
      .eq('device_id', deviceId).limit(1).maybeSingle();
    if (authResult.error) throw authResult.error;
    if (!authResult.data?.authorized) return response({ ok: false, error: 'Dispositivo no autorizado' }, 403);
    const actor = authResult.data;
    const sd = serviceDb();

    if (action === 'services_list') {
      const q = await sd.from('finanzas_servicios')
        .select('id,tipo,nombre,precio,activo,created_at,updated_at')
        .eq('activo', true).order('tipo').order('nombre').limit(200);
      if (q.error) throw q.error;
      return response({ ok: true, services: q.data || [] });
    }

    if (['service_create', 'service_update', 'service_delete'].includes(action)) {
      if (!isAdminLevel(actor.access_level)) return response({ ok: false, error: 'Solo un administrador puede modificar la configuración de servicios' }, 403);
      const id = clean(x?.service_id, 80);
      if (action === 'service_create') {
        const tipo = clean(x?.tipo, 20), nombre = clean(x?.nombre, 100), precio = Number(x?.precio || 0);
        if (!['servicio', 'traslado', 'otros'].includes(tipo) || !nombre || !Number.isFinite(precio) || precio < 0) {
          return response({ ok: false, error: 'Tipo, nombre y precio son obligatorios' }, 400);
        }
        const q = await sd.from('finanzas_servicios').insert({ tipo, nombre, precio, activo: true })
          .select('id,tipo,nombre,precio,activo,created_at,updated_at').limit(1).maybeSingle();
        if (q.error) return response({ ok: false, error: q.error.message }, 500);
        return response({ ok: true, service: q.data });
      }
      if (!id) return response({ ok: false, error: 'Falta service_id' }, 400);
      if (action === 'service_delete') {
        const q = await sd.from('finanzas_servicios').update({ activo: false, updated_at: new Date().toISOString() }).eq('id', id);
        if (q.error) throw q.error;
        return response({ ok: true });
      }
      const tipo = clean(x?.tipo, 20), nombre = clean(x?.nombre, 100), precio = Number(x?.precio || 0);
      const q = await sd.from('finanzas_servicios').update({ tipo, nombre, precio, updated_at: new Date().toISOString() })
        .eq('id', id).select('id,tipo,nombre,precio,activo,created_at,updated_at').limit(1).maybeSingle();
      if (q.error) throw q.error;
      return response({ ok: true, service: q.data });
    }

    if (action === 'sale_create') {
      if (!isWorkerOrAdmin(actor.access_level)) return response({ ok: false, error: 'Solo un trabajador o administrador puede registrar ventas' }, 403);
      const citaId = clean(x?.cita_id, 160), citaFecha = fecha(x?.cita_fecha);
      const mascota = clean(x?.mascota, 120), servicio = clean(x?.servicio, 120);
      const traslado = clean(x?.traslado, 120), otros = clean(x?.otros_servicios, 120);
      const observacion = clean(x?.observacion, 500) || null, formaPago = clean(x?.forma_pago, 20);
      const montoFinal = Number(x?.monto_final);
      if (!citaId || !fechaValida(citaFecha) || !mascota || !servicio || !Number.isFinite(montoFinal) || montoFinal <= 0 || !['cuenta', 'efectivo'].includes(formaPago)) {
        return response({ ok: false, error: 'Los datos de la venta no son válidos. Revisa la cita, el servicio, el monto y la forma de pago.' }, 400);
      }
      const existentes = await sd.from('finanzas_ventas')
        .select('id,cita_id,cita_fecha,mascota,servicio,traslado,otros_servicios,monto,forma_pago,observacion,trabajador_device_id,trabajador_nombre,created_at')
        .eq('cita_id', citaId).limit(1).maybeSingle();
      if (existentes.error) throw existentes.error;
      if (existentes.data) return response({ ok: true, sale: existentes.data, duplicate: true });
      const catalogo = await sd.from('finanzas_servicios').select('tipo,nombre,precio,activo').eq('activo', true).limit(200);
      if (catalogo.error) throw catalogo.error;
      const buscar = (tipo: string, nombre: string) => nombre ? (catalogo.data || []).find((item: any) => item.tipo === tipo && item.nombre === nombre) : null;
      const itemServicio = buscar('servicio', servicio), itemTraslado = traslado ? buscar('traslado', traslado) : null, itemOtros = otros ? buscar('otros', otros) : null;
      if (!itemServicio || (traslado && !itemTraslado) || (otros && !itemOtros)) {
        return response({ ok: false, error: 'Uno de los servicios seleccionados ya no está activo. Actualiza la lista y vuelve a intentar.' }, 400);
      }
      const montoCatalogo = Number(itemServicio.precio || 0) + Number(itemTraslado?.precio || 0) + Number(itemOtros?.precio || 0);
      if (montoFinal > montoCatalogo) return response({ ok: false, error: 'El monto final supera el precio vigente del catálogo.' }, 400);
      if (montoFinal < montoCatalogo && !observacion) return response({ ok: false, error: 'Agrega una observación para justificar el descuento aplicado.' }, 400);
      const creado = await sd.from('finanzas_ventas').insert({
        cita_id: citaId, cita_fecha: citaFecha, mascota, servicio, traslado, otros_servicios: otros,
        monto: montoFinal, forma_pago: formaPago, observacion,
        trabajador_device_id: actor.id, trabajador_nombre: actor.device_name
      }).select('id,cita_id,cita_fecha,mascota,servicio,traslado,otros_servicios,monto,forma_pago,observacion,trabajador_device_id,trabajador_nombre,created_at').limit(1).maybeSingle();
      if (creado.error) throw creado.error;
      return response({ ok: true, sale: creado.data });
    }

    if (action === 'sales_list') {
      const q = await sd.from('finanzas_ventas')
        .select('id,cita_id,cita_fecha,mascota,servicio,traslado,otros_servicios,monto,forma_pago,observacion,trabajador_device_id,trabajador_nombre,created_at')
        .order('created_at', { ascending: false }).limit(200);
      if (q.error) throw q.error;
      return response({ ok: true, sales: q.data || [] });
    }

    if (action === 'movement_create') {
      if (!isWorkerOrAdmin(actor.access_level)) return response({ ok: false, error: 'Solo un trabajador o administrador puede registrar pagos y retiros' }, 403);
      const tipo = clean(x?.tipo, 30), origen = clean(x?.origen, 20), destino = clean(x?.destino, 20);
      const categoria = clean(x?.categoria, 40) || 'otro', beneficiario = clean(x?.beneficiario, 160) || null;
      const descripcion = clean(x?.descripcion, 500) || null, monto = Number(x?.monto), fechaMovimiento = fecha(x?.fecha_movimiento);
      const categorias = ['empleado', 'arriendo', 'servicios', 'insumos', 'retiro_personal', 'otro'];
      if (!['retiro', 'pago', 'transferencia'].includes(tipo) || !['efectivo', 'cuenta'].includes(origen)
          || !Number.isFinite(monto) || monto <= 0 || !fechaValida(fechaMovimiento) || !categorias.includes(categoria)) {
        return response({ ok: false, error: 'Los datos del movimiento no son válidos.' }, 400);
      }
      if (tipo === 'transferencia' && (!['efectivo', 'cuenta'].includes(destino) || destino === origen)) {
        return response({ ok: false, error: 'Para una transferencia selecciona dos cuentas distintas.' }, 400);
      }
      const q = await sd.rpc('peluditos_registrar_movimiento_finanzas', {
        p_tipo: tipo,
        p_origen: origen,
        p_destino: tipo === 'transferencia' ? destino : null,
        p_categoria: categoria,
        p_beneficiario: beneficiario,
        p_descripcion: descripcion,
        p_monto: monto,
        p_fecha: fechaMovimiento,
        p_device_id: actor.id,
        p_device_name: actor.device_name
      });
      if (q.error) return response({ ok: false, error: q.error.message }, 400);
      return response({ ok: true, movement: q.data });
    }

    if (action === 'movements_list') {
      const q = await sd.from('finanzas_movimientos')
        .select('id,tipo,origen,destino,categoria,beneficiario,descripcion,monto,fecha_movimiento,trabajador_device_id,trabajador_nombre,created_at')
        .order('fecha_movimiento', { ascending: false }).order('created_at', { ascending: false }).limit(500);
      if (q.error) throw q.error;
      return response({ ok: true, movements: q.data || [] });
    }

    if (action === 'credits_list') {
      if (!isAdminLevel(actor.access_level)) return response({ ok: false, error: 'Solo un administrador puede consultar créditos y vencimientos.' }, 403);
      const credits = await sd.from('finanzas_creditos')
        .select('id,name,category,principal_amount,installment_amount,total_installments,paid_installments,total_amount,paid_amount,due_weekday,first_due_date,pay_from,active,created_at')
        .eq('active', true).order('created_at', { ascending: false }).limit(200);
      if (credits.error) throw credits.error;
      const payments = await sd.from('finanzas_pagos_credito')
        .select('id,credit_id,installments_count,amount,payment_kind,payment_date,pay_from,device_name,created_at')
        .order('payment_date', { ascending: false }).order('created_at', { ascending: false }).limit(500);
      if (payments.error) throw payments.error;
      return response({ ok: true, credits: credits.data || [], payments: payments.data || [] });
    }

    if (action === 'credit_create') {
      if (!isAdminLevel(actor.access_level)) return response({ ok: false, error: 'Solo un administrador puede crear créditos o compromisos.' }, 403);
      const name = clean(x?.name, 160), category = clean(x?.category, 30) || 'credito';
      const principal = Number(x?.principal_amount), installment = Number(x?.installment_amount);
      const installments = Number(x?.total_installments), weekday = Number(x?.due_weekday);
      const firstDueDate = fecha(x?.first_due_date), payFrom = clean(x?.pay_from, 20);
      if (!name || !['credito', 'proveedor', 'servicios', 'otro'].includes(category)
          || !Number.isFinite(principal) || principal <= 0 || !Number.isFinite(installment) || installment <= 0
          || !Number.isInteger(installments) || installments < 1 || installments > 520
          || !Number.isInteger(weekday) || weekday < 0 || weekday > 6
          || !fechaValida(firstDueDate) || !['efectivo', 'cuenta'].includes(payFrom)) {
        return response({ ok: false, error: 'Los datos del compromiso no son válidos.' }, 400);
      }
      if (new Date(`${firstDueDate}T12:00:00Z`).getUTCDay() !== weekday) {
        return response({ ok: false, error: 'La fecha del primer vencimiento debe coincidir con el día elegido.' }, 400);
      }
      const created = await sd.from('finanzas_creditos').insert({
        name, category, principal_amount: principal, installment_amount: installment,
        total_installments: installments, due_weekday: weekday, first_due_date: firstDueDate,
        pay_from: payFrom, created_by_device_id: actor.id, created_by_name: actor.device_name
      }).select('id,name,category,principal_amount,installment_amount,total_installments,paid_installments,total_amount,paid_amount,due_weekday,first_due_date,pay_from,active,created_at').limit(1).maybeSingle();
      if (created.error) throw created.error;
      return response({ ok: true, credit: created.data });
    }

    if (action === 'credit_payment') {
      if (!isAdminLevel(actor.access_level)) return response({ ok: false, error: 'Solo un administrador puede registrar pagos de créditos.' }, 403);
      const creditId = clean(x?.credit_id, 80), installments = Number(x?.installments_count), isAdvance = x?.is_advance === true;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(creditId)
          || !Number.isInteger(installments) || installments < 1 || installments > 520) {
        return response({ ok: false, error: 'Los datos del pago no son válidos.' }, 400);
      }
      const payment = await sd.rpc('peluditos_registrar_pago_credito', {
        p_credit_id: creditId,
        p_installments_count: installments,
        p_is_advance: isAdvance,
        p_payment_date: fechaLocalHoy(),
        p_device_id: actor.id,
        p_device_name: actor.device_name
      });
      if (payment.error) return response({ ok: false, error: payment.error.message }, 400);
      return response({ ok: true, ...payment.data });
    }

    if (action === 'inventory_list') {
      const q = await sd.from('pelu_insumos')
        .select('id,nombre,cantidad_total,cantidad_actual,unidad,costo_total,costo_por_unidad,rendimiento_perros,usos_restantes,minimo_porcentaje,nota,activo,created_at,updated_at')
        .eq('activo', true).order('nombre').limit(200);
      if (q.error) throw q.error;
      return response({ ok: true, items: q.data || [] });
    }
    if (action === 'inventory_history') {
      const q = await sd.from('pelu_insumos_movimientos')
        .select('id,insumo_id,tipo,cantidad,detalle,device_id,cita_id,created_at')
        .order('created_at', { ascending: false }).limit(500);
      if (q.error) throw q.error;
      return response({ ok: true, movements: q.data || [] });
    }
    if (action === 'inventory_create') {
      if (!isWorkerOrAdmin(actor.access_level)) return response({ ok: false, error: 'Solo un trabajador o administrador puede registrar insumos' }, 403);
      const nombre = clean(x?.nombre, 120), unidad = clean(x?.unidad, 30) || 'unidades';
      const cantidad = Number(x?.cantidad || 0), costo = Number(x?.costo || 0);
      const rendimiento = Number(x?.rendimiento_perros || 0), minimo = Number(x?.minimo_porcentaje || 20);
      const nota = clean(x?.nota, 300) || null;
      if (!nombre || !Number.isFinite(cantidad) || cantidad <= 0 || !Number.isFinite(costo) || costo < 0
          || !Number.isInteger(rendimiento) || rendimiento <= 0 || !Number.isFinite(minimo) || minimo <= 0 || minimo >= 100) {
        return response({ ok: false, error: 'Los datos del insumo no son válidos' }, 400);
      }
      const item = await sd.from('pelu_insumos').insert({
        nombre, cantidad_total: cantidad, cantidad_actual: cantidad, unidad,
        costo_total: costo, rendimiento_perros: rendimiento, usos_restantes: rendimiento,
        minimo_porcentaje: minimo, nota, activo: true, updated_at: new Date().toISOString()
      }).select('id,nombre,cantidad_total,cantidad_actual,unidad,costo_total,costo_por_unidad,rendimiento_perros,usos_restantes,minimo_porcentaje,nota,activo,created_at,updated_at').limit(1).maybeSingle();
      if (item.error) throw item.error;
      const movement = await sd.from('pelu_insumos_movimientos').insert({
        insumo_id: item.data.id, tipo: 'entrada', cantidad,
        detalle: nota ? `Compra registrada · ${nota}` : 'Compra registrada', device_id: actor.id
      }).select('id,insumo_id,tipo,cantidad,detalle,device_id,cita_id,created_at').limit(1).maybeSingle();
      if (movement.error) throw movement.error;
      return response({ ok: true, item: item.data, movement: movement.data });
    }
    if (action === 'inventory_consume_appointment') {
      if (!isWorkerOrAdmin(actor.access_level)) return response({ ok: false, error: 'Permiso insuficiente' }, 403);
      const cita = clean(x?.cita_id, 160), perros = Number(x?.cantidad_perros || 1);
      if (!cita || !Number.isInteger(perros) || perros < 1) return response({ ok: false, error: 'La cita no es válida' }, 400);
      const old = await sd.from('pelu_insumos_movimientos').select('id').eq('cita_id', cita).eq('tipo', 'salida').limit(1);
      if (old.error) throw old.error;
      if (old.data?.length) return response({ ok: true, duplicate: true, consumed: [] });
      const items = await sd.from('pelu_insumos').select('id,nombre,cantidad_total,cantidad_actual,unidad,costo_total,costo_por_unidad,rendimiento_perros,usos_restantes,minimo_porcentaje,nota,activo,created_at,updated_at').eq('activo', true).limit(200);
      if (items.error) throw items.error;
      const consumed = [];
      for (const item of items.data || []) {
        const total = Number(item.cantidad_total || 0), rendimiento = Number(item.rendimiento_perros || 0), disponible = Number(item.cantidad_actual || 0);
        const cantidad = Math.min(disponible, total > 0 && rendimiento > 0 ? total / rendimiento * perros : 0);
        if (cantidad <= 0) continue;
        const actual = disponible - cantidad;
        const usos = Math.max(0, Math.floor(rendimiento * actual / Math.max(0.0001, total || 1)));
        const updated = await sd.from('pelu_insumos').update({ cantidad_actual: actual, usos_restantes: usos, updated_at: new Date().toISOString() })
          .eq('id', item.id).select('id,nombre,cantidad_total,cantidad_actual,unidad,costo_total,costo_por_unidad,rendimiento_perros,usos_restantes,minimo_porcentaje,nota,activo,created_at,updated_at').limit(1).maybeSingle();
        if (updated.error) throw updated.error;
        const movement = await sd.from('pelu_insumos_movimientos').insert({
          insumo_id: item.id, tipo: 'salida', cantidad,
          detalle: `Consumo automático por cita ${cita}`, device_id: actor.id, cita_id: cita
        }).select('id,insumo_id,tipo,cantidad,detalle,device_id,cita_id,created_at').limit(1).maybeSingle();
        if (movement.error) throw movement.error;
        consumed.push({ item: updated.data, movement: movement.data });
      }
      return response({ ok: true, duplicate: false, consumed });
    }

    if (action === 'list') {
      if (!isAdminLevel(actor.access_level)) return response({ ok: false, error: 'Permiso insuficiente' }, 403);
      const q = await db.from('peluditos_dispositivos')
        .select('id,device_id,device_name,access_level,authorized,first_seen_at,last_seen_at')
        .order('created_at', { ascending: false }).limit(100);
      if (q.error) throw q.error;
      return response({ ok: true, devices: q.data || [] });
    }
    if (action === 'update_device') {
      if (!isAdminLevel(actor.access_level)) return response({ ok: false, error: 'Permiso insuficiente' }, 403);
      const changes: any = { updated_at: new Date().toISOString() };
      if (typeof x?.authorized === 'boolean') changes.authorized = x.authorized;
      if (x?.access_level) changes.access_level = level(x.access_level);
      if (x?.device_name) changes.device_name = clean(x.device_name, 120);
      const q = await db.from('peluditos_dispositivos').update(changes).eq('id', clean(x?.target_id, 80))
        .select('id,device_id,device_name,access_level,authorized,first_seen_at,last_seen_at').limit(1).maybeSingle();
      if (q.error) throw q.error;
      return response({ ok: true, device: q.data });
    }
    if (action === 'messages_list') {
      const q = await db.from('peluditos_mensajes')
        .select('id,created_at,scheduled_for,message_type,target_type,target_role,target_device_id,sender_device_id,title,body,appointment_id,appointment_details,is_read,read_at')
        .order('created_at', { ascending: false }).limit(100);
      if (q.error) throw q.error;
      return response({ ok: true, messages: (q.data || []).map(msg) });
    }
    if (action === 'audit_list') {
      const q = await sd.from('peluditos_auditoria')
        .select('id,device_id,device_identifier,device_name,access_level,action,entity_type,entity_id,description,metadata,created_at')
        .order('created_at', { ascending: false }).limit(200);
      if (q.error) throw q.error;
      return response({ ok: true, audit: q.data || [] });
    }

    return response({ ok: false, error: 'Acción no válida' }, 400);
  } catch (error) {
    console.error(error);
    return response({ ok: false, error: String((error as any)?.message || 'Error interno de seguridad') }, 500);
  }
});
