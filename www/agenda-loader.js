(function (root, factory) {
  const loader = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = loader;
  } else {
    root.PeluditosAgendaLoader = loader;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const PAGE_SIZE_DEFAULT = 1000;

  async function cargarAgenda({ supabaseUrl, headers, fetchConTiempo, pageSize = PAGE_SIZE_DEFAULT }) {
    if (!supabaseUrl || typeof fetchConTiempo !== 'function') {
      throw new TypeError('Falta la URL de Supabase o la función de red.');
    }
    if (!Number.isInteger(pageSize) || pageSize < 1) {
      throw new TypeError('El tamaño de página debe ser un entero positivo.');
    }

    const base = String(supabaseUrl).replace(/\/+$/, '');
    const citas = [];
    const idsIncluidos = new Set();

    for (let offset = 0; ; offset += pageSize) {
      const url = new URL(`${base}/rest/v1/agenda_peluditos`);
      url.searchParams.set('select', '*');
      url.searchParams.set('order', 'fecha.asc,hora.asc,registro_id.asc');
      url.searchParams.set('limit', String(pageSize));
      url.searchParams.set('offset', String(offset));

      const respuesta = await fetchConTiempo(url.toString(), {
        headers,
        cache: 'no-store'
      });
      if (!respuesta?.ok) {
        throw new Error('No se pudo completar la solicitud de agenda.');
      }

      let pagina;
      try {
        pagina = await respuesta.json();
      } catch (error) {
        throw new Error('Supabase devolvió una respuesta JSON inválida para la agenda.');
      }
      if (!Array.isArray(pagina)) {
        throw new Error('Supabase devolvió un formato de agenda inesperado.');
      }

      let filasNuevas = 0;
      for (const cita of pagina) {
        if (!cita || cita.registro_id === undefined || cita.registro_id === null) {
          throw new Error('Una cita de agenda no contiene su identificador.');
        }
        const id = String(cita.registro_id);
        if (idsIncluidos.has(id)) continue;
        idsIncluidos.add(id);
        citas.push(cita);
        filasNuevas += 1;
      }

      if (pagina.length < pageSize) return citas;
      if (filasNuevas === 0) {
        throw new Error('La paginación de agenda no avanzó; se conserva la última caché válida.');
      }
    }
  }

  return { cargarAgenda, PAGE_SIZE_DEFAULT };
});
