const fs = require('fs');
const path = require('path');
const vm = require('vm');
const PeluditosAccessLevels = require('./www/access-levels.js');

const html = fs.readFileSync(path.join(__dirname, 'www', 'index.html'), 'utf8');
const inicio = html.indexOf('    function mesActualLocal');
const fin = html.indexOf('    // Navigation', inicio);
const accesoInicio = html.indexOf('    function normalizarSiNo');
const accesoFin = html.indexOf('    function tienePermiso', accesoInicio);
if (inicio < 0 || fin < 0 || accesoInicio < 0 || accesoFin < 0) throw new Error('No se encontró el bloque de promociones y acceso');
const bloque = html.slice(inicio, fin);
const bloqueAcceso = html.slice(accesoInicio, accesoFin);

const elementos = new Map();
const documentMock = {
  getElementById(id) {
    if (!elementos.has(id)) elementos.set(id, { value: '', textContent: '', innerHTML: '', classList: { add() {}, remove() {} } });
    return elementos.get(id);
  }
};
const contexto = {
  document: documentMock,
  window: { PeluditosAccessLevels },
  getLocalISO: () => '2026-08-24T12:00:00',
  normalizarTexto: (texto) => String(texto || '').trim().toLowerCase(),
  console,
  fetch: async () => ({ ok: true, json: async () => [] }),
  encodeURIComponent,
  setTimeout
};
vm.createContext(contexto);
vm.runInContext(`let promociones = []; let promocionSeleccionada = null; let servicios = []; ${bloque}`, contexto);
vm.runInContext(bloqueAcceso, contexto);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(vm.runInContext("limitesDelMes('2026-02').fin", contexto) === '2026-02-28', 'Febrero debe terminar el día 28 en 2026');
assert(vm.runInContext("limitesDelMes('2028-02').fin", contexto) === '2028-02-29', 'Febrero debe terminar el día 29 en 2028');
assert(vm.runInContext("siguienteMes('2026-12')", contexto) === '2027-01', 'Diciembre debe pasar a enero del siguiente año');

vm.runInContext(`promociones = [
  { id_promocion: 'PROMO-A', rut: '11.111.111-1', mascota: 'Luna', fecha_inicio_beneficio: '2026-09-01', fecha_fin_beneficio: '2026-09-30', ocupada: 'Sí', usada: 'Sí', promocion_valida: 'Sí', estado_cita: 'pendiente' },
  { id_promocion: 'PROMO-A', rut: '11.111.111-1', mascota: 'Sol', fecha_inicio_beneficio: '2026-09-01', fecha_fin_beneficio: '2026-09-30', ocupada: 'No', usada: 'No', promocion_valida: 'Sí', estado_cita: 'pendiente' },
  { id_promocion: 'PROMO-B', rut: '11.111.111-1', mascota: 'Luna', fecha_inicio_beneficio: '2026-09-01', fecha_fin_beneficio: '2026-09-30', ocupada: 'No', usada: 'No', promocion_valida: 'No', estado_cita: 'cancelado' }
]`, contexto);
assert(vm.runInContext("obtenerPromocionesDisponibles('11.111.111-1', 'Luna', '2026-09-15').length", contexto) === 0, 'La misma mascota no debe recibir una promoción ocupada ni cancelada');
assert(vm.runInContext("obtenerPromocionesDisponibles('11.111.111-1', 'Sol', '2026-09-15').length", contexto) === 1, 'Otra mascota del mismo RUT sí debe tener su promoción independiente');
assert(vm.runInContext("obtenerPromocionesDisponibles('11.111.111-1', 'Sol', '2026-10-01').length", contexto) === 0, 'Fuera del mes de beneficio no debe aparecer la promoción');
assert(vm.runInContext("normalizarServicio({nombre_servicio: 'Baño', activo: 'Sí'}, 0).id_servicio", contexto) === 'SERV-1', 'Los servicios sin ID deben recibir un ID interno');
assert(vm.runInContext("normalizarServicio({nombre_servicio: 'Corte', activo: 'No'}, 1).activo", contexto) === 'no', 'El estado del servicio debe normalizarse');
assert(vm.runInContext("normalizarNivelAcceso('Administrador')", contexto) === 'administrador', 'Debe reconocer el nivel administrador');
assert(vm.runInContext("normalizarNivelAcceso('trabajador')", contexto) === 'trabajador', 'Debe reconocer el nivel trabajador');
assert(vm.runInContext("normalizarNivelAcceso('solo lectura')", contexto) === 'solo lectura', 'Debe reconocer el nivel solo lectura');
assert(vm.runInContext("normalizarNivelAcceso('Dueño de la aplicación')", contexto) === 'propietario', 'Debe reconocer el nivel propietario');
assert(vm.runInContext("normalizarDispositivo({id_dispositivo: 'D-1', autorizacion: 'Sí', nivel_acceso: 'administrador', codigo_hash: 'abc'}).codigo_hash", contexto) === 'abc', 'Debe conservar únicamente el hash del código');
assert(vm.runInContext("normalizarDispositivo({id_dispositivo: 'D-1', autorizacion: 'No', nivel_acceso: 'solo lectura'}).autorizacion", contexto) === 'No', 'Debe mantener bloqueado un dispositivo no autorizado');

console.log('Pruebas de promociones, servicios y acceso: PASS');
