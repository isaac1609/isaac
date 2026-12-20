const assert = require('node:assert/strict');
const {
  cargarDatosAgendaAntesDePintar,
  registrarActualizacionAutomatica
} = require('./www/agenda-startup.js');

async function testPintaCacheAntesDeEsperarLaRespuestaRemota() {
  const eventos = [];
  let completarCarga;
  const promesaCarga = cargarDatosAgendaAntesDePintar({
    cache: [{ id: 'antigua' }],
    cargarRemoto: () => {
      eventos.push('solicitud');
      return new Promise(resolve => { completarCarga = resolve; });
    },
    guardarCache: async datos => { eventos.push(`cache:${datos[0].id}`); },
    pintar: (datos, fuente) => { eventos.push(`pintar:${datos[0].id}:${fuente}`); }
  });

  await Promise.resolve();
  assert.deepEqual(eventos, ['solicitud', 'pintar:antigua:cache'], 'Debe mostrar la copia local sin esperar a la red.');
  completarCarga([{ id: 'actual' }]);
  const resultado = await promesaCarga;
  assert.equal(resultado.fuente, 'remota');
  assert.deepEqual(eventos, ['solicitud', 'pintar:antigua:cache', 'pintar:actual:remota', 'cache:actual']);
}

async function testSinConexionUsaCacheSinEsperarRed() {
  const eventos = [];
  const resultado = await cargarDatosAgendaAntesDePintar({
    online: false,
    cache: [{ id: 'offline' }],
    cargarRemoto: async () => { eventos.push('red'); return []; },
    pintar: (datos, fuente) => eventos.push(`pintar:${datos[0].id}:${fuente}`)
  });
  assert.equal(resultado.fuente, 'cache');
  assert.deepEqual(eventos, ['pintar:offline:cache']);
}

async function testErrorRemotoUsaCacheSoloComoRespaldo() {
  const eventos = [];
  const resultado = await cargarDatosAgendaAntesDePintar({
    cache: [{ id: 'respaldo' }],
    cargarRemoto: async () => { eventos.push('red'); throw new Error('offline'); },
    pintar: (datos, fuente) => eventos.push(`pintar:${datos[0].id}:${fuente}`)
  });
  assert.equal(resultado.fuente, 'cache');
  assert.match(resultado.error.message, /offline/);
  assert.deepEqual(eventos, ['red', 'pintar:respaldo:cache']);
}

async function testRenderRemotoNoEsperaElGuardadoDeCache() {
  let guardadoIniciado = false;
  let agendaPintada = false;
  const resultado = await Promise.race([
    cargarDatosAgendaAntesDePintar({
      cargarRemoto: async () => [{ id: 'fresca' }],
      guardarCache: () => {
        guardadoIniciado = true;
        return new Promise(() => {});
      },
      pintar: (datos, fuente) => {
        agendaPintada = datos[0].id === 'fresca' && fuente === 'remota';
      }
    }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('El render esperó al guardado de caché.')), 100))
  ]);
  assert.equal(resultado.fuente, 'remota');
  assert.equal(agendaPintada, true, 'Debe pintar los datos remotos antes de intentar guardarlos.');
  assert.equal(guardadoIniciado, true);
}

async function testRespuestaInvalidaNoSePintaSinCache() {
  let pintada = false;
  await assert.rejects(
    cargarDatosAgendaAntesDePintar({
      cargarRemoto: async () => ({ data: [] }),
      pintar: () => { pintada = true; }
    }),
    /formato de agenda inesperado/
  );
  assert.equal(pintada, false);
}

async function testRegistroAutoActualizaAlIniciarYVolverAVista() {
  const listenersWorker = new Map();
  const listenersDocumento = new Map();
  const listenersVentana = new Map();
  let opcionesRegistro;
  let recargas = 0;
  let actualizaciones = 0;
  const registro = { update: async () => { actualizaciones += 1; } };
  const navegador = {
    serviceWorker: {
      controller: {},
      addEventListener: (nombre, handler) => listenersWorker.set(nombre, handler),
      register: async (ruta, opciones) => { opcionesRegistro = { ruta, opciones }; return registro; }
    }
  };
  const ventana = {
    isSecureContext: true,
    location: { reload: () => { recargas += 1; } },
    addEventListener: (nombre, handler) => listenersVentana.set(nombre, handler)
  };
  const documento = {
    visibilityState: 'visible',
    addEventListener: (nombre, handler) => listenersDocumento.set(nombre, handler)
  };

  const registrado = await registrarActualizacionAutomatica({ navigator: navegador, window: ventana, document: documento });
  assert.equal(registrado, registro);
  assert.deepEqual(opcionesRegistro, { ruta: './Service-Worker.js', opciones: { updateViaCache: 'none' } });
  assert.equal(actualizaciones, 1, 'Debe revisar una actualización al registrar.');
  listenersVentana.get('online')();
  listenersDocumento.get('visibilitychange')();
  assert.equal(actualizaciones, 3, 'Debe revisar al volver a la app y al recuperar conexión.');
  listenersWorker.get('controllerchange')();
  listenersWorker.get('controllerchange')();
  assert.equal(recargas, 1, 'Debe recargar una sola vez cuando toma control una versión nueva.');
}

async function testPrimeraInstalacionNoRecargaLaPagina() {
  let cambioControlador;
  let recargas = 0;
  const serviceWorker = {
    controller: null,
    addEventListener: (nombre, handler) => { if (nombre === 'controllerchange') cambioControlador = handler; },
    register: async () => ({ update: async () => {} })
  };
  await registrarActualizacionAutomatica({
    navigator: { serviceWorker },
    window: { isSecureContext: true, location: { reload: () => { recargas += 1; } }, addEventListener: () => {} },
    document: { visibilityState: 'hidden', addEventListener: () => {} }
  });
  serviceWorker.controller = {};
  cambioControlador();
  assert.equal(recargas, 0, 'La instalación inicial no debe interrumpir la carga actual.');
  cambioControlador();
  assert.equal(recargas, 1, 'Una versión posterior sí debe actualizar la página.');
}

(async () => {
  await testPintaCacheAntesDeEsperarLaRespuestaRemota();
  await testSinConexionUsaCacheSinEsperarRed();
  await testErrorRemotoUsaCacheSoloComoRespaldo();
  await testRenderRemotoNoEsperaElGuardadoDeCache();
  await testRespuestaInvalidaNoSePintaSinCache();
  await testRegistroAutoActualizaAlIniciarYVolverAVista();
  await testPrimeraInstalacionNoRecargaLaPagina();
  console.log('Pruebas de arranque y actualización automática: PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
