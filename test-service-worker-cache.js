const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('./www/Service-Worker.js'), 'utf8');
const handlers = new Map();
const cacheReads = [];
const cacheWrites = [];
const deletedCaches = [];
const networkCalls = [];
let networkFails = false;
let claimed = false;

const staleResponse = new Response('stale-cache', { status: 200 });
const caches = {
  match: async request => {
    cacheReads.push(request.url);
    return staleResponse;
  },
  open: async name => ({ put: async (request, response) => cacheWrites.push({ name, url: request.url, response }) }),
  keys: async () => ['peluditos-spa-v4-notificaciones-rutas'],
  delete: async name => { deletedCaches.push(name); return true; }
};

const context = {
  self: {
    addEventListener: (name, handler) => handlers.set(name, handler),
    skipWaiting: async () => {},
    clients: { claim: async () => { claimed = true; } }
  },
  caches,
  URL,
  Response,
  Promise,
  console,
  clients: {},
  fetch: async (request, options = {}) => {
    networkCalls.push({ url: request.url, options });
    if (networkFails) throw new Error('offline');
    return new Response('fresh-network', { status: 200 });
  }
};

vm.runInNewContext(source, context, { filename: 'Service-Worker.js' });

async function requestThroughWorker(url, method = 'GET') {
  let responsePromise;
  handlers.get('fetch')({
    request: { url, method, mode: 'cors' },
    respondWith: promise => { responsePromise = promise; }
  });
  assert.ok(responsePromise, `El handler debe interceptar ${url}`);
  return responsePromise;
}

async function testSupabaseRestSiempreVaAOrigen() {
  const response = await requestThroughWorker('https://gixfexkbblslkrksnazw.supabase.co/rest/v1/agenda_peluditos?select=*');
  assert.equal(await response.text(), 'fresh-network');
  assert.equal(cacheReads.length, 0, 'No debe consultar caches.match para Supabase REST.');
  assert.equal(networkCalls.at(-1).options.cache, 'no-store');
}

async function testSupabaseFunctionsSiempreVaAOrigen() {
  const response = await requestThroughWorker('https://gixfexkbblslkrksnazw.supabase.co/functions/v1/peluditos-seguridad', 'POST');
  assert.equal(await response.text(), 'fresh-network');
  assert.equal(cacheReads.length, 0, 'No debe consultar la caché para las Edge Functions.');
  assert.equal(networkCalls.at(-1).options.cache, 'no-store');
}

async function testRespaldoAppsScriptNoSeCachea() {
  const response = await requestThroughWorker('https://script.google.com/macros/s/test/exec?route=%2FAgenda');
  assert.equal(await response.text(), 'fresh-network');
  assert.equal(cacheReads.length, 0, 'No debe consultar la caché para Apps Script.');
  assert.equal(networkCalls.at(-1).options.cache, 'no-store');
}

async function testRecursoEstaticoConservaCacheFirst() {
  const response = await requestThroughWorker('https://peluditos.test/assets/logo.png');
  assert.equal(await response.text(), 'stale-cache');
  assert.equal(cacheReads.at(-1), 'https://peluditos.test/assets/logo.png');
  assert.equal(networkCalls.length, 3, 'El recurso estático cacheado no debe ir a red.');
}

async function testFalloDeRedNoSirveAgendaAntigua() {
  networkFails = true;
  const response = await requestThroughWorker('https://gixfexkbblslkrksnazw.supabase.co/rest/v1/agenda_peluditos?select=*');
  assert.equal(response.status, 503);
  assert.equal(cacheReads.length, 1, 'Solo la solicitud estática debe consultar la caché.');
  networkFails = false;
}

async function testActivacionEliminaCacheAnterior() {
  let activacion;
  handlers.get('activate')({ waitUntil: promise => { activacion = promise; } });
  await activacion;
  assert.deepEqual(deletedCaches, ['peluditos-spa-v4-notificaciones-rutas']);
  assert.equal(claimed, true);
}

(async () => {
  await testSupabaseRestSiempreVaAOrigen();
  await testSupabaseFunctionsSiempreVaAOrigen();
  await testRespaldoAppsScriptNoSeCachea();
  await testRecursoEstaticoConservaCacheFirst();
  await testFalloDeRedNoSirveAgendaAntigua();
  await testActivacionEliminaCacheAnterior();
  assert.equal(cacheWrites.length, 0, 'Las pruebas no deben escribir respuestas de API en caché.');
  console.log('Pruebas de caché API del Service Worker: PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
