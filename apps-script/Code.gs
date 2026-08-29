const SPREADSHEET_ID = '1-cp0oWdmX6E8ihc46GiuSSvcCnCHGxChN5yX_Ne4Sug';

function doGet(e) {
  return procesarSolicitud_('GET', e);
}

function doPost(e) {
  return procesarSolicitud_('POST', e);
}

function procesarSolicitud_(metodo, evento) {
  try {
    const parametros = evento && evento.parameter ? evento.parameter : {};
    let solicitud = {
      method: metodo,
      route: normalizarRuta_(parametros.route || parametros.path || '/'),
      sheet: parametros.sheet || 'Agenda',
      query: parametros,
      body: null
    };

    if (metodo !== 'GET' && evento && evento.postData && evento.postData.contents) {
      const recibido = JSON.parse(evento.postData.contents || '{}');
      solicitud = Object.assign(solicitud, recibido || {});
      solicitud.method = String(recibido.method || metodo).toUpperCase();
      solicitud.route = normalizarRuta_(recibido.route || solicitud.route);
      solicitud.sheet = String(recibido.sheet || solicitud.sheet || 'Agenda');
    } else if (metodo === 'GET' && parametros.payload) {
      const recibido = JSON.parse(String(parametros.payload));
      solicitud = Object.assign(solicitud, recibido || {});
      solicitud.method = String(recibido.method || 'GET').toUpperCase();
      solicitud.route = normalizarRuta_(recibido.route || solicitud.route);
      solicitud.sheet = String(recibido.sheet || solicitud.sheet || 'Agenda');
      solicitud.body = recibido.body || {};
    }

    const resultado = ejecutarOperacion_(solicitud);
    return respuestaJson_({ ok: true, status: 200, data: resultado });
  } catch (error) {
    console.error(error);
    return respuestaJson_({
      ok: false,
      status: 500,
      error: String(error && error.message ? error.message : error)
    });
  }
}

function ejecutarOperacion_(solicitud) {
  const metodo = String(solicitud.method || 'GET').toUpperCase();
  const hojaNombre = limpiarNombreHoja_(solicitud.sheet || 'Agenda');
  const ruta = normalizarRuta_(solicitud.route || '/');
  const query = solicitud.query || {};
  const cuerpo = solicitud.body || {};
  const hoja = obtenerHoja_(hojaNombre);

  if (metodo === 'GET') {
    return buscarFilas_(hoja, ruta, query);
  }

  if (metodo === 'POST') {
    const filas = Array.isArray(cuerpo.data) ? cuerpo.data : [];
    if (filas.length === 0) throw new Error('La solicitud no contiene datos para guardar.');
    agregarFilas_(hoja, filas);
    return filas;
  }

  if (metodo === 'PATCH' || metodo === 'PUT') {
    const cambios = Array.isArray(cuerpo.data) ? cuerpo.data[0] : cuerpo.data;
    if (!cambios || typeof cambios !== 'object') throw new Error('La solicitud no contiene cambios.');
    const cantidad = actualizarFilas_(hoja, ruta, query, cambios);
    return { actualizadas: cantidad };
  }

  throw new Error('Método no soportado: ' + metodo);
}

function buscarFilas_(hoja, ruta, query) {
  const filas = leerFilas_(hoja);
  if (ruta === '/' || ruta === '') return filas;

  const segmentos = dividirRuta_(ruta);
  if (segmentos[0] === 'search') {
    return filtrarFilas_(filas, query);
  }

  if (segmentos.length >= 2) {
    const campo = decodificar_(segmentos[0]);
    const valor = decodificar_(segmentos.slice(1).join('/'));
    return filas.filter(fila => normalizarValor_(fila[campo]) === normalizarValor_(valor));
  }

  return filas;
}

function filtrarFilas_(filas, query) {
  const ignorar = { sheet: true, route: true, path: true };
  return filas.filter(fila => Object.keys(query || {}).every(campo => {
    if (ignorar[campo]) return true;
    return normalizarValor_(fila[campo]) === normalizarValor_(query[campo]);
  }));
}

