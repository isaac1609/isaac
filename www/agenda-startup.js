(function (root, factory) {
  const startup = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = startup;
  } else {
    root.PeluditosAgendaStartup = startup;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  async function cargarDatosAgendaAntesDePintar({ cache, online = true, cargarRemoto, guardarCache, pintar }) {
    if (typeof cargarRemoto !== 'function' || typeof pintar !== 'function') {
      throw new TypeError('Faltan las funciones de carga o render de agenda.');
    }

    const tieneCache = Array.isArray(cache);
    if (online === false && tieneCache) {
      pintar(cache, 'cache');
      return { datos: cache, fuente: 'cache', error: null };
    }

    let cargaRemota;
    if (tieneCache) {
      try {
        cargaRemota = Promise.resolve(cargarRemoto());
      } catch (error) {
        cargaRemota = Promise.reject(error);
      }
      pintar(cache, 'cache');
    } else {
      cargaRemota = Promise.resolve().then(cargarRemoto);
    }

    let datosRemotos;
    try {
      datosRemotos = await cargaRemota;
      if (!Array.isArray(datosRemotos)) {
        throw new Error('La fuente remota devolvió un formato de agenda inesperado.');
      }
    } catch (error) {
      if (!tieneCache) throw error;
      return { datos: cache, fuente: 'cache', error };
    }

    pintar(datosRemotos, 'remota');
    try {
      Promise.resolve(guardarCache?.(datosRemotos)).catch(error => {
        console.warn('No se pudo guardar la caché de agenda:', error);
      });
    } catch (error) {
      console.warn('No se pudo guardar la caché de agenda:', error);
    }
    return { datos: datosRemotos, fuente: 'remota', error: null };
  }

  function registrarActualizacionAutomatica({ navigator: navegador = globalThis.navigator, window: ventana = globalThis, document: documento = globalThis.document, onError = error => console.warn('No se pudo comprobar una actualización de la app:', error) } = {}) {
    const serviceWorker = navegador?.serviceWorker;
    if (!serviceWorker || ventana?.isSecureContext === false || typeof serviceWorker.register !== 'function') {
      return Promise.resolve(null);
    }

    let recargaSolicitada = false;
    let habiaControlador = Boolean(serviceWorker.controller);
    if (typeof serviceWorker.addEventListener === 'function') {
      serviceWorker.addEventListener('controllerchange', () => {
        if (!habiaControlador) {
          habiaControlador = Boolean(serviceWorker.controller);
          return;
        }
        if (recargaSolicitada) return;
        recargaSolicitada = true;
        ventana.location?.reload?.();
      });
    }

    return Promise.resolve(serviceWorker.register('./Service-Worker.js', { updateViaCache: 'none' }))
      .then(registro => {
        const comprobar = () => Promise.resolve(registro.update?.()).catch(onError);
        documento?.addEventListener?.('visibilitychange', () => {
          if (documento.visibilityState === 'visible') void comprobar();
        });
        ventana.addEventListener?.('online', comprobar);
        void comprobar();
        return registro;
      })
      .catch(error => {
        onError(error);
        return null;
      });
  }

  return { cargarDatosAgendaAntesDePintar, registrarActualizacionAutomatica };
});
