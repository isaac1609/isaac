// =====================================================
// SERVICIO DE NOTIFICACIONES LOCALES - Peluditos Spa
// =====================================================
// Proporciona notificaciones locales usando Capacitor
// No requiere cuenta de desarrollador de Apple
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
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      this.LocalNotifications = LocalNotifications;
      
      // Solicitar permisos
      const permission = await LocalNotifications.requestPermissions();
      if (permission.display !== 'granted' && permission.receive !== 'granted') {
        console.warn('Notificaciones locales: permisos denegados');
      }
      
      // Registrar listeners
      LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
        console.log('Notificación accionada:', notification);
      });

      this.inicializado = true;
      
      // Intentar inicializar Push si estamos en nativo
      await this.inicializarPush();
      
      console.log('Notificaciones inicializadas correctamente');
      return true;
    } catch (e) {
      console.error('Error inicializando notificaciones:', e);
      return false;
    }
  }

  async inicializarPush() {
    if (this.pushInicializado || !window.Capacitor || window.Capacitor.getPlatform() === 'web') return;
    
    try {
      const { PushNotifications } = await import('@capacitor/push-notifications');
      this.PushNotifications = PushNotifications;

      let permStatus = await PushNotifications.checkPermissions();
      if (permStatus.receive === 'prompt') {
        permStatus = await PushNotifications.requestPermissions();
      }

      if (permStatus.receive !== 'granted') {
        console.warn('Permisos Push denegados');
        return;
      }

      await PushNotifications.register();

      PushNotifications.addListener('registration', (token) => {
        console.log('Push registration success, token: ' + token.value);
        // Aquí podrías enviar el token a tu backend si fuera necesario para envíos segmentados
      });

      PushNotifications.addListener('registrationError', (error) => {
        console.error('Error en registro Push: ' + JSON.stringify(error));
      });

      PushNotifications.addListener('pushNotificationReceived', (notification) => {
        console.log('Push recibida: ' + JSON.stringify(notification));
        // Si la app está abierta, mostramos un toast o alerta
        if (window.showToast) {
            window.showToast(notification.title + ": " + notification.body, 'info');
        }
      });

      this.pushInicializado = true;
    } catch (e) {
      console.error('Error inicializando Push:', e);
    }
  }

  // --- Reprogramación Completa ---
  async reprogramarTodo(citas) {
    if (!this.inicializado) await this.inicializar();
    
    // 1. Limpiar todas las notificaciones existentes para evitar duplicados
    await this.cancelarTodas();
    
    // 2. Programar las del día
    await this.programarNotificacionesDia(citas);
    
    console.log('Todas las notificaciones han sido reprogramadas.');
  }

  // --- Notificación: Resumen diario de perritos (8:00 AM) ---
  async notificarResumenDiario(citasDelDia) {
    if (!this.inicializado) await this.inicializar();
    
    const hoy = new Date();
    hoy.setHours(8, 0, 0, 0);
    if (hoy < new Date()) hoy.setDate(hoy.getDate() + 1);

    const nombres = citasDelDia.map(c => `${c.mascota} (${c.hora})`).join(', ');

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ 🐾 Peluditos del Día: ${citasDelDia.length}`,
        body: `Hoy tienes ${citasDelDia.length} perrito${citasDelDia.length !== 1 ? 's' : ''}: ${nombres}`,
        id: this._generarId('resumen-diario-' + hoy.toISOString().split('T')[0]),
        schedule: { at: hoy },
        sound: 'default',
        smallIcon: 'ic_launcher',
        largeIcon: 'ic_launcher_large'
      }]
    });
  }

  // --- Notificación: Llega perrito en 24 horas ---
  async notificarLlegada24h(cita) {
    if (!this.inicializado) await this.inicializar();
    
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

  // --- Alerta: Servicio prolongado (3 horas después de inicio) ---
  async notificarServicioLargo(cita) {
    if (!this.inicializado) await this.inicializar();
    if (!cita.hora_inicio) return;
    
    const horaInicio = new Date(cita.hora_inicio);
    const horaAlerta = new Date(horaInicio.getTime() + 3 * 60 * 60000);

    if (horaAlerta <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ ⏳ Servicio Largo: ${cita.mascota}`,
        body: `¡Atención! El servicio de ${cita.mascota} lleva más de 3 horas activo.`,
        id: this._generarIdCita(cita.id, 180),
        schedule: { at: horaAlerta },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Alerta: Foto crítica (5 horas después de inicio) ---
  async notificarFotoCritica(cita) {
    if (!this.inicializado) await this.inicializar();
    if (!cita.hora_inicio) return;

    const horaInicio = new Date(cita.hora_inicio);
    const horaAlerta = new Date(horaInicio.getTime() + 5 * 60 * 60000);

    if (horaAlerta <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ 📸 Foto Urgente: ${cita.mascota}`,
        body: `Han pasado 5 horas. Por favor sube la foto de ${cita.mascota} si ya terminaste.`,
        id: this._generarIdCita(cita.id, 300),
        schedule: { at: horaAlerta },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Hora de terminación sugerida (2 horas después de inicio) ---
  async notificarTerminacionPerrito(cita) {
    if (!this.inicializado) await this.inicializar();
    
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

  // --- Notificación: Recordatorio para subir foto (30 min después de hora cita) ---
  async notificarSubirFoto(cita) {
    if (!this.inicializado) await this.inicializar();
    
    const horaCita = this._parsearHoraCita(cita.fecha, cita.hora);
    const horaNotificacion = new Date(horaCita.getTime() + 30 * 60000);

    if (horaNotificacion <= new Date()) return;

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ 📸 Foto pendiente: ${cita.mascota}`,
        body: `Recuerda subir la foto de ${cita.mascota} después del servicio`,
        id: this._generarId('foto-' + cita.id),
        schedule: { at: horaNotificacion },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Resumen semanal (lunes 8 AM) ---
  async notificarResumenSemanal(totalSemana) {
    if (!this.inicializado) await this.inicializar();
    
    const hoy = new Date();
    const diaSemana = hoy.getDay();
    const diasHastaLunes = (8 - diaSemana) % 7 || 7;
    const proximoLunes = new Date(hoy);
    proximoLunes.setDate(hoy.getDate() + diasHastaLunes);
    proximoLunes.setHours(8, 0, 0, 0);

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ 📊 Resumen de la Semana`,
        body: `Atendiste ${totalSemana} perrito${totalSemana !== 1 ? 's' : ''} esta semana. ¡Buen trabajo! 🐾`,
        id: this._generarId('resumen-semanal'),
        schedule: { at: proximoLunes },
        sound: 'default',
        smallIcon: 'ic_launcher'
      }]
    });
  }

  // --- Notificación: Total del día (8:00 PM) ---
  async notificarTotalDia(citasDia, citasPendientes, citasRealizadas) {
    if (!this.inicializado) await this.inicializar();
    
    const hoy = new Date();
    hoy.setHours(20, 0, 0, 0); // 8:00 PM
    if (hoy < new Date()) hoy.setDate(hoy.getDate() + 1);

    await this.LocalNotifications.schedule({
      notifications: [{
        title: `✅ 🐾 Total del día: ${citasDia.length}`,
        body: `Pendientes: ${citasPendientes} | Realizados: ${citasRealizadas} | Total: ${citasDia.length}`,
        id: this._generarId('total-dia-' + hoy.toISOString().split('T')[0]),
        schedule: { at: hoy },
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
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    const mananaStr = manana.toISOString().split('T')[0];

    const citasHoy = citas.filter(c => c.fecha === hoy && c.bloqueado !== 'Sí' && c.estado !== 'cancelado');
    const citasManana = citas.filter(c => c.fecha === mananaStr && c.bloqueado !== 'Sí' && c.estado !== 'cancelado');

    // 1. Resumen diario (8 AM)
    if (citasHoy.length > 0) {
      await this.notificarResumenDiario(citasHoy);
    }

    // 2. Recordatorios por cita
    // Citas de hoy
    for (const cita of citasHoy) {
      if (cita.estado === 'pendiente') {
        await this.notificarLlegada1h(cita);
        await this.notificarLlegada20Min(cita);
        await this.notificarRetrasoInicio(cita); // 15 min después de la hora
      } else if (cita.estado === 'en-proceso') {
        await this.notificarServicioLargo(cita); // 3h después de inicio
        if (!cita.foto_mascota) {
          await this.notificarFotoCritica(cita); // 5h después de inicio
        }
      }
    }
    
    // Citas de mañana: 24h
    for (const cita of citasManana.filter(c => c.estado === 'pendiente')) {
      await this.notificarLlegada24h(cita);
    }

    // 3. Total del día (8 PM)
    if (citasHoy.length > 0) {
      const pendientes = citasHoy.filter(c => c.estado === 'pendiente').length;
      const realizadas = citasHoy.filter(c => c.estado === 'realizado').length;
      await this.notificarTotalDia(citasHoy, pendientes, realizadas);
    }

    // 4. Terminación y foto para citas ya iniciadas hoy
    for (const cita of citasHoy.filter(c => c.estado === 'en-proceso')) {
      await this.notificarTerminacionPerrito(cita);
      if (!cita.foto_mascota) {
        await this.notificarSubirFoto(cita);
      }
    }

    console.log(`Notificaciones programadas: ${citasHoy.length} hoy, ${citasManana.length} mañana`);
  }

  // --- Programar notificaciones para una cita específica (Nueva o Modificada) ---
  async programarNotificacionCita(cita) {
    if (cita.estado === 'cancelado' || cita.bloqueado === 'Sí') {
      await this.cancelarNotificacionesCita(cita.id);
      return;
    }

    // Primero cancelamos las existentes para esta cita
    await this.cancelarNotificacionesCita(cita.id);

    // Programamos según corresponda
    await this.notificarLlegada24h(cita);
    await this.notificarLlegada1h(cita);
    await this.notificarLlegada20Min(cita);
    
    if (cita.estado === 'pendiente') {
      await this.notificarRetrasoInicio(cita);
    } else if (cita.estado === 'en-proceso') {
      await this.notificarTerminacionPerrito(cita);
      await this.notificarServicioLargo(cita);
      if (!cita.foto_mascota) {
        await this.notificarSubirFoto(cita);
        await this.notificarFotoCritica(cita);
      }
    }
  }

  // --- Cancelar notificaciones de una cita específica ---
  async cancelarNotificacionesCita(citaId) {
    if (!this.inicializado) return;
    const ids = [
      this._generarIdCita(citaId, 24),
      this._generarIdCita(citaId, 1),
      this._generarIdCita(citaId, 20),
      this._generarIdCita(citaId, 15),
      this._generarIdCita(citaId, 180),
      this._generarIdCita(citaId, 300),
      this._generarId('terminacion-' + citaId),
      this._generarId('foto-' + citaId)
    ];
    for (const id of ids) {
      await this.LocalNotifications.cancel({ notifications: [{ id: id }] });
    }
  }

  // --- Programar notificaciones cuando se inicia servicio ---
  async programarNotificacionesInicioServicio(cita) {
    // Hora de terminación (2 horas después)
    await this.notificarTerminacionPerrito(cita);
    // Recordatorio de foto si no tiene
    if (!cita.foto_mascota) {
      await this.notificarSubirFoto(cita);
    }
  }

  // --- Calcular total semanal ---
  calcularTotalSemanal(citas) {
    const hoy = new Date();
    const inicioSemana = new Date(hoy);
    inicioSemana.setDate(hoy.getDate() - hoy.getDay());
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
    // Genera un ID numérico de 32 bits basado en el string
    let hash = 0;
    for (let i = 0; i < prefijo.length; i++) {
      hash = ((hash << 5) - hash) + prefijo.charCodeAt(i);
      hash |= 0; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  _generarIdCita(citaId, recordatorio) {
    // Genera un ID determinista: citaId + tipo de recordatorio
    return this._generarId(`cita-${citaId}-${recordatorio}`);
  }

  _parsearHoraCita(fecha, hora) {
    const d = new Date(fecha + 'T' + hora + ':00');
    return d;
  }
}

// Instancia global
window.notificador = new NotificadorPeluditos();
