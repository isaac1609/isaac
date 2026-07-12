// =====================================================
// SERVICIO DE NOTIFICACIONES LOCALES - Peluditos Spa
// =====================================================
// Proporciona notificaciones locales usando Capacitor
// No requiere cuenta de desarrollador de Apple
// =====================================================

class NotificadorPeluditos {

  constructor() {
    this.LocalNotifications = null;
    this.inicializado = false;
    this.horaInicioServicio = {}; // track hora de inicio por cita ID
  }

  // --- Inicialización ---
  async inicializar() {
    if (this.inicializado) return true;
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      this.LocalNotifications = LocalNotifications;
      
      // Solicitar permisos
      const permission = await LocalNotifications.requestPermissions();
      if (permission.receive !== 'granted') {
        console.warn('Notificaciones locales: permisos denegados');
        return false;
      }
      
      // Registrar listeners
      LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
        console.log('Notificación accionada:', notification);
      });

      this.inicializado = true;
      console.log('Notificaciones locales inicializadas correctamente');
      return true;
    } catch (e) {
      console.error('Error inicializando notificaciones:', e);
      return false;
    }
  }

  // --- Notificación: Resumen diario de perritos (se dispara cada mañana a las 8:00 AM) ---
  async notificarResumenDiario(citasDelDia) {
    if (!this.inicializado) await this.inicializar();
    
    const hoy = new Date();
    hoy.setHours(8, 0, 0, 0);
    if (hoy < new Date()) hoy.setDate(hoy.getDate() + 1);

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `🐾 Peluditos del Día: ${citasDelDia.length}`,
        body: `Tienes ${citasDelDia.length} perrito${citasDelDia.length !== 1 ? 's' : ''} programado${citasDelDia.length !== 1 ? 's' : ''} para hoy:\n${citasDelDia.map(c => `• ${c.mascota} (${c.hora})`).join('\n')}`,
        id: this._generarId('resumen-diario-' + hoy.toISOString().split('T')[0]),
        schedule: { at: hoy },
        sound: 'default',
        smallIcon: 'ic_launcher',
        largeIcon: 'ic_launcher_large'
      }]
    });
  }

  // --- Notificación: Hora de llegada de un perrito (30 min antes de la cita) ---
  async notificarLlegadaPerrito(cita) {
    if (!this.inicializado) await this.inicializar();
    
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaNotificacion = new Date(horaCita.getTime() - 30 * 60000);

    if (horaNotificacion <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `🐕 Llega ${cita.mascota}`,
        body: `Cita a las ${cita.hora} - Cliente: ${cita.cliente}\nServicio: ${cita.servicio}`,
        id: this._generarId('llegada-' + cita.id),
        schedule: { at: horaNotificacion },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Hora de terminación (2 horas después de inicio) ---
  async notificarTerminacionPerrito(cita) {
    if (!this.inicializado) await this.inicializar();
    
    const horaInicio = cita.hora_inicio ? new Date(cita.hora_inicio) : this._parsearHoraCita(cita.fecha, cita.hora);
    const horaFin = new Date(horaInicio.getTime() + 2 * 60 * 60000); // 2 horas después

    if (horaFin <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `⏰ Terminar ${cita.mascota}`,
        body: `¡Ya pasaron 2 horas! Revisa si terminaste el servicio de ${cita.mascota}\nCliente: ${cita.cliente}`,
        id: this._generarId('terminacion-' + cita.id),
        schedule: { at: horaFin },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Recordatorio para subir foto ---
  async notificarSubirFoto(cita) {
    if (!this.inicializado) await this.inicializar();
    
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaNotificacion = new Date(horaCita.getTime() + 30 * 60000); // 30 min después de la cita

    if (horaNotificacion <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `📸 Foto pendiente: ${cita.mascota}`,
        body: `Recuerda subir la foto de ${cita.mascota} después del servicio\nCliente: ${cita.cliente}`,
        id: this._generarId('foto-' + cita.id),
        schedule: { at: horaNotificacion },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Resumen semanal ---
  async notificarResumenSemanal(totalSemana) {
    if (!this.inicializado) await this.inicializar();
    
    // Se programa para el lunes a las 8 AM
    const hoy = new Date();
    const diaSemana = hoy.getDay();
    const diasHastaLunes = (8 - diaSemana) % 7 || 7;
    const proximoLunes = new Date(hoy);
    proximoLunes.setDate(hoy.getDate() + diasHastaLunes);
    proximoLunes.setHours(8, 0, 0, 0);

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `📊 Resumen de la Semana`,
        body: `Atendiste ${totalSemana} perrito${totalSemana !== 1 ? 's' : ''} esta semana. ¡Buen trabajo! 🐾`,
        id: this._generarId('resumen-semanal'),
        schedule: { at: proximoLunes },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Total de perritos del día (a mediodía) ---
  async notificarTotalDia(citasDia, citasPendientes, citasRealizadas) {
    if (!this.inicializado) await this.inicializar();
    
    const hoy = new Date();
    hoy.setHours(14, 0, 0, 0); // A las 2:00 PM
    if (hoy < new Date()) hoy.setDate(hoy.getDate() + 1);

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `🐾 Total del día: ${citasDia.length}`,
        body: `Pendientes: ${citasPendientes} | Realizados: ${citasRealizadas} | Total: ${citasDia.length}`,
        id: this._generarId('total-dia-' + hoy.toISOString().split('T')[0]),
        schedule: { at: hoy },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Pausa/Descanso ---
  async notificarPausa(cita, minutos = 60) {
    if (!this.inicializado) await this.inicializar();
    
    const horaInicio = cita.hora_inicio ? new Date(cita.hora_inicio) : this._parsearHoraCita(cita.fecha, cita.hora);
    const horaPausa = new Date(horaInicio.getTime() + minutos * 60000);

    if (horaPausa <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `☕ Pausa: ${cita.mascota}`,
        body: `Llevas ${minutos} minutos con ${cita.mascota}. ¿Necesitas un descanso?`,
        id: this._generarId('pausa-' + cita.id),
        schedule: { at: horaPausa },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Cancelar todas las notificaciones pendientes ---
  async cancelarTodas() {
    if (!this.inicializado) return;
    await this.LocalNotifications.cancelAll();
  }

  // --- Cancelar notificaciones específicas ---
  async cancelarNotificacion(id) {
    if (!this.inicializado) return;
    await this.LocalNotifications.cancel({ notifications: [{ id: id }] });
  }

  // --- Programar notificaciones para todas las citas del día ---
  async programarNotificacionesDia(citas) {
    const hoy = new Date().toISOString().split('T')[0];
    const citasDelDia = citas.filter(c => c.fecha === hoy && c.bloqueado !== 'Sí' && c.estado !== 'cancelado');
    
    if (citasDelDia.length === 0) return;

    // 1. Resumen diario
    await this.notificarResumenDiario(citasDelDia);

    // 2. Hora de llegada (30 min antes) para cada cita pendiente
    const pendientes = citasDelDia.filter(c => c.estado === 'pendiente');
    for (const cita of pendientes) {
      await this.notificarLlegadaPerrito(cita);
    }

    // 3. Total del día (a las 2 PM)
    const realizadas = citasDelDia.filter(c => c.estado === 'realizado').length;
    await this.notificarTotalDia(citasDelDia, pendientes.length, realizadas);

    // 4. Notificación de llegada cuando se inicie servicio (en tiempo real)
    for (const cita of pendientes) {
      if (cita.hora_inicio) {
        await this.notificarTerminacionPerrito(cita);
        if (!cita.foto_mascota) {
          await this.notificarSubirFoto(cita);
        }
      }
    }

    console.log(`Notificaciones programadas para ${citasDelDia.length} citas del día`);
  }

  // --- Programar notificaciones para una cita nueva ---
  async programarNotificacionCitaNueva(cita) {
    // 30 min antes de la cita
    await this.notificarLlegadaPerrito(cita);
  }

  // --- Programar notificaciones cuando se inicia servicio ---
  async programarNotificacionesInicioServicio(cita) {
    // Hora de terminación (2 horas después)
    await this.notificarTerminacionPerrito(cita);
    // Pausa a la hora
    await this.notificarPausa(cita, 60);
    // Pausa a las 2 horas
    await this.notificarPausa(cita, 120);
    // Recordatorio de foto si no tiene
    if (!cita.foto_mascota) {
      await this.notificarSubirFoto(cita);
    }
  }

  // --- Calcular total semanal ---
  calcularTotalSemanal(citas) {
    const hoy = new Date();
    const inicioSemana = new Date(hoy);
    inicioSemana.setDate(hoy.getDate() - hoy.getDay()); // Domingo de esta semana
    inicioSemana.setHours(0, 0, 0, 0);
    
    const finSemana = new Date(inicioSemana);
    finSemana.setDate(inicioSemana.getDate() + 6);
    finSemana.setHours(23, 59, 59, 999);

    const citasSemana = citas.filter(c => {
      if (!c.fecha) return false;
      const fechaCita = new Date(c.fecha);
      return fechaCita >= inicioSemana && fechaCita <= finSemana && c.estado !== 'cancelado';
    });

    return citasSemana.length;
  }

  // --- Helpers ---
  _generarId(prefijo) {
    const timestamp = Date.now().toString(36).slice(-6);
    return parseInt('0x' + (prefijo.slice(0, 4).split('').map(c => c.charCodeAt(0).toString(16)).join('') + timestamp).slice(0, 8));
  }

  _parsearHoraCita(fecha, hora) {
    const d = new Date(fecha + 'T' + hora + ':00');
    return d;
  }
}

// Instancia global
window.notificador = new NotificadorPeluditos();
