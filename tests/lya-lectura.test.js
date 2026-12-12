import { test } from 'node:test';
import assert from 'node:assert/strict';
import { articuloPermitido, buscarFuentesLya, consultaPublicaValida, informeFuentesLya, leerPaginaEleven } from '../src/lib/lya-lectura.server.js';
import { responderHerramientaLya } from '../src/lib/lya-turno-herramienta.js';
import { LYA_TOOL } from '../src/lib/lya-tools.js';

const url = 'https://es.wikipedia.org/wiki/Astronom%C3%ADa';
const clave = 'prueba';
const consulta = 'Observatorios de Chile';
const articulo = { url, titulo: 'Astronomía', lector: 'MediaWiki', extracto: 'Introducción pública.' };
const fuentes = { noticias: async () => [], referencias: async () => [{ ...articulo }], clave };
const alta = (args, id = 'documento_qa') => Response.json({ name: JSON.parse(args.body).name, id });

test('AGT-03 / POD-05 · el recibo de investigación llega al estudio, nunca al modelo de voz', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const lecturaPodcast = 'recibo-privado-de-prueba';
  for (const modo of ['directa', 'rápida', 'diferida', 'fallida', 'sin firma']) {
    const tramas = [], lecturas = [];
    const sesion = {
      abort: new AbortController(), herramientas: true, lecturaDiferida: modo !== 'directa', usos: 0,
      ws: { readyState: 1, send: raw => tramas.push(raw) },
    };
    const consultaWeb = Promise.withResolvers();
    const listo = responderHerramientaLya(sesion, {
      tool_call_id: 'ensayo', tool_name: LYA_TOOL.web, parameters: { consulta },
    }, {
      vigente: () => true, ejecutar: () => consultaWeb.promise, actividad: () => {},
      mostrarFuentes: (...datos) => lecturas.push(datos),
    });
    if (modo === 'diferida') t.mock.timers.tick(1000);
    const fallo = modo === 'fallida';
    consultaWeb.resolve({ ok: !fallo, fuentes: fallo ? [] : [articulo], ...(modo !== 'sin firma' && { lecturaPodcast }) });
    await listo;
    assert.deepEqual(lecturas, [[fallo ? [] : [articulo], fallo || modo === 'sin firma' ? null : lecturaPodcast]], modo);
    assert.deepEqual(tramas.map(raw => JSON.parse(raw).type), modo === 'diferida'
      ? ['client_tool_result', 'contextual_update'] : ['client_tool_result']);
    assert.doesNotMatch(tramas.join(''), /lecturaPodcast|recibo-privado-de-prueba/);
    if (!fallo) assert.match(tramas.at(-1), /Introducción pública/);
  }
});

test('el permiso solo abarca un tema público y un artículo sin parámetros', async () => {
  for (const valor of ['alguien@example.org', 'https://example.org', 'teléfono +56 9 1234 5678', '11.111.111-1']) {
    assert.equal(consultaPublicaValida(valor), false);
    assert.equal((await buscarFuentesLya(valor, {})).ok, false);
  }
  assert.equal(articuloPermitido(url), true);
  for (const u of [url + '?q=x', url + '#a', 'https://es.wikipedia.org/wiki/Usuario%3AAlguien',
    'https://example.org/wiki/Art', 'https://es.wikipedia.org/wiki/uno%2Fdos', 'https://cuenta@es.wikipedia.org/wiki/Test']) {
    assert.equal(articuloPermitido(u), false);
    assert.equal((await leerPaginaEleven({ url: u, consulta, clave, fetcher: assert.fail })).estado, 'sin_lectura');
  }
});

test('ElevenLabs recibe solo la URL pública y se elimina la copia identificada sin forzar', async () => {
  const llamadas = [];
  const fetcher = async (destino, args) => {
    llamadas.push([args.method, new URL(destino).pathname.split('/knowledge-base')[1]]);
    assert.equal(args.redirect, 'manual');
    if (args.method === 'POST') {
      const body = JSON.parse(args.body);
      assert.deepEqual(Object.keys(body).sort(), ['enable_auto_sync', 'name', 'url']);
      assert.equal(body.enable_auto_sync, false);
      assert.equal(body.url, url);
      assert.equal(args.body.includes(consulta), false);
      return alta(args);
    }
    if (args.method === 'GET') return new Response('Información científica sobre el cielo. '.repeat(100));
    return new Response(null, { status: 204 });
  };
  const r = await buscarFuentesLya(consulta, { ...fuentes, fetcher });
  assert.equal(r.proveedor, 'ElevenLabs');
  assert.equal(r.revisarLimpieza, false);
  assert.equal(r.fuentes[0].lector, 'ElevenLabs');
  assert.ok(r.fuentes[0].extracto.length <= 900);
  assert.deepEqual(llamadas, [['POST', '/url'], ['GET', '/documento_qa/content'], ['DELETE', '/documento_qa']]);
});

