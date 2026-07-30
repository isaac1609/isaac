// =====================================================
// SERVICIO DE NOTIFICACIONES LOCALES Y PUSH - Peluditos Spa
// =====================================================
// Proporciona notificaciones locales y soporte para Firebase Cloud Messaging
// =====================================================

class NotificadorPeluditos {

  constructor() {
    this.LocalNotifications = null;
    this.PushNotifications = null;
    this.inicializado = false;
    this.pushInicializado = false;
  }

  // --- Inicialización ---
  async inicializar() {
    if (this.inicializado) return true;
    
    try {
      // 1. Notificaciones Locales
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) {
        this.LocalNotifications = window.Capacitor.Plugins.LocalNotifications;
        
        const permission = await this.LocalNotifications.requestPermissions();
        if (permission.display !== 'granted') {
          console.warn('Notificaciones locales: permisos denegados');
        }
        
        this.LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
          console.log('Notificación abierta:', notification);
        });
        
        this.inicializado = true;
      }

      // 2. Notificaciones Push (Firebase)
      await this.inicializarPush();

      console.log('Sistema de notificaciones listo ✅');
      return true;
    } catch (e) {
      console.error('Error al inicializar notificaciones:', e);
      return false;
    }
  }

  async inicializarPush() {
    if (this.pushInicializado || !window.Capacitor || window.Capacitor.getPlatform() === 'web') return;
    
    try {
      if (window.Capacitor.Plugins.PushNotifications) {
        this.PushNotifications = window.Capacitor.Plugins.PushNotifications;
        
        let permStatus = await this.PushNotifications.checkPermissions();
        if (permStatus.receive === 'prompt') {
          permStatus = await this.PushNotifications.requestPermissions();
        }

        if (permStatus.receive === 'granted') {
          await this.PushNotifications.register();
          
          this.PushNotifications.addListener('registration', (token) => {
            console.log('Push Token:', token.value);
            // El token se puede enviar a un servidor si se desea segmentar
          });

          this.PushNotifications.addListener('registrationError', (error) => {
            console.error('Error Registro Push:', error);
          });

          this.PushNotifications.addListener('pushNotificationReceived', (notification) => {
            console.log('Push Recibida:', notification);
            if (window.showToast) {
              window.showToast(`✅ ${notification.title}: ${notification.body}`, 'info');
            }
          });

          this.pushInicializado = true;
        }
      }
    } catch (e) {
      console.error('Error inicializando Push:', e);
    }
  }

  // --- Reprogramación Completa (Sincronización) ---
  async reprogramarTodo(citas) {
    if (!this.inicializado) await this.inicializar();
    if (!this.LocalNotifications) return;
    
    // Limpiar y volver a programar todo basado en los datos actuales
    await this.cancelarTodas();
    await this.programarNotificacionesDia(citas);
    console.log('Sincronización de notificaciones completada.');
  }

  // --- Notificación: Resumen diario (8:00 AM) ---
  async notificarResumenDiario(citasDelDia) {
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
    if (this.LocalNotifications) {
      await this.LocalNotifications.cancelAll();
    }
  }

  // --- Programar para una cita ---
  async programarNotificacionCita(cita) {
    if (cita.estado === 'cancelado' || cita.bloqueado === 'Sí') {
      await this.cancelarNotificacionesCita(cita.id);
      return;
    }
    await this.cancelarNotificacionesCita(cita.id);
    await this.notificarLlegada24h(cita);
    await this.notificarLlegada1h(cita);
    await this.notificarLlegada20Min(cita);
    if (cita.estado === 'pendiente') await this.notificarRetrasoInicio(cita);
    if (cita.estado === 'en-proceso') await this.notificarTerminacionPerrito(cita);
  }

  // --- Programar para todas las del día ---
  async programarNotificacionesDia(citas) {
    const hoy = new Date().toISOString().split('T')[0];
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    const mananaStr = manana.toISOString().split('T')[0];

    const citasHoy = citas.filter(c => c.fecha === hoy && c.bloqueado !== 'Sí' && c.estado !== 'cancelado');
    const citasManana = citas.filter(c => c.fecha === mananaStr && c.bloqueado !== 'Sí' && c.estado !== 'cancelado');

    if (citasHoy.length > 0) await this.notificarResumenDiario(citasHoy);
    for (const cita of citasHoy) await this.programarNotificacionCita(cita);
    for (const cita of citasManana) {
      if (cita.estado === 'pendiente') await this.notificarLlegada24h(cita);
    }
  }

  // --- Cancelar cita específica ---
  async cancelarNotificacionesCita(citaId) {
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
    } catch (e) {}
  }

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
    try { return new Date(fecha + 'T' + hora + ':00'); } catch (e) { return new Date(); }
  }
}

window.notificador = new NotificadorPeluditos();
