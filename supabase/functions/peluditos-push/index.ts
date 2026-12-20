import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "npm:@supabase/supabase-js@2"
import { sendWebPush } from "https://raw.githubusercontent.com/ahffkdy51/edge-web-push/main/src/index.js"

type WebhookPayload = {
  type: 'INSERT' | 'UPDATE' | 'DELETE'
  table: string
  schema: string
  record: Record<string, unknown> | null
  old_record: Record<string, unknown> | null
}

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') || '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
)
const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') || ''
const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:peluditoss@example.com'
const webhookSecret = Deno.env.get('PUSH_WEBHOOK_SECRET') || ''

function errorTexto(error: unknown) {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  try { return JSON.stringify(error) } catch { return String(error) }
}

function texto(value: unknown, fallback = '') {
  return String(value ?? fallback).trim()
}
function citaTexto(cita: Record<string, unknown> | null) {
  if (!cita) return 'Sin detalle de cita'
  return `${texto(cita.mascota, 'Mascota')} · ${texto(cita.fecha, 'sin fecha')} ${texto(cita.hora, '')}`.trim()
}
function construirAviso(payload: WebhookPayload) {
  const record = payload.record || payload.old_record || {}
  const old = payload.old_record || {}
  if (payload.table === 'agenda_peluditos') {
    const estado = texto(record.estado).toLowerCase()
    if (payload.type === 'INSERT') return { title: 'Nueva cita agendada', body: `${citaTexto(record)} · Cliente: ${texto(record.cliente, 'sin nombre')}`, tag: `cita-nueva-${texto(record.id)}` }
    if (estado.includes('cancel')) return { title: 'Cita cancelada', body: `${citaTexto(record)} · ${texto(record.motivo_cancelacion, 'Sin motivo informado')}`, tag: `cita-cancelada-${texto(record.id)}` }
    return { title: 'Cita modificada', body: `${citaTexto(record)} · Cliente: ${texto(record.cliente, 'sin nombre')}`, tag: `cita-modificada-${texto(record.id)}-${texto(record.updated_at, Date.now())}` }
  }
  if (payload.table === 'peluditos_mensajes') {
    return { title: texto(record.title, 'Nuevo aviso de Peluditos Spa'), body: texto(record.body, 'Hay una nueva solicitud para revisar.'), tag: `mensaje-${texto(record.id, Date.now())}` }
  }
  if (payload.table === 'finanzas_ventas') {
    return { title: 'Actividad de ventas actualizada', body: `${texto(record.mascota, 'Mascota')} · ${texto(record.servicio, 'Servicio')} · Venta registrada`, tag: `venta-${texto(record.id, Date.now())}` }
  }
  return { title: 'Actualización de Peluditos Spa', body: 'Hay una novedad administrativa para revisar.', tag: `peluditos-${payload.table}-${Date.now()}` }
}

Deno.serve(async (request) => {
  try {
    if (webhookSecret && request.headers.get('x-push-webhook-secret') !== webhookSecret) return Response.json({ error: 'No autorizado' }, { status: 401 })
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') || ''
    if (!vapidPrivateKey || !vapidPublicKey) return Response.json({ ok: false, error: 'Faltan configurar las claves VAPID' }, { status: 503 })
    const payload = await request.json() as WebhookPayload
    const aviso = construirAviso(payload)
    const { data: suscripciones, error } = await supabase.from('peluditos_push_subscriptions').select('id,subscription').eq('active', true).limit(500)
    if (error) throw error
    const resultados = await Promise.allSettled((suscripciones || []).map(async (item) => {
      try {
        const resultado = await sendWebPush(item.subscription, { ...aviso, url: './index.html?preview-interno=1' }, { vapid: { publicKey: vapidPublicKey, privateKey: vapidPrivateKey, subject: vapidSubject }, ttl: 3600, urgency: 'high' })
        if (!resultado.ok) {
          const errorPush = new Error(`Push rechazado (${resultado.status}): ${resultado.body || resultado.error || 'sin detalle'}`)
          ;(errorPush as Error & { statusCode?: number }).statusCode = resultado.status
          throw errorPush
        }
        await supabase.from('peluditos_push_subscriptions').update({ last_success_at: new Date().toISOString(), last_error: null }).eq('id', item.id)
        return { id: item.id, ok: true }
      } catch (sendError) {
        const status = Number((sendError as { statusCode?: number })?.statusCode || 0)
        const detalle = errorTexto(sendError)
        if (status === 404 || status === 410) {
          await supabase.from('peluditos_push_subscriptions').update({ active: false, last_error: 'Suscripción expirada' }).eq('id', item.id)
        } else {
          await supabase.from('peluditos_push_subscriptions').update({ last_error: detalle }).eq('id', item.id)
        }
        return { id: item.id, ok: false, error: detalle }
      }
    }))
    return Response.json({ ok: true, aviso, enviadas: resultados.filter(item => item.status === 'fulfilled' && item.value.ok).length, total: resultados.length, resultados })
  } catch (error) {
    const detalle = errorTexto(error)
    console.error(detalle)
    return Response.json({ ok: false, error: detalle }, { status: 500 })
  }
})
