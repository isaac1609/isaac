const assert = require('node:assert/strict');
const access = require('./www/access-levels.js');

assert.deepEqual(access.niveles, ['administrador', 'trabajador', 'solo lectura', 'propietario']);
assert.equal(access.normalizar('administrador'), 'administrador');
assert.equal(access.normalizar('TRABAJADOR'), 'trabajador');
assert.equal(access.normalizar('solo lectura'), 'solo lectura');
assert.equal(access.normalizar('propietario'), 'propietario');
assert.equal(access.normalizar('Dueño de la aplicación'), 'propietario');
assert.equal(access.normalizar('nivel desconocido'), 'solo lectura');

assert.equal(access.esAdministrador('administrador'), true);
assert.equal(access.esAdministrador('propietario'), true);
assert.equal(access.esAdministrador('trabajador'), false);
assert.equal(access.permisos('propietario'), access.permisos('administrador'));
for (const permiso of ['ver', 'crear', 'editar', 'cancelar', 'administrar', 'promociones', 'servicios', 'dispositivos']) {
  assert.equal(access.puede('propietario', permiso), access.puede('administrador', permiso), `Permiso ${permiso} debe ser equivalente`);
}
assert.equal(access.puede('trabajador', 'crear'), true);
assert.equal(access.puede('trabajador', 'administrar'), false);
assert.equal(access.puede('solo lectura', 'ver'), true);
assert.equal(access.puede('solo lectura', 'crear'), false);

console.log('Pruebas de niveles de acceso: PASS');
