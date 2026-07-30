// =====================================================
// SERVICIO DE NOTIFICACIONES - Peluditos Spa v2.1
// =====================================================
// Soporta:
//  - Notificaciones locales via Capacitor (app nativa Android/iOS)
//  - Notificaciones del navegador via Web Notifications API (PWA en browser)
// =====================================================

class NotificadorPeluditos {

  constructor() {
    this.LocalNotifications = null;
    this.PushNotifications = null;
    this.inicializado = false;
    this.pushInicializado = false;
    this.modoWeb = false; // true cuando corre como PWA en navegador (no Capacitor)
  }

  // -------------------------------------------------------
  // INICIALIZACIÓN
  // -------------------------------------------------------
  async inicializar() {
    if (this.inicializado) return true;

    try {
      const esCapacitor = window.Capacitor &&
                          window.Capacitor.Plugins &&
                          window.Capacitor.Plugins.LocalNotifications;

      if (esCapacitor) {
        // --- Modo Capacitor (APK Android / iOS) ---
        this.LocalNotifications = window.Capacitor.Plugins.LocalNotifications;

        let permiso;
        try {
          permiso = await this.LocalNotifications.requestPermissions();
        } catch (e) {
          console.warn('No se pudo solicitar permisos de LocalNotifications:', e);
          permiso = { display: 'denied' };
        }

        if (permiso.display !== 'granted') {
          console.warn('⚠️ Notificaciones locales: permiso NO concedido. Estado:', permiso.display);
          // En Android 13+ el permiso POST_NOTIFICATIONS debe estar en el manifest Y el usuario debe aceptarlo
        } else {
          console.log('✅ Notificaciones locales: permiso concedido');
        }

        this.LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
          console.log('Notificación abierta:', notification);
        });

        this.inicializado = true;
        await this.inicializarPush();

      } else if ('Notification' in window) {
        // --- Modo PWA en navegador ---
        this.modoWeb = true;
        const permiso = await Notification.requestPermission();
        if (permiso === 'granted') {
          this.inicializado = true;
          console.log('✅ Notificaciones web: permiso concedido');
        } else {
          console.warn('⚠️ Notificaciones web: permiso denegado. El usuario debe habilitarlas en el navegador.');
        }
      } else {
        console.warn('⚠️ Este entorno no soporta notificaciones.');
      }