test('si ElevenLabs rechaza la lectura se conserva el pasaje de MediaWiki sin atribuirlo a ElevenLabs', async () => {
  const r = await buscarFuentesLya(consulta, { ...fuentes, fetcher: async () => new Response(null, { status: 403 }) });
  assert.equal(r.proveedor, 'MediaWiki');
  assert.equal(r.lectura, 'http_403');
  assert.equal(r.fuentes[0].extracto, articulo.extracto);
});

test('un fallo al leer el contenido también intenta cerrar la copia y avisa si queda pendiente', async () => {
  const secuencia = [];
  const r = await leerPaginaEleven({ url, consulta, clave, fetcher: async (_, args) => {
    secuencia.push(args.method);
    if (args.method === 'POST') return alta(args);
    throw new Error('sin conexión');
  } });
  assert.deepEqual(secuencia, ['POST', 'GET', 'DELETE']);
  assert.equal(r.revisarLimpieza, true);
  assert.equal(r.extracto, undefined);
});

test('una respuesta sin identidad propia no causa lectura ni borrado de otro documento', async () => {
  let llamadas = 0;
  const r = await leerPaginaEleven({ url, consulta, clave, fetcher: async () => {
    llamadas++;
    return Response.json({ name: 'Otra referencia', id: 'otro_documento' });
  } });
  assert.equal(r.revisarLimpieza, true);
  assert.equal(llamadas, 1);
});

test('sin coincidencias se permite una página editorial conocida y no se inventan resultados para otros temas', async () => {
  const vacio = { noticias: async () => [], referencias: async () => [] };
  const alma = await buscarFuentesLya('Observatorio ALMA', vacio);
  assert.equal(alma.proveedor, 'Enlaces públicos');
  assert.equal(alma.fuentes.length, 1);
  const sin = await buscarFuentesLya('sin coincidencias', vacio);
  assert.equal(sin.ok, false);
  assert.equal(informeFuentesLya(sin).estado, 'fallida');
});

test('la ficha numera fuentes, elimina duplicados y mantiene separado el grafo de la consulta', () => {
  const ficha = informeFuentesLya({ fuentes: [articulo, articulo, { titulo: 'Insegura', url: 'http://example.org' }] },
    [{ texto: 'Referencia aprobada', fuente: 'https://example.org' }]);
  assert.equal(ficha.fuentes.length, 2);
  assert.equal(ficha.estado, 'completada');
  assert.deepEqual(ficha.hallazgos, ['[1] Referencia aprobada', '[2] Introducción pública.']);
  assert.deepEqual(ficha.fuentes[1].campos, ['MediaWiki']);
  assert.equal(ficha.memoria_id, undefined);
});

test('un titular no basta para afirmar que se leyó una página', () => {
  const ficha = informeFuentesLya({ fuentes: [{ titulo: 'Titular del día', url: 'https://news.google.com/noticia' }] });
  assert.equal(ficha.hallazgos.length, 0);
  assert.match(ficha.resumen, /No pude verificar/);
});

test('si la página tarda demasiado, la llamada recibe fuentes y la copia se retira al terminar', async () => {
  let continuar;
  let fondo;
  let borrada = false;
  const fetcher = async (_, args) => {
    if (args.method === 'POST') return new Promise(resolve => { continuar = () => resolve(alta(args)); });
    if (args.method === 'GET') return new Response('Lectura posterior.');
    borrada = true;
    return new Response(null, { status: 204 });
  };
  const r = await buscarFuentesLya(consulta, { ...fuentes, fetcher, plazo: 3, diferir: tarea => { fondo = tarea; } });
  assert.equal(r.lectura, 'lectura_demorada');
  assert.equal(r.proveedor, 'MediaWiki');
  assert.equal(borrada, false);
  continuar();
  await fondo;
  assert.equal(borrada, true);
});

test('tras una pérdida de respuesta solo se retira la copia personal de esta lectura sin agentes asociados', async () => {
  for (const otro of [{}, { name: 'Otra' }, { access_info: { is_creator: false } }, { dependent_agents: [{}] }, { url: url + 'Otro' }]) {
    let nombre;
    let baja = false;
    const fetcher = async (_, args) => {
      if (args.method === 'POST') {
        nombre = JSON.parse(args.body).name;
        throw new DOMException('plazo', 'TimeoutError');
      }
      if (args.method === 'GET') return Response.json({ documents: [{
        name: nombre, type: 'url', url, id: 'copia', dependent_agents: [], access_info: { is_creator: true }, ...otro,
      }] });
      baja = true;
      return new Response(null, { status: 204 });
    };
    const r = await leerPaginaEleven({ url, consulta, clave, fetcher });
    assert.equal(r.estado, 'tiempo_agotado');
    assert.equal(baja, !Object.keys(otro).length);
    assert.equal(Boolean(r.revisarLimpieza), !baja);
  }
});