function actualizarFilas_(hoja, ruta, query, cambios) {
  const segmentos = dividirRuta_(ruta);
  let campo = '';
  let valor = '';

  if (segmentos.length >= 2) {
    campo = decodificar_(segmentos[0]);
    valor = decodificar_(segmentos.slice(1).join('/'));
  } else if (query && query.id) {
    campo = 'id';
    valor = query.id;
  }
  if (!campo) throw new Error('No se encontró el campo de búsqueda para actualizar.');

  const rango = hoja.getDataRange();
  const valores = rango.getValues();
  if (valores.length < 2) return 0;
  const encabezados = valores[0].map(String);
  const indiceCampo = encabezados.indexOf(campo);
  if (indiceCampo < 0) throw new Error('La columna no existe: ' + campo);

  const columnasNuevas = Object.keys(cambios).filter(llave => encabezados.indexOf(llave) < 0);
  if (columnasNuevas.length > 0) {
    const inicio = encabezados.length;
    hoja.getRange(1, inicio + 1, 1, columnasNuevas.length).setValues([columnasNuevas]);
    columnasNuevas.forEach(llave => encabezados.push(llave));
  }

  const valoresActualizados = hoja.getDataRange().getValues();
  const mapaColumnas = {};
  encabezados.forEach((encabezado, indice) => { mapaColumnas[encabezado] = indice; });
  const buscado = normalizarValor_(valor);
  let cantidad = 0;

  for (let fila = 1; fila < valoresActualizados.length; fila += 1) {
    if (normalizarValor_(valoresActualizados[fila][indiceCampo]) !== buscado) continue;
    Object.keys(cambios).forEach(llave => {
      const indice = mapaColumnas[llave];
      if (indice !== undefined) valoresActualizados[fila][indice] = cambios[llave];
    });
    cantidad += 1;
  }

  if (cantidad > 0) {
    hoja.getRange(1, 1, valoresActualizados.length, valoresActualizados[0].length).setValues(valoresActualizados);
  }
  return cantidad;
}

function agregarFilas_(hoja, filas) {
  const rango = hoja.getDataRange();
  const valores = rango.getValues();
  let encabezados = valores.length > 0 ? valores[0].map(String) : [];
  if (encabezados.length === 1 && encabezados[0] === '') encabezados = [];

  const claves = [];
  filas.forEach(fila => Object.keys(fila || {}).forEach(clave => {
    if (claves.indexOf(clave) < 0) claves.push(clave);
  }));
  const nuevas = claves.filter(clave => encabezados.indexOf(clave) < 0);
  if (nuevas.length > 0) {
    const inicio = encabezados.length;
    hoja.getRange(1, inicio + 1, 1, nuevas.length).setValues([nuevas]);
    encabezados = encabezados.concat(nuevas);
  }
  if (encabezados.length === 0) throw new Error('La hoja no tiene encabezados.');

  const salida = filas.map(fila => encabezados.map(encabezado => {
    const valor = fila[encabezado];
    return valor === undefined || valor === null ? '' : valor;
  }));
  hoja.getRange(hoja.getLastRow() + 1, 1, salida.length, encabezados.length).setValues(salida);
}

function leerFilas_(hoja) {
  const valores = hoja.getDataRange().getDisplayValues();
  if (valores.length < 2) return [];
  const encabezados = valores[0].map(String);
  return valores.slice(1).filter(fila => fila.some(valor => String(valor).trim() !== '')).map(fila => {
    const objeto = {};
    encabezados.forEach((encabezado, indice) => {
      if (encabezado) objeto[encabezado] = fila[indice] === undefined ? '' : fila[indice];
    });
    return objeto;
  });
}

function obtenerHoja_(nombre) {
  const libro = SpreadsheetApp.openById(SPREADSHEET_ID);
  const hoja = libro.getSheetByName(nombre);
  if (!hoja) throw new Error('No existe la pestaña: ' + nombre);
  return hoja;
}

function respuestaJson_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

function respuestaError_(mensaje) {
  return respuestaJson_({ ok: false, status: 500, error: mensaje });
}

function normalizarRuta_(ruta) {
  const texto = String(ruta || '/').trim();
  if (!texto || texto === '/') return '/';
  return texto.charAt(0) === '/' ? texto : '/' + texto;
}

function dividirRuta_(ruta) {
  return normalizarRuta_(ruta).split('/').filter(Boolean);
}

function limpiarNombreHoja_(nombre) {
  return String(nombre || 'Agenda').replace(/[\r\n]/g, '').trim().slice(0, 100) || 'Agenda';
}

function decodificar_(valor) {
  try { return decodeURIComponent(String(valor || '')); } catch (error) { return String(valor || ''); }
}

function normalizarValor_(valor) {
  return String(valor === undefined || valor === null ? '' : valor).trim().toLowerCase();
}
