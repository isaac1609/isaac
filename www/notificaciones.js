// =====================================================
// SERVICIO DE NOTIFICACIONES LOCALES - Peluditos Spa
// =====================================================
// Proporciona notificaciones locales usando Capacitor
// No requiere servidor externo para funcionar
// =====================================================

class NotificadorPeluditos {

  constructor() {
    this.LocalNotifications = null;
    this.inicializado = false;
  }

  // --- Inicialización ---
  async inicializar() {
    if (this.inicializado) return true;
    
    try {
      // Verificar si estamos en un entorno con Capacitor
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) {
        this.LocalNotifications = window.Capacitor.Plugins.LocalNotifications;
      } else {
        console.warn('Capacitor LocalNotifications no disponible en este entorno');
        return false;
      }
      
      // Solicitar permisos
      const permission = await this.LocalNotifications.requestPermissions();
      if (permission.display !== 'granted') {
        console.warn('Notificaciones locales: permisos denegados por el usuario');
      }
      
      // Registrar listener para cuando se toca una notificación
      this.LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
        console.log('Notificación abierta:', notification);
      });

      this.inicializado = true;
      console.log('Sistema de notificaciones locales listo ✅');
      return true;
    } catch (e) {
      console.error('Error al inicializar sistema de notificaciones:', e);
      return false;
    }
  }

  // --- Reprogramación Completa ---
  async reprogramarTodo(citas) {
    const ok = await this.inicializar();
    if (!ok) return;
    
    await this.cancelarTodas();
    await this.programarNotificacionesDia(citas);
    console.log('Calendario de notificaciones actualizado.');
  }

  // --- Notificación: Resumen diario (8:00 AM) ---
  async notificarResumenDiario(citasDelDia) {
    if (!this.inicializado) await this.inicializar();
    if (!this.LocalNotifications) return;

    const hoy = new Date();
    hoy.setHours(8, 0, 0, 0);
    if (hoy < new Date()) hoy.setDate(hoy.getDate() + 1);

    const nombres = citasDelDia.map(c => `${c.mascota} (${c.hora})`).join(', ');

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ 🐾 Peluditos del Día: ${citasDelDia.length}`,
        body: `Hoy tienes ${citasDelDia.length} perrito(s): ${nombres}`,
        id: this._generarId('resumen-diario-' + hoy.toISOString().split('T')[0]),
        schedule: { at: hoy },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Llega perrito en 24 horas ---
  async notificarLlegada24h(cita) {
    if (!this.inicializado) await this.inicializar();
    if (!this.LocalNotifications) return;
    
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaNotificacion = new Date(horaCita.getTime() - 24 * 60 * 60000);

    if (horaNotificacion <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ 📅 Cita mañana: ${cita.mascota}`,
        body: `Recordatorio: Cita a las ${cita.hora} para ${cita.mascota}.`,
        id: this._generarIdCita(cita.id, 24),
        schedule: { at: horaNotificacion },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Llega perrito en 1 hora ---
  async notificarLlegada1h(cita) {
    if (!this.inicializado) await this.inicializar();
    if (!this.LocalNotifications) return;
    
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaNotificacion = new Date(horaCita.getTime() - 60 * 60000);

    if (horaNotificacion <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ 🐕 ${cita.mascota} en 1 hora`,
        body: `Cita a las ${cita.hora} - Cliente: ${cita.cliente}`,
        id: this._generarIdCita(cita.id, 1),
        schedule: { at: horaNotificacion },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Llega perrito en 20 minutos ---
  async notificarLlegada20Min(cita) {
    if (!this.inicializado) await this.inicializar();
    if (!this.LocalNotifications) return;
    
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaNotificacion = new Date(horaCita.getTime() - 20 * 60000);

    if (horaNotificacion <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ 🐕 ${cita.mascota} en 20 min`,
        body: `Cita a las ${cita.hora} - Cliente: ${cita.cliente}`,
        id: this._generarIdCita(cita.id, 20),
        schedule: { at: horaNotificacion },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Alerta: No se inició el servicio (15 min después) ---
  async notificarRetrasoInicio(cita) {
    if (!this.inicializado) await this.inicializar();
    if (!this.LocalNotifications) return;

    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaAlerta = new Date(horaCita.getTime() + 15 * 60000);

    if (horaAlerta <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ ⚠️ Retraso: ${cita.mascota}`,
        body: `Han pasado 15 min y el servicio de ${cita.mascota} no ha iniciado.`,
        id: this._generarIdCita(cita.id, 15),
        schedule: { at: horaAlerta },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Hora de terminación sugerida (2 horas después de inicio) ---
  async notificarTerminacionPerrito(cita) {
    if (!this.inicializado) await this.inicializar();
    if (!this.LocalNotifications) return;
    
    const horaInicio = cita.hora_inicio ? new Date(cita.hora_inicio) : this._parsearHoraCita(cita.fecha, cita.hora);
    const horaFin = new Date(horaInicio.getTime() + 2 * 60 * 60000);

    if (horaFin <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ ⏰ Terminar ${cita.mascota}`,
        body: `¡Ya pasaron 2 horas! Revisa si terminaste el servicio de ${cita.mascota}`,
        id: this._generarId('terminacion-' + cita.id),
        schedule: { at: horaFin },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Cancelar todas ---
  async cancelarTodas() {
    if (!this.inicializado) await this.inicializar();
    if (this.LocalNotifications) {
      await this.LocalNotifications.cancelAll();
    }
  }

  // --- Programar notificaciones para una cita específica ---
  async programarNotificacionCita(cita) {
    if (cita.estado === 'cancelado' || cita.bloqueado === 'Sí') {
      await this.cancelarNotificacionesCita(cita.id);
      return;
    }

    await this.cancelarNotificacionesCita(cita.id);

    // Programar recordatorios
    await this.notificarLlegada24h(cita);
    await this.notificarLlegada1h(cita);
    await this.notificarLlegada20Min(cita);
    
    if (cita.estado === 'pendiente') {
      await this.notificarRetrasoInicio(cita);
    } else if (cita.estado === 'en-proceso') {
      await this.notificarTerminacionPerrito(cita);
    }
  }

  // --- Programar para todas las citas del día ---
  async programarNotificacionesDia(citas) {
    const hoy = new Date().toISOString().split('T')[0];
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    const mananaStr = manana.toISOString().split('T')[0];

    const citasHoy = citas.filter(c => c.fecha === hoy && c.bloqueado !== 'Sí' && c.estado !== 'cancelado');
    const citasManana = citas.filter(c => c.fecha === mananaStr && c.bloqueado !== 'Sí' && c.estado !== 'cancelado');

    if (citasHoy.length > 0) {
      await this.notificarResumenDiario(citasHoy);
    }

    for (const cita of citasHoy) {
      await this.programarNotificacionCita(cita);
    }
    
    for (const cita of citasManana) {
      if (cita.estado === 'pendiente') {
        await this.notificarLlegada24h(cita);
      }
    }
  }

  // --- Cancelar notificaciones de una cita específica ---
  async cancelarNotificacionesCita(citaId) {
    if (!this.inicializado) await this.inicializar();
    if (!this.LocalNotifications) return;

    const ids = [
      this._generarIdCita(citaId, 24),
      this._generarIdCita(citaId, 1),
      this._generarIdCita(citaId, 20),
      this._generarIdCita(citaId, 15),
      this._generarId('terminacion-' + citaId),
      this._generarId('foto-' + citaId)
    ];
    
    try {
      await this.LocalNotifications.cancel({ notifications: ids.map(id => ({ id })) });
    } catch (e) {
      // Ignorar errores al cancelar si no existen
    }
  }

  // --- Helpers ---
  _generarId(prefijo) {
    let hash = 0;
    for (let i = 0; i < prefijo.length; i++) {
      hash = ((hash << 5) - hash) + prefijo.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  _generarIdCita(citaId, recordatorio) {
    return this._generarId(`cita-${citaId}-${recordatorio}`);
  }

  _parsearHoraCita(fecha, hora) {
    try {
      return new Date(fecha + 'T' + hora + ':00');
    } catch (e) {
      return new Date();
    }
  }
}

// Instancia global
window.notificador = new NotificadorPeluditos();
