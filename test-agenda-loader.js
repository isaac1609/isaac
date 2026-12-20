const assert = require('node:assert/strict');
const { cargarAgenda } = require('./www/agenda-loader.js');

function respuestaJson(datos, ok = true) {
  return { ok, json: async () => datos };
}

async function testCargaPaginada() {
  const peticiones = [];
  const paginas = [
    [{ registro_id: 'cita-1' }, { registro_id: 'cita-2' }],
    [{ registro_id: 'cita-3' }]
  ];
  const citas = await cargarAgenda({
    supabaseUrl: 'https://peluditos-test.supabase.co',
    headers: { apikey: 'test' },
    pageSize: 2,
    fetchConTiempo: async (url, opciones) => {
      const parsed = new URL(url);
      peticiones.push({ parsed, opciones });
      const offset = Number(parsed.searchParams.get('offset'));
      return respuestaJson(paginas[offset / 2] || []);
    }
  });

  assert.deepEqual(citas.map(cita => cita.registro_id), ['cita-1', 'cita-2', 'cita-3']);
  assert.deepEqual(peticiones.map(({ parsed }) => parsed.searchParams.get('offset')), ['0', '2']);
  for (const { parsed, opciones } of peticiones) {
    assert.equal(parsed.searchParams.get('limit'), '2');
    assert.equal(parsed.searchParams.get('order'), 'fecha.asc,hora.asc,registro_id.asc');
    assert.equal(opciones.cache, 'no-store');
    assert.deepEqual(opciones.headers, { apikey: 'test' });
  }
}

async function testRechazaRespuestaNoArray() {
  await assert.rejects(
    cargarAgenda({
      supabaseUrl: 'https://peluditos-test.supabase.co',
      fetchConTiempo: async () => respuestaJson({ data: [{ registro_id: 'cita-1' }] })
    }),
    /formato de agenda inesperado/
  );
}

async function testRechazaRespuestaHttpNoOk() {
  await assert.rejects(
    cargarAgenda({
      supabaseUrl: 'https://peluditos-test.supabase.co',
      fetchConTiempo: async () => respuestaJson([], false)
    }),
    /solicitud de agenda/
  );
}

async function testRechazaFilasSinIdentificador() {
  await assert.rejects(
    cargarAgenda({
      supabaseUrl: 'https://peluditos-test.supabase.co',
      fetchConTiempo: async () => respuestaJson([{ mascota_nombre: 'Moka' }])
    }),
    /no contiene su identificador/
  );
}

(async () => {
  await testCargaPaginada();
  await testRechazaRespuestaNoArray();
  await testRechazaRespuestaHttpNoOk();
  await testRechazaFilasSinIdentificador();
  console.log('Pruebas de carga de agenda: PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
