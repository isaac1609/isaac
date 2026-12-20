(function registerPeluditosAccessLevels(root, factory) {
  const accessLevels = factory();
  if (typeof module === 'object' && module.exports) module.exports = accessLevels;
  if (root) root.PeluditosAccessLevels = accessLevels;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createPeluditosAccessLevels() {
  const niveles = Object.freeze(['administrador', 'trabajador', 'solo lectura', 'propietario']);
  const permisosAdministrador = 'ver,crear,editar,cancelar,promociones,servicios,dispositivos';
  const permisosTrabajador = 'ver,crear,editar,cancelar';

  function normalizar(valor) {
    const texto = String(valor ?? '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/_/g, ' ');
    if (texto.includes('propietario') || texto.includes('dueno')) return 'propietario';
    if (texto.includes('admin')) return 'administrador';
    if (texto.includes('trabaj')) return 'trabajador';
    return 'solo lectura';
  }

  function esAdministrador(nivel) {
    return nivel === 'administrador' || nivel === 'propietario';
  }

  function permisos(nivel) {
    if (esAdministrador(nivel)) return permisosAdministrador;
    if (nivel === 'trabajador') return permisosTrabajador;
    return 'ver';
  }

  function puede(nivel, permiso) {
    if (esAdministrador(nivel)) return true;
    if (nivel === 'trabajador') return ['ver', 'crear', 'editar', 'cancelar'].includes(permiso);
    return permiso === 'ver';
  }

  return Object.freeze({ niveles, normalizar, esAdministrador, permisos, puede });
});