      return this.inicializado;
    } catch (e) {
      console.error('Error al inicializar notificaciones:', e);
      return false;
    }
  }

  async inicializarPush() {
    if (this.pushInicializado) return;
    if (!window.Capacitor || window.Capacitor.getPlatform() === 'web') return;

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
            console.log('Push Token FCM:', token.value);
          });

          this.PushNotifications.addListener('registrationError', (error) => {
            console.error('Error Registro Push:', error);
          });

          this.PushNotifications.addListener('pushNotificationReceived', (notification) => {
            console.log('Push Recibida:', notification);
            if (window.showToast) {
              window.showToast(`🔔 ${notification.title}: ${notification.body}`, 'info');
            }
          });

          this.pushInicializado = true;
          console.log('✅ Push Notifications (FCM) inicializado');
        }
      }
    } catch (e) {
      console.error('Error inicializando Push:', e);
    }
  }

  // -------------------------------------------------------
  // REPROGRAMACIÓN COMPLETA (Sincronización al abrir la app)
  // -------------------------------------------------------
  async reprogramarTodo(citas) {
    if (!this.inicializado) await this.inicializar();
    if (!this.LocalNotifications && !this.modoWeb) return;

    if (this.LocalNotifications) {
      await this.cancelarTodas();
    }
    await this.programarNotificacionesDia(citas);
    console.log('✅ Sincronización de notificaciones completada.');
  }

  // -------------------------------------------------------
  // NOTIFICACIÓN INMEDIATA: Nueva cita agendada
  // (se dispara al instante cuando se guarda una cita)
  // -------------------------------------------------------
  async notificarNuevaCita(cita) {
    const titulo = `🐾 Nueva cita: ${cita.mascota || 'Sin nombre'}`;
    const cuerpo = `${cita.fecha} a las ${cita.hora} — Cliente: ${cita.cliente || 'Sin nombre'}`;
    await this._enviarInmediata(9999901, titulo, cuerpo);
  }

  // -------------------------------------------------------
  // NOTIFICACIÓN: Resumen diario (8:00 AM)
  // -------------------------------------------------------
  async notificarResumenDiario(citasDelDia) {
    const hoy = new Date();
    hoy.setHours(8, 0, 0, 0);
    if (hoy < new Date()) hoy.setDate(hoy.getDate() + 1);

    const nombres = citasDelDia.map(c => `${c.mascota} (${c.hora})`).join(', ');
    const titulo = `📅 Peluditos del Día: ${citasDelDia.length} cita(s)`;
    const cuerpo = `Hoy tienes: ${nombres}`;

    await this._programar(
      this._generarId('resumen-diario-' + hoy.toISOString().split('T')[0]),
      titulo, cuerpo, hoy
    );
  }

  // -------------------------------------------------------
  // NOTIFICACIÓN: 24 horas antes
  // -------------------------------------------------------
  async notificarLlegada24h(cita) {
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaNotif = new Date(horaCita.getTime() - 24 * 60 * 60000);
    if (horaNotif <= new Date()) return;

    await this._programar(
      this._generarIdCita(cita.id, 24),
      `📅 Cita mañana: ${cita.mascota}`,
      `Recordatorio: Cita a las ${cita.hora} para ${cita.mascota}.`,
      horaNotif
    );
  }

  // -------------------------------------------------------
  // NOTIFICACIÓN: 1 hora antes
  // -------------------------------------------------------
  async notificarLlegada1h(cita) {
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaNotif = new Date(horaCita.getTime() - 60 * 60000);
    if (horaNotif <= new Date()) return;

    await this._programar(
      this._generarIdCita(cita.id, 1),
      `🐕 ${cita.mascota} en 1 hora`,
      `Cita a las ${cita.hora} — Cliente: ${cita.cliente}`,
      horaNotif
    );
  }

  // -------------------------------------------------------
  // NOTIFICACIÓN: 20 minutos antes
  // -------------------------------------------------------
  async notificarLlegada20Min(cita) {
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaNotif = new Date(horaCita.getTime() - 20 * 60000);
    if (horaNotif <= new Date()) return;

    await this._programar(
      this._generarIdCita(cita.id, 20),
      `🐕 ${cita.mascota} en 20 min`,
      `Cita a las ${cita.hora} — Cliente: ${cita.cliente}`,
      horaNotif
    );
  }

  // -------------------------------------------------------
  // ALERTA: Retraso de inicio (15 min después de la cita)
  // -------------------------------------------------------
  async notificarRetrasoInicio(cita) {
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaAlerta = new Date(horaCita.getTime() + 15 * 60000);
    if (horaAlerta <= new Date()) return;

    await this._programar(
      this._generarIdCita(cita.id, 15),
      `⚠️ Retraso: ${cita.mascota}`,
      `Han pasado 15 min y el servicio de ${cita.mascota} no ha iniciado.`,
      horaAlerta
    );
  }

  // -------------------------------------------------------
  // NOTIFICACIÓN: Terminación sugerida (2 horas después)
  // -------------------------------------------------------
  async notificarTerminacionPerrito(cita) {
    const horaInicio = cita.hora_inicio
      ? new Date(cita.hora_inicio)
      : this._parsearHoraCita(cita.fecha, cita.hora);
    const horaFin = new Date(horaInicio.getTime() + 2 * 60 * 60000);
    if (horaFin <= new Date()) return;

    await this._programar(
      this._generarId('terminacion-' + cita.id),
      `⏰ Terminar ${cita.mascota}`,
      `¡Ya pasaron 2 horas! Revisa si terminaste el servicio de ${cita.mascota}`,
      horaFin
    );
  }

  // -------------------------------------------------------
  // CANCELAR TODAS
  // -------------------------------------------------------
  async cancelarTodas() {
    if (this.LocalNotifications) {
      try {
        await this.LocalNotifications.cancelAll();
      } catch (e) {
        console.warn('Error al cancelar todas las notificaciones:', e);
      }
    }
  }

  // -------------------------------------------------------
  // PROGRAMAR TODAS LAS NOTIFICACIONES DE UNA CITA
  // -------------------------------------------------------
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

  // -------------------------------------------------------
  // PROGRAMAR PARA EL DÍA ACTUAL Y MAÑANA
  // -------------------------------------------------------
  async programarNotificacionesDia(citas) {
    if (!this.inicializado) return;

    const hoy = new Date().toISOString().split('T')[0];
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    const mananaStr = manana.toISOString().split('T')[0];

    const citasHoy = citas.filter(c =>
      c.fecha === hoy && c.bloqueado !== 'Sí' && c.estado !== 'cancelado'
    );
    const citasManana = citas.filter(c =>
      c.fecha === mananaStr && c.bloqueado !== 'Sí' && c.estado !== 'cancelado'
    );

    if (citasHoy.length > 0) await this.notificarResumenDiario(citasHoy);
    for (const cita of citasHoy) await this.programarNotificacionCita(cita);
    for (const cita of citasManana) {
      if (cita.estado === 'pendiente') await this.notificarLlegada24h(cita);
    }
  }

  // -------------------------------------------------------
  // CANCELAR NOTIFICACIONES DE UNA CITA ESPECÍFICA
  // -------------------------------------------------------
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
    } catch (e) {
      // Silencioso: puede fallar si las notificaciones no existen
    }
  }

  // -------------------------------------------------------
  // RESUMEN SEMANAL
  // -------------------------------------------------------
  calcularTotalSemanal(citas) {
    const hoy = new Date();
    const inicioSemana = new Date(hoy);
    inicioSemana.setDate(hoy.getDate() - hoy.getDay());
    const finSemana = new Date(inicioSemana);
    finSemana.setDate(inicioSemana.getDate() + 6);

    return citas.filter(c => {
      const f = new Date(c.fecha);
      return f >= inicioSemana && f <= finSemana && c.estado !== 'cancelado';
    }).length;
  }

  async notificarResumenSemanal(total) {
    if (total === 0) return;
    await this._enviarInmediata(
      9999902,
      `📊 Resumen semanal: ${total} cita(s)`,
      `Esta semana tienes ${total} cita(s) programada(s) en Peluditos Spa.`
    );
  }

  // -------------------------------------------------------
  // MÉTODOS INTERNOS PRIVADOS
  // -------------------------------------------------------

  /**
   * Envía una notificación inmediata (sin programar en el futuro).
   * Funciona tanto en Capacitor como en PWA navegador.
   */
  async _enviarInmediata(id, titulo, cuerpo) {
    if (!this.inicializado) return;

    if (this.LocalNotifications) {
      // Capacitor: programar 1 segundo en el futuro (no se puede "ahora" en algunos dispositivos)
      try {
        await this.LocalNotifications.schedule({
          notifications: [{
            title: titulo,
            body: cuerpo,
            id: this._asegurarIdSeguro(id),
            schedule: { at: new Date(Date.now() + 1500) },
            sound: 'default',
            smallIcon: 'ic_stat_notification',
            iconColor: '#f48fb1'
          }]
        });
      } catch (e) {
        console.error('Error al enviar notificación inmediata:', e);
      }
    } else if (this.modoWeb && Notification.permission === 'granted') {
      // PWA en navegador
      try {
        new Notification(titulo, { body: cuerpo, icon: './manifest.json' });
      } catch (e) {
        console.warn('Error al mostrar notificación web:', e);
      }
    }
  }

  /**
   * Programa una notificación para una fecha/hora futura.
   * Funciona tanto en Capacitor como en PWA navegador (con setTimeout).
   */
  async _programar(id, titulo, cuerpo, fecha) {
    if (!this.inicializado) return;
    if (fecha <= new Date()) return; // Ya pasó, no programar

    if (this.LocalNotifications) {
      try {
        await this.LocalNotifications.schedule({
          notifications: [{
            title: titulo,
            body: cuerpo,
            id: this._asegurarIdSeguro(id),
            schedule: { at: fecha },
            sound: 'default',
            smallIcon: 'ic_stat_notification',
            iconColor: '#f48fb1'
          }]
        });
      } catch (e) {
        console.error(`Error al programar notificación [${titulo}]:`, e);
      }
    } else if (this.modoWeb && Notification.permission === 'granted') {
      // PWA en navegador: usar setTimeout (solo funciona si la pestaña está abierta)
      const delay = fecha.getTime() - Date.now();
      if (delay > 0 && delay < 86400000) { // Solo si es dentro de las próximas 24h
        setTimeout(() => {
          try {
            new Notification(titulo, { body: cuerpo });
          } catch (e) {}
        }, delay);
      }
    }
  }

  /**
   * Asegura que el ID sea un entero de 32 bits positivo (requerido por Capacitor).
   */
  _asegurarIdSeguro(id) {
    const n = Math.abs(Math.floor(id)) % 2147483647;
    return n === 0 ? 1 : n;
  }

  _generarId(prefijo) {
    let hash = 0;
    for (let i = 0; i < prefijo.length; i++) {
      hash = ((hash << 5) - hash) + prefijo.charCodeAt(i);
      hash |= 0;
    }
    return this._asegurarIdSeguro(Math.abs(hash));
  }

  _generarIdCita(citaId, recordatorio) {
    return this._generarId(`cita-${citaId}-${recordatorio}`);
  }

  _parsearHoraCita(fecha, hora) {
    try {
      // Asegurarse de que hora tenga formato HH:MM
      const horaStr = String(hora).trim();
      const fechaStr = String(fecha).trim();
      const dt = new Date(`${fechaStr}T${horaStr}:00`);
      if (isNaN(dt.getTime())) throw new Error('Fecha inválida');
      return dt;
    } catch (e) {
      console.warn('Error al parsear hora de cita:', fecha, hora, e);
      return new Date();
    }
  }
}

window.notificador = new NotificadorPeluditos();
